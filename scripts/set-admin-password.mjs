import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const email = process.argv[2] || process.env.SUPABASE_ADMIN_EMAIL;
const password = process.argv[3] || process.env.SUPABASE_ADMIN_PASSWORD;
const restaurantId =
  process.env.SUPABASE_RESTAURANT_ID ||
  process.env.VITE_DEFAULT_RESTAURANT_ID ||
  'b0000000-0000-0000-0000-000000000001';

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing Supabase credentials.');
  console.error(
    'Set SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY before running this script.'
  );
  process.exit(1);
}

if (!email || !password) {
  console.error('Usage:');
  console.error('  node scripts/set-admin-password.mjs <email> <password>');
  console.error('Or set SUPABASE_ADMIN_EMAIL and SUPABASE_ADMIN_PASSWORD in your environment.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

async function ensureAdminPassword() {
  let existingUser = null;

  const { data: usersData, error: listError } = await supabase.auth.admin.listUsers();
  if (listError) {
    throw listError;
  }

  existingUser = usersData?.users?.find((user) => user.email?.toLowerCase() === email.toLowerCase());

  const fullName = email.split('@')[0];
  const userMetadata = {
    role: 'admin',
    full_name: fullName,
    restaurant_id: restaurantId,
  };

  if (!existingUser) {
    const { data: createdData, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: userMetadata,
    });

    if (createError) {
      throw createError;
    }

    existingUser = createdData?.user;
  }

  if (!existingUser?.id) {
    throw new Error(`No Supabase auth user was found for ${email}.`);
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(existingUser.id, {
    password,
    email_confirm: true,
    user_metadata: {
      ...userMetadata,
      full_name: existingUser.user_metadata?.full_name || fullName,
    },
  });

  if (updateError) {
    throw updateError;
  }

  const profilePayload = {
    id: existingUser.id,
    full_name: existingUser.user_metadata?.full_name || fullName,
    role: 'admin',
    restaurant_id: restaurantId,
  };

  const { error: profileError } = await supabase.from('profiles').upsert(profilePayload, {
    onConflict: 'id',
  });

  if (profileError) {
    throw profileError;
  }

  console.log(`Admin account ready for ${email}.`);
  console.log('Sign in at /admin/login with the email and password you set.');
}

ensureAdminPassword()
  .then(() => {
    console.log('Done.');
  })
  .catch((error) => {
    console.error('Failed to set admin password.');
    console.error(error.message);
    process.exit(1);
  });
