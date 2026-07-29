-- Public reservation lookup by email for the customer booking page.
-- This keeps reservations stored in Supabase while allowing guests to find their own booking.

CREATE OR REPLACE FUNCTION lookup_reservations_by_email(
  restaurant_uuid UUID,
  guest_email_input TEXT
)
RETURNS SETOF reservations
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM reservations
  WHERE restaurant_id = restaurant_uuid
    AND lower(trim(guest_email)) = lower(trim(guest_email_input))
  ORDER BY created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION lookup_reservations_by_email(UUID, TEXT) TO anon, authenticated;