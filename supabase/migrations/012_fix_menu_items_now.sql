-- FIX: rename foods → menu_items (run this if you still see "menu_items not in schema cache")
-- Safe to run multiple times.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── 1. Ensure restaurants table exists (minimal) ─────────────
CREATE TABLE IF NOT EXISTS restaurants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  logo TEXT,
  banner TEXT,
  description TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  opening_hours JSONB DEFAULT '{}',
  social_links JSONB DEFAULT '{}',
  google_maps_url TEXT,
  welcome_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO restaurants (id, slug, name)
VALUES (
  'b0000000-0000-0000-0000-000000000001',
  'daros-hotel',
  'Daros Hotel Service PLC'
)
ON CONFLICT (id) DO NOTHING;

-- ─── 2. Fix categories columns ────────────────────────────────
ALTER TABLE categories ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image TEXT;

UPDATE categories SET display_order = 0 WHERE display_order IS NULL;
UPDATE categories SET status = 'active' WHERE status IS NULL;

-- ─── 3. Rename foods → menu_items ─────────────────────────────
DO $$
BEGIN
  IF to_regclass('public.menu_items') IS NULL AND to_regclass('public.foods') IS NOT NULL THEN
    ALTER TABLE public.foods RENAME TO menu_items;
  END IF;
END $$;

-- If foods was already dropped but menu_items missing, stop here and restore from backup
DO $$
BEGIN
  IF to_regclass('public.menu_items') IS NULL THEN
    RAISE EXCEPTION 'menu_items table still missing. foods table must exist before running this script.';
  END IF;
END $$;

-- ─── 4. Normalize menu_items columns ──────────────────────────
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS restaurant_id UUID;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS availability TEXT DEFAULT 'available';
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- image_url → image
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'image_url'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'image'
  ) THEN
    ALTER TABLE menu_items RENAME COLUMN image_url TO image;
  END IF;
END $$;

-- available (boolean) → availability (text)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'available'
  ) THEN
    UPDATE menu_items
    SET availability = CASE WHEN available THEN 'available' ELSE 'unavailable' END
    WHERE availability IS NULL;
  END IF;
END $$;

UPDATE menu_items SET availability = 'available' WHERE availability IS NULL;
UPDATE menu_items SET display_order = 0 WHERE display_order IS NULL;

-- Fill restaurant_id from category or default Daros restaurant
UPDATE menu_items AS mi
SET restaurant_id = c.restaurant_id
FROM categories AS c
WHERE mi.category_id = c.id
  AND mi.restaurant_id IS NULL
  AND c.restaurant_id IS NOT NULL;

UPDATE menu_items
SET restaurant_id = 'b0000000-0000-0000-0000-000000000001'
WHERE restaurant_id IS NULL;

-- ─── 5. Admin helper + RLS ────────────────────────────────────
CREATE OR REPLACE FUNCTION is_restaurant_admin(restaurant_uuid UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND role IN ('admin', 'staff')
    AND (restaurant_id = restaurant_uuid OR restaurant_id IS NULL)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view menu items" ON menu_items;
CREATE POLICY "Public can view menu items" ON menu_items FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can insert menu items" ON menu_items;
CREATE POLICY "Admins can insert menu items" ON menu_items FOR INSERT
  WITH CHECK (is_restaurant_admin(restaurant_id));

DROP POLICY IF EXISTS "Admins can update menu items" ON menu_items;
CREATE POLICY "Admins can update menu items" ON menu_items FOR UPDATE
  USING (is_restaurant_admin(restaurant_id));

DROP POLICY IF EXISTS "Admins can delete menu items" ON menu_items;
CREATE POLICY "Admins can delete menu items" ON menu_items FOR DELETE
  USING (is_restaurant_admin(restaurant_id));

UPDATE profiles
SET restaurant_id = 'b0000000-0000-0000-0000-000000000001'
WHERE role IN ('admin', 'staff') AND restaurant_id IS NULL;

-- ─── 6. Reload Supabase API schema cache ──────────────────────
NOTIFY pgrst, 'reload schema';

-- ─── 7. Verify (should return menu_items, not foods) ───────────
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('foods', 'menu_items')
ORDER BY table_name;
