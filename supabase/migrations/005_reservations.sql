-- Table reservations from customer Find a Table form

CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  guest_name TEXT NOT NULL,
  guest_email TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  party_size INTEGER NOT NULL CHECK (party_size > 0),
  reservation_date DATE NOT NULL,
  reservation_time TEXT NOT NULL,
  occasion TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservations_restaurant
  ON reservations(restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reservations_status
  ON reservations(restaurant_id, status);

CREATE INDEX IF NOT EXISTS idx_reservations_date
  ON reservations(restaurant_id, reservation_date);

CREATE TRIGGER update_reservations_updated_at
  BEFORE UPDATE ON reservations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;

-- Guests can submit reservations without signing in
CREATE POLICY "Public can create reservations"
  ON reservations FOR INSERT
  WITH CHECK (true);

-- Guests cannot list others' bookings; admins can read their restaurant
CREATE POLICY "Admins can view reservations"
  ON reservations FOR SELECT
  USING (is_restaurant_admin(restaurant_id));

CREATE POLICY "Admins can update reservations"
  ON reservations FOR UPDATE
  USING (is_restaurant_admin(restaurant_id));

CREATE POLICY "Admins can delete reservations"
  ON reservations FOR DELETE
  USING (is_restaurant_admin(restaurant_id));
