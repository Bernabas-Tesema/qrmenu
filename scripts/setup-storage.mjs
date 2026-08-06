import { createClient } from '@supabase/supabase-js';

const BUCKET = 'menu-images';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing Supabase credentials.');
  console.error('Set these before running:');
  console.error('  SUPABASE_URL (or VITE_SUPABASE_URL)');
  console.error('  SUPABASE_SERVICE_ROLE_KEY');
  console.error('');
  console.error('Example (PowerShell):');
  console.error('  cd C:\\qr\\qrmenu');
  console.error('  $env:VITE_SUPABASE_URL="https://YOUR_PROJECT.supabase.co"');
  console.error('  $env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"');
  console.error('  npm run setup-storage');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function ensureBucket() {
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) throw listError;

  const exists = buckets?.some((b) => b.id === BUCKET || b.name === BUCKET);
  if (exists) {
    const { error: updateError } = await supabase.storage.updateBucket(BUCKET, {
      public: true,
      fileSizeLimit: 5 * 1024 * 1024,
    });
    if (updateError) {
      console.warn(`Could not update bucket settings: ${updateError.message}`);
    } else {
      console.log(`Updated bucket "${BUCKET}" settings.`);
    }
    console.log(`Bucket "${BUCKET}" already exists.`);
    return;
  }

  const { error: createError } = await supabase.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: 5 * 1024 * 1024,
  });

  if (createError) throw createError;
  console.log(`Created public bucket "${BUCKET}".`);
}

async function main() {
  await ensureBucket();
  console.log('');
  console.log('Next steps (once in Supabase SQL Editor):');
  console.log('  1. Run supabase/migrations/003_storage.sql');
  console.log('  2. Run supabase/migrations/009_storage_upload_fix.sql');
  console.log('');
  console.log('Then sign in to admin with your Supabase account and try upload again.');
}

main().catch((error) => {
  console.error('Storage setup failed.');
  console.error(error.message);
  process.exit(1);
});
