-- Local development only: runs on `supabase start` / `supabase db reset`, never on `supabase db push`.
-- No weekly limit locally, so the owner can try any number of songs.
update public.settings set free_weekly_limit = null;
