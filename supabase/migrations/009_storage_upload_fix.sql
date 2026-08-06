-- Relax menu-images bucket MIME restrictions (fixes HTTP 400 on upload)
UPDATE storage.buckets
SET
  allowed_mime_types = NULL,
  file_size_limit = 5242880,
  public = true
WHERE id = 'menu-images';
