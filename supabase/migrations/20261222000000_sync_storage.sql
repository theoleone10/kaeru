-- Automatic sync between devices.
--
-- The progress copy used to live in user_progress.data (jsonb). With Anki decks it can pass
-- 20 MB, and writing that much jsonb runs past the 8 s statement timeout, so uploads failed.
-- Now the app gzips the same JSON and keeps it in Storage (bucket "progress", one file per
-- upload under the user's id). The row is a small pointer to the current file:
--   revision  bumped by every upload; an upload only lands if the row still holds the revision
--             the phone last saw, so two devices never silently overwrite each other
--   path      the current file in the bucket
-- data is kept (now nullable) so builds from before this change still load and save; the app
-- clears it when it uploads, and treats a non-null data as a newer copy from an older build.

alter table public.user_progress alter column data drop not null;
alter table public.user_progress add column if not exists revision bigint not null default 0;
alter table public.user_progress add column if not exists path text;
alter table public.user_progress add column if not exists has_data boolean generated always as (data is not null) stored;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress', 'progress', false, 52428800, array['application/gzip'])
on conflict (id) do nothing;

create policy "Users read their own progress files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'progress' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users add their own progress files"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'progress' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users delete their own progress files"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
