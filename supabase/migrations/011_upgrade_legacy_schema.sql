-- Upgrade an EXISTING Supabase database to match this app.
-- Use this when you already have tables like "foods" instead of "menu_items".
-- Safe to run more than once.
--
-- Do NOT run 001_initial_schema.sql on top of an old schema — use this file instead.
-- For a brand-new empty project, use 001 → 002 → 003 → … instead.

-- ─── Categories: add columns this app expects ─────────────────

ALTER TABLE categories ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- Copy legacy sort column names if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'categories' AND column_name = 'sort_order'
  ) THEN
    EXECUTE 'UPDATE categories SET display_order = sort_order WHERE display_order = 0';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'categories' AND column_name = 'order'
  ) THEN
    EXECUTE 'UPDATE categories SET display_order = "order" WHERE display_order = 0';
  END IF;
END $$;

UPDATE categories SET status = 'active' WHERE status IS NULL;

-- ─── foods → menu_items rename ────────────────────────────────

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'foods'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'menu_items'
  ) THEN
    ALTER TABLE foods RENAME TO menu_items;
  END IF;
END $$;

-- Create menu_items only if neither foods nor menu_items exists
CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  image TEXT,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  availability TEXT NOT NULL DEFAULT 'available'
    CHECK (availability IN ('available', 'unavailable')),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─── menu_items: add / normalize columns ──────────────────────

ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS availability TEXT DEFAULT 'available';
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Fill restaurant_id from category (legacy foods table often lacks it)
UPDATE menu_items AS mi
SET restaurant_id = c.restaurant_id
FROM categories AS c
WHERE mi.category_id = c.id
  AND mi.restaurant_id IS NULL
  AND c.restaurant_id IS NOT NULL;

-- Legacy boolean availability → text
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'is_available'
  ) THEN
    EXECUTE $q$
      UPDATE menu_items
      SET availability = CASE WHEN is_available THEN 'available' ELSE 'unavailable' END
      WHERE availability IS NULL OR availability = 'available'
    $q$;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'available'
    AND data_type = 'boolean'
  ) THEN
    EXECUTE $q$
      UPDATE menu_items
      SET availability = CASE WHEN available THEN 'available' ELSE 'unavailable' END
      WHERE availability IS NULL OR availability = 'available'
    $q$;
  END IF;
END $$;

-- Legacy image column names
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'photo'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'image'
  ) THEN
    ALTER TABLE menu_items RENAME COLUMN photo TO image;
  END IF;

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

-- Legacy sort column on menu items
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'sort_order'
  ) THEN
    EXECUTE 'UPDATE menu_items SET display_order = sort_order WHERE display_order = 0';
  END IF;
END $$;

UPDATE menu_items SET availability = 'available' WHERE availability IS NULL;

-- ─── updated_at trigger (reuse function from 001 if missing) ─

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_menu_items_updated_at ON menu_items;
CREATE TRIGGER update_menu_items_updated_at
  BEFORE UPDATE ON menu_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── RLS (idempotent) ─────────────────────────────────────────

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
CREATE POLICY "Public can view menu items"
  ON menu_items FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can insert menu items" ON menu_items;
CREATE POLICY "Admins can insert menu items"
  ON menu_items FOR INSERT
  WITH CHECK (is_restaurant_admin(restaurant_id));

DROP POLICY IF EXISTS "Admins can update menu items" ON menu_items;
CREATE POLICY "Admins can update menu items"
  ON menu_items FOR UPDATE
  USING (is_restaurant_admin(restaurant_id));

DROP POLICY IF EXISTS "Admins can delete menu items" ON menu_items;
CREATE POLICY "Admins can delete menu items"
  ON menu_items FOR DELETE
  USING (is_restaurant_admin(restaurant_id));

DROP POLICY IF EXISTS "Public can view active categories" ON categories;
CREATE POLICY "Public can view active categories"
  ON categories FOR SELECT
  USING (status = 'active' OR is_restaurant_admin(restaurant_id));

DROP POLICY IF EXISTS "Admins can insert categories" ON categories;
CREATE POLICY "Admins can insert categories"
  ON categories FOR INSERT
  WITH CHECK (is_restaurant_admin(restaurant_id));

DROP POLICY IF EXISTS "Admins can update categories" ON categories;
CREATE POLICY "Admins can update categories"
  ON categories FOR UPDATE
  USING (is_restaurant_admin(restaurant_id));

DROP POLICY IF EXISTS "Admins can delete categories" ON categories;
CREATE POLICY "Admins can delete categories"
  ON categories FOR DELETE
  USING (is_restaurant_admin(restaurant_id));

-- ─── Indexes ──────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_categories_order ON categories(restaurant_id, display_order);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_availability ON menu_items(restaurant_id, availability);
