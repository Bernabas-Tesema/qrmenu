-- Add assigned table number when admin confirms a reservation
ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS table_number TEXT;
