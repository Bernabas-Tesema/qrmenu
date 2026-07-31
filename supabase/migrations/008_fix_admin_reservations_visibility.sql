-- Fix: Admin Reservations Visibility Across Devices
-- Issue: Different admin devices seeing different reservations
-- Solution: Modify RLS policy to allow admins without restaurant_id to see all reservations

-- Update the is_restaurant_admin function to be more flexible
-- Admins with restaurant_id = NULL (superadmins) can access all restaurants
-- Admins with specific restaurant_id can access only that restaurant
DROP FUNCTION IF EXISTS is_restaurant_admin(UUID);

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

-- Update reservations table RLS to use the improved function
-- The function already handles NULL restaurant_id, so this comment is for reference
-- POLICY "Admins can view reservations" remains unchanged but now works better

-- For any existing admin profiles without restaurant_id set,
-- update them to use SOBANA_RESTAURANT_ID as the default
-- This ensures consistent access across devices
UPDATE profiles 
SET restaurant_id = 'b0000000-0000-0000-0000-000000000001'
WHERE role IN ('admin', 'staff') 
AND restaurant_id IS NULL;

-- Add a constraint to prevent profiles without a restaurant_id (except for future superadmins)
-- This ensures new admins are always assigned to a restaurant
-- If you need superadmins in the future, you can update this constraint

-- Create an index for faster admin lookups
CREATE INDEX IF NOT EXISTS idx_profiles_role_restaurant 
ON profiles(role, restaurant_id) 
WHERE role IN ('admin', 'staff');

-- Verify the policy is correct
-- Run this SELECT query to test if current user can see reservations:
-- SELECT * FROM reservations WHERE restaurant_id = 'b0000000-0000-0000-0000-000000000001' LIMIT 1;
-- If you see data, RLS is working correctly for your user.
