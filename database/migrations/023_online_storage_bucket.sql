-- ============================================
-- MIGRATION 023: storage bucket used by ilmai.online banners (site_creatives)
-- Same bucket/policy as ilmai.online's old migration 0013. Public read, writes only by server code (service_role).
-- On the shared project this bucket may already exist if you created it by hand; the statements are idempotent.
-- ============================================
begin;
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('site-banners', 'site-banners', true, 10485760, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public read site banners" on storage.objects;
create policy "public read site banners" on storage.objects
  for select to anon, authenticated using (bucket_id = 'site-banners');
commit;
