-- The free weekly limit becomes a setting instead of a constant in request_analysis().
-- free_weekly_limit = null means no limit (local development: supabase/seed.sql sets it).

create table public.settings (
  id                boolean primary key default true check (id),  -- single row
  free_weekly_limit int default 3 check (free_weekly_limit is null or free_weekly_limit >= 0)
);
insert into public.settings default values;

alter table public.settings enable row level security;  -- no policies: only functions and the service role read it

create or replace function public.request_analysis(p_video_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  free_limit int;
  premium boolean;
  unlimited boolean;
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

  select s.free_weekly_limit into free_limit from public.settings s;
  select coalesce(p.is_premium, false) into premium from public.profiles p where p.id = uid;
  unlimited := coalesce(premium, false) or free_limit is null;
  select count(*) into used from public.usage u where u.user_id = uid and u.week = public.week_start();

  if not exists (select 1 from public.usage u where u.user_id = uid and u.video_id = p_video_id) then
    if not unlimited and used >= free_limit then
      return jsonb_build_object('status', 'limit', 'used', used, 'limit', free_limit, 'resets_at', resets);
    end if;
    insert into public.usage (user_id, video_id, week) values (uid, p_video_id, public.week_start());
    used := used + 1;
  end if;

  if exists (select 1 from public.analyses a where a.video_id = p_video_id) then
    return jsonb_build_object('status', 'ready', 'used', used, 'limit', case when unlimited then null else free_limit end,
                              'resets_at', resets);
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
                            'limit', case when unlimited then null else free_limit end, 'resets_at', resets);
end $$;
