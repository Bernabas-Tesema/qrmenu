import { createClient } from '@supabase/supabase-js';
import {
  SOBANA_CATEGORIES,
  SOBANA_MENU_ITEMS,
  SOBANA_RESTAURANT,
  SOBANA_RESTAURANT_ID,
} from '../src/data/sobana-menu.ts';
import { resolveCategoryImage, resolveMenuItemImage } from '../src/data/menu-images.ts';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then run:');
  console.error('  npm run seed-menu');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function seedFullMenu() {
  console.log('Ensuring restaurant record...');
  const { error: restaurantError } = await supabase.from('restaurants').upsert(
    {
      id: SOBANA_RESTAURANT_ID,
      slug: SOBANA_RESTAURANT.slug,
      name: SOBANA_RESTAURANT.name,
      logo: SOBANA_RESTAURANT.logo,
      banner: SOBANA_RESTAURANT.banner,
      description: SOBANA_RESTAURANT.description,
      phone: SOBANA_RESTAURANT.phone,
      email: SOBANA_RESTAURANT.email,
      address: SOBANA_RESTAURANT.address,
      welcome_message: SOBANA_RESTAURANT.welcome_message,
      opening_hours: SOBANA_RESTAURANT.opening_hours,
      social_links: SOBANA_RESTAURANT.social_links,
      google_maps_url: SOBANA_RESTAURANT.google_maps_url,
    },
    { onConflict: 'id' }
  );
  if (restaurantError) throw restaurantError;

  console.log('Removing old menu items and categories...');
  const { error: deleteItemsError } = await supabase
    .from('menu_items')
    .delete()
    .eq('restaurant_id', SOBANA_RESTAURANT_ID);
  if (deleteItemsError) throw deleteItemsError;

  const { error: deleteCategoriesError } = await supabase
    .from('categories')
    .delete()
    .eq('restaurant_id', SOBANA_RESTAURANT_ID);
  if (deleteCategoriesError) throw deleteCategoriesError;

  console.log(`Inserting ${SOBANA_CATEGORIES.length} categories...`);
  const categoryIdMap = new Map<string, string>();

  for (const category of SOBANA_CATEGORIES) {
    const { data, error } = await supabase
      .from('categories')
      .insert({
        restaurant_id: SOBANA_RESTAURANT_ID,
        name: category.name,
        image: resolveCategoryImage(category.name, category.image),
        display_order: category.display_order,
        status: category.status,
      })
      .select('id')
      .single();

    if (error || !data) throw error || new Error(`Failed to insert category ${category.name}`);
    categoryIdMap.set(category.id, data.id);
  }

  console.log(`Inserting ${SOBANA_MENU_ITEMS.length} menu items...`);
  const batchSize = 50;
  for (let i = 0; i < SOBANA_MENU_ITEMS.length; i += batchSize) {
    const batch = SOBANA_MENU_ITEMS.slice(i, i + batchSize).map((item) => {
      const categoryName = item.category?.name;
      return {
        restaurant_id: SOBANA_RESTAURANT_ID,
        category_id: categoryIdMap.get(item.category_id),
        name: item.name,
        description: item.description,
        image: resolveMenuItemImage(item.name, item.category_id, item.image, categoryName),
        price: item.price,
        availability: item.availability,
        display_order: item.display_order,
      };
    });

    const { error } = await supabase.from('menu_items').insert(batch);
    if (error) throw error;
    console.log(`  ${Math.min(i + batchSize, SOBANA_MENU_ITEMS.length)} / ${SOBANA_MENU_ITEMS.length}`);
  }

  const { count } = await supabase
    .from('menu_items')
    .select('*', { count: 'exact', head: true })
    .eq('restaurant_id', SOBANA_RESTAURANT_ID);

  console.log('');
  console.log(`Done. ${count ?? SOBANA_MENU_ITEMS.length} menu items are now in Supabase.`);
  console.log('Refresh the website to see the full menu.');
}

seedFullMenu().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exit(1);
});
