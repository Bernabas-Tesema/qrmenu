-- Inspect your current Supabase schema before running migrations.
-- Run this in SQL Editor and compare results to what the app expects.

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('foods', 'menu_items', 'categories', 'restaurants', 'profiles')
ORDER BY table_name, ordinal_position;
