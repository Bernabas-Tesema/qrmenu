-- Ensure customers can load admin-uploaded menu photos (public read on menu-images bucket)
-- Run in Supabase SQL Editor if QR menu shows updates but not uploaded photos

UPDATE storage.buckets
SET public = true
WHERE id = 'menu-images';

DROP POLICY IF EXISTS "Public can view menu images" ON storage.objects;
CREATE POLICY "Public can view menu images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Anon can view menu images" ON storage.objects;
CREATE POLICY "Anon can view menu images"
  ON storage.objects FOR SELECT
  TO anon
  USING (bucket_id = 'menu-images');
