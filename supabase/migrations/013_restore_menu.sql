-- Restore menu visibility after foods → menu_items migration
-- Run in Supabase SQL Editor

-- 1. Link all categories to Daros restaurant
UPDATE categories
SET
  restaurant_id = 'b0000000-0000-0000-0000-000000000001',
  status = COALESCE(status, 'active'),
  display_order = COALESCE(display_order, 0)
WHERE restaurant_id IS NULL
   OR restaurant_id != 'b0000000-0000-0000-0000-000000000001';

-- 2. Fix every menu item so the app can read it
UPDATE menu_items
SET
  restaurant_id = 'b0000000-0000-0000-0000-000000000001',
  availability = 'available',
  display_order = COALESCE(display_order, 0)
WHERE restaurant_id IS NULL
   OR restaurant_id != 'b0000000-0000-0000-0000-000000000001'
   OR availability IS NULL
   OR availability NOT IN ('available', 'unavailable');

-- 3. If legacy boolean "available" column still exists, sync it
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'available'
  ) THEN
    UPDATE menu_items
    SET availability = CASE WHEN available THEN 'available' ELSE 'unavailable' END;
  END IF;
END $$;

-- 4. Reload API schema cache
NOTIFY pgrst, 'reload schema';

-- 5. Check counts (should not be 0)
SELECT 'categories' AS table_name, COUNT(*) AS row_count FROM categories
UNION ALL
SELECT 'menu_items', COUNT(*) FROM menu_items;

SELECT c.name AS category, COUNT(m.id) AS items
FROM categories c
LEFT JOIN menu_items m ON m.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.name;
