-- ROLLBACK for 023: removes the read policy only. The bucket (and any uploaded banners) is kept on purpose;
-- delete it manually in Dashboard > Storage if you really want it gone.
drop policy if exists "public read site banners" on storage.objects;
