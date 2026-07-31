# Fixing Reservations Visibility - Admin Guide

## Problem Summary
- Different admin devices see different reservation data
- One device may see 2 reservations, another sees none
- Root cause: Admin profiles may not have `restaurant_id` correctly set in Supabase

## Solution Steps

### Step 1: Apply the Supabase Migration
1. Go to [Supabase Dashboard](https://app.supabase.com) → Your Project
2. Navigate to **SQL Editor**
3. Create a new query and copy the entire contents of:
   ```
   supabase/migrations/008_fix_admin_reservations_visibility.sql
   ```
4. Click **Run** to execute

### Step 2: Verify Admin Profiles
In the SQL Editor, run this query to check your admin accounts:

```sql
SELECT id, full_name, email, role, restaurant_id 
FROM profiles 
WHERE role IN ('admin', 'staff') 
ORDER BY created_at DESC;
```

**What to look for:**
- All admin rows should have `restaurant_id = 'b0000000-0000-0000-0000-000000000001'` (Sobana Hotel ID)
- If any show `NULL`, the migration has fixed it ✅

### Step 3: Test the Fix
1. **Device 1:** Log in to admin panel, go to Reservations
2. **Device 2:** Log in to admin panel, go to Reservations
3. Both devices should now see the **same reservations**

### Step 4: If It Still Doesn't Work
Run this diagnostic query in Supabase SQL Editor:

```sql
-- Check if reservations exist
SELECT COUNT(*) as total_reservations FROM reservations;

-- Check if current user can see them
SELECT COUNT(*) as visible_to_me FROM reservations 
WHERE is_restaurant_admin(restaurant_id);

-- Debug current user
SELECT auth.uid() as current_user_id;

-- Check current user's profile
SELECT * FROM profiles WHERE id = auth.uid();
```

## Key Changes in the Migration

✅ **Updated `is_restaurant_admin()` function** to properly handle:
- Admins with specific `restaurant_id` → can see only that restaurant
- Admins with `restaurant_id = NULL` → can see all restaurants (superadmins)

✅ **Automatically updated existing admin profiles** to have `restaurant_id` set to Sobana Hotel

✅ **Added performance index** for faster admin lookups

## If You Have Multiple Restaurants

If you have more than one restaurant in your system, you can:

1. **Keep the current setup** (all admins see Sobana) ✅
2. **Or** manually set different restaurant_ids for different admins:
   ```sql
   UPDATE profiles 
   SET restaurant_id = 'restaurant-uuid-here'
   WHERE email = 'admin@example.com';
   ```

## Important Notes

- The fix ensures **data consistency** across devices
- Admins still need to log in with their Supabase Auth credentials
- The RLS (Row Level Security) policy remains active and secure
- Reservations data is now properly visible to all authorized admins
