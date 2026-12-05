-- Backend v1: songs, analyses, analysis jobs, profiles, weekly usage, chord reports.
--
-- Flow: the app (signed in, anonymously at first) calls request_analysis(video_id).
-- That checks the cache and the weekly limit and queues a job. The worker (service role)
-- claims jobs with claim_job(), reports progress on the jobs row, and finishes with
-- complete_job() or fail_job(). The app polls the job row and then reads the analysis.

-- ---------------------------------------------------------------- tables

create table public.songs (
  video_id   text primary key check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title      text,
  artist     text,
  thumb_url  text,
  duration   real,
  created_at timestamptz not null default now()
);

create table public.analyses (
  video_id      text primary key references public.songs (video_id) on delete cascade,
  data          jsonb not null,
  engine        text not null,
  model_version text not null,
  created_at    timestamptz not null default now()
);

create type public.job_status as enum ('queued', 'running', 'done', 'failed');

create table public.jobs (
  id         uuid primary key default gen_random_uuid(),
  video_id   text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  status     public.job_status not null default 'queued',
  stage      text not null default 'queued',
  progress   smallint not null default 0 check (progress between 0 and 100),
  error      text,
  attempts   smallint not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  locked_at  timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- At most one live job per video: a second request joins the first one.
create unique index jobs_one_active_per_video on public.jobs (video_id) where status in ('queued', 'running');
create index jobs_queue on public.jobs (created_at) where status in ('queued', 'running');

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  is_premium boolean not null default false,
  created_at timestamptz not null default now()
);

-- One row per user per song: the first time the user opened it. The weekly limit
-- counts rows whose week is the current one, so reopening a song is free.
create table public.usage (
  user_id    uuid not null references auth.users (id) on delete cascade,
  video_id   text not null,
  week       date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
create index usage_by_week on public.usage (user_id, week);

create table public.chord_reports (
  id              bigint generated always as identity primary key,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  video_id        text not null,
  at_time         real not null,
  reported_label  text,
  suggested_label text,
  note            text check (char_length(note) <= 500),
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------- profiles for new users

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- row level security

alter table public.songs enable row level security;
alter table public.analyses enable row level security;
alter table public.jobs enable row level security;
alter table public.profiles enable row level security;
alter table public.usage enable row level security;
alter table public.chord_reports enable row level security;

-- Results are shared by everyone (that is the cache). Writes only via the service role.
create policy "songs readable" on public.songs for select to authenticated using (true);
create policy "analyses readable" on public.analyses for select to authenticated using (true);
-- Jobs are per video and shared too: a second user waits on the first user's job.
create policy "jobs readable" on public.jobs for select to authenticated using (true);
create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own usage" on public.usage for select to authenticated using (user_id = (select auth.uid()));
create policy "own reports read" on public.chord_reports for select to authenticated using (user_id = (select auth.uid()));
create policy "own reports insert" on public.chord_reports for insert to authenticated with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- app API

create function public.week_start(t timestamptz default now()) returns date
language sql immutable set search_path = '' as $$
  select date_trunc('week', t at time zone 'utc')::date  -- ISO week: Monday, UTC
$$;

-- Returns {status: ready|queued|running|limit, job_id?, used, limit, resets_at}.
create function public.request_analysis(p_video_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  free_limit constant int := 3;
  premium boolean;
  used int;
  job public.jobs;
  resets timestamptz := (public.week_start() + 7)::timestamptz;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if p_video_id is null or p_video_id !~ '^[A-Za-z0-9_-]{11}$' then
    raise exception 'invalid video id' using errcode = '22023';
  end if;

  select coalesce(p.is_premium, false) into premium from public.profiles p where p.id = uid;
  premium := coalesce(premium, false);
  select count(*) into used from public.usage u where u.user_id = uid and u.week = public.week_start();

  if not exists (select 1 from public.usage u where u.user_id = uid and u.video_id = p_video_id) then
    if not premium and used >= free_limit then
      return jsonb_build_object('status', 'limit', 'used', used, 'limit', free_limit, 'resets_at', resets);
    end if;
    insert into public.usage (user_id, video_id, week) values (uid, p_video_id, public.week_start());
    used := used + 1;
  end if;

  if exists (select 1 from public.analyses a where a.video_id = p_video_id) then
    return jsonb_build_object('status', 'ready', 'used', used, 'limit', case when premium then null else free_limit end, 'resets_at', resets);
  end if;

  select * into job from public.jobs j where j.video_id = p_video_id and j.status in ('queued', 'running');
  if not found then
    -- Spam guard: one user can have at most 3 songs in the queue at once.
    if (select count(*) from public.jobs j where j.created_by = uid and j.status in ('queued', 'running')) >= 3 then
      raise exception 'too many songs in progress' using errcode = '54000';
    end if;
    insert into public.jobs (video_id, created_by) values (p_video_id, uid) returning * into job;
  end if;

  return jsonb_build_object('status', job.status, 'job_id', job.id, 'used', used,
                            'limit', case when premium then null else free_limit end, 'resets_at', resets);
end $$;

revoke execute on function public.request_analysis(text) from public, anon;
grant execute on function public.request_analysis(text) to authenticated;

-- ---------------------------------------------------------------- worker API (service role only)

-- Takes the oldest queued job, or a running one whose worker died (no heartbeat for 10 min).
create function public.claim_job(p_max_attempts int default 3) returns setof public.jobs
language sql security definer set search_path = '' as $$
  update public.jobs j
     set status = 'running', stage = 'starting', progress = 2, attempts = j.attempts + 1,
         locked_at = now(), updated_at = now()
   where j.id = (
     select q.id from public.jobs q
      where (q.status = 'queued' or (q.status = 'running' and q.locked_at < now() - interval '10 minutes'))
        and q.attempts < p_max_attempts
      order by q.created_at
      for update skip locked
      limit 1)
  returning j.*
$$;

create function public.job_progress(p_job_id uuid, p_stage text, p_progress int) returns void
language sql security definer set search_path = '' as $$
  update public.jobs set stage = p_stage, progress = least(greatest(p_progress, 0), 100),
         locked_at = now(), updated_at = now()
   where id = p_job_id and status = 'running'
$$;

create function public.complete_job(p_job_id uuid, p_song jsonb, p_data jsonb, p_engine text, p_model_version text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  vid text;
begin
  select video_id into vid from public.jobs where id = p_job_id;
  if vid is null then
    raise exception 'unknown job %', p_job_id;
  end if;
  insert into public.songs (video_id, title, artist, thumb_url, duration)
  values (vid, p_song->>'title', p_song->>'artist', p_song->>'thumb_url', (p_song->>'duration')::real)
  on conflict (video_id) do update
    set title = excluded.title, artist = excluded.artist, thumb_url = excluded.thumb_url, duration = excluded.duration;
  insert into public.analyses (video_id, data, engine, model_version)
  values (vid, p_data, p_engine, p_model_version)
  on conflict (video_id) do update
    set data = excluded.data, engine = excluded.engine, model_version = excluded.model_version, created_at = now();
  update public.jobs set status = 'done', stage = 'done', progress = 100, error = null, updated_at = now()
   where id = p_job_id;
end $$;

-- p_retry: put the job back in the queue (transient error, attempts left).
-- Otherwise it fails for good and this week's usage for the song is refunded.
create function public.fail_job(p_job_id uuid, p_error text, p_retry boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  vid text;
begin
  update public.jobs
     set status = case when p_retry then 'queued'::public.job_status else 'failed'::public.job_status end,
         stage = case when p_retry then 'queued' else 'failed' end,
         error = left(p_error, 500), locked_at = null, updated_at = now()
   where id = p_job_id
  returning video_id into vid;
  if not p_retry and vid is not null and not exists (select 1 from public.analyses a where a.video_id = vid) then
    delete from public.usage u where u.video_id = vid and u.week = public.week_start();
  end if;
end $$;

revoke execute on function public.claim_job(int) from public, anon, authenticated;
revoke execute on function public.job_progress(uuid, text, int) from public, anon, authenticated;
revoke execute on function public.complete_job(uuid, jsonb, jsonb, text, text) from public, anon, authenticated;
revoke execute on function public.fail_job(uuid, text, boolean) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.claim_job(int) to service_role;
grant execute on function public.job_progress(uuid, text, int) to service_role;
grant execute on function public.complete_job(uuid, jsonb, jsonb, text, text) to service_role;
grant execute on function public.fail_job(uuid, text, boolean) to service_role;
