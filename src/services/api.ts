import { supabase, STORAGE_BUCKET } from '@/lib/supabase';
import type {
  Restaurant,
  Category,
  MenuItem,
  DashboardStats,
  ActivityLog,
  OpeningHours,
  SocialLinks,
  Reservation,
  ReservationFormPayload,
  ReservationStatus,
  ContactMessage,
  ContactMessagePayload,
} from '@/types';
import { resolveMenuItemImage, resolveCategoryImage } from '@/data/menu-images';
import {
  isDemoMode,
  getDemoRestaurantBySlug,
  getDemoRestaurantById,
  getDemoCategoryById,
  searchDemoMenuItems,
  getDemoRelatedItems,
  SOBANA_RESTAURANT_ID,
} from '@/data/sobana-menu';
import {
  demoGetCategories,
  demoGetMenuItems,
  demoGetMenuItemById,
  demoCreateMenuItem,
  demoUpdateMenuItem,
  demoDeleteMenuItem,
  demoCreateCategory,
  demoUpdateCategory,
  demoDeleteCategory,
  demoCreateReservation,
  demoGetReservations,
  demoUpdateReservationStatus,
  demoDeleteReservation,
  demoPendingReservationCount,
  demoGetReservationsByEmail,
  demoCreateContactMessage,
  demoGetContactMessages,
  demoMarkContactMessageRead,
  demoDeleteContactMessage,
} from '@/data/demo-store';

type ReservationChangeCallback = (reservations: Reservation[]) => void;

function useLocalData(): boolean {
  return isDemoMode();
}

function hasSupabaseConfig(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

  return Boolean(url && key && !url.includes('placeholder') && key !== 'placeholder-key');
}

export { SOBANA_RESTAURANT_ID };

// ─── Restaurant ───────────────────────────────────────────────

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  if (isDemoMode()) return getDemoRestaurantBySlug(slug);

  const { data, error } = await supabase
    .from('restaurants')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (error || !data) return getDemoRestaurantBySlug(slug);
  return mapRestaurant(data);
}

export async function getRestaurantById(id: string): Promise<Restaurant | null> {
  if (isDemoMode()) return getDemoRestaurantById(id);

  const { data, error } = await supabase
    .from('restaurants')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return getDemoRestaurantById(id);
  return mapRestaurant(data);
}

export async function updateRestaurant(
  id: string,
  updates: Partial<Restaurant>
): Promise<Restaurant | null> {
  if (isDemoMode()) return getDemoRestaurantById(id);

  const { data, error } = await supabase
    .from('restaurants')
    .update({
      ...updates,
      opening_hours: updates.opening_hours as unknown as Record<string, string>,
      social_links: updates.social_links as unknown as Record<string, string>,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapRestaurant(data);
}

function mapRestaurant(row: Record<string, unknown>): Restaurant {
  return {
    id: row.id as string,
    slug: row.slug as string,
    name: row.name as string,
    logo: row.logo as string | null,
    banner: row.banner as string | null,
    description: row.description as string | null,
    phone: row.phone as string | null,
    email: row.email as string | null,
    address: row.address as string | null,
    opening_hours: (row.opening_hours as OpeningHours) || null,
    social_links: (row.social_links as SocialLinks) || null,
    google_maps_url: row.google_maps_url as string | null,
    welcome_message: row.welcome_message as string | null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

function mapCategory(row: Record<string, unknown>): Category {
  const name = row.name as string;
  const storedImage = row.image as string | null;
  return {
    id: row.id as string,
    restaurant_id: row.restaurant_id as string,
    name,
    image: resolveCategoryImage(name, storedImage),
    display_order: Number(row.display_order ?? 0),
    status: (row.status as Category['status']) || 'active',
    created_at: row.created_at as string,
  };
}

function isSupabaseMenuConsistent(categories: Category[], items: MenuItem[]): boolean {
  if (categories.length === 0 || items.length === 0) return false;
  const categoryIds = new Set(categories.map((category) => category.id));
  return items.some((item) => categoryIds.has(item.category_id));
}

async function fetchSupabaseCategories(
  restaurantId: string,
  activeOnly: boolean
): Promise<Category[]> {
  let query = supabase
    .from('categories')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('display_order', { ascending: true });

  if (activeOnly) query = query.eq('status', 'active');

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map((row) => mapCategory(row as Record<string, unknown>));
}

async function fetchSupabaseMenuItems(
  restaurantId: string,
  categoryId?: string,
  availableOnly = false
): Promise<MenuItem[]> {
  let query = supabase
    .from('menu_items')
    .select('*, category:categories(*)')
    .eq('restaurant_id', restaurantId)
    .order('display_order', { ascending: true });

  if (categoryId) query = query.eq('category_id', categoryId);
  if (availableOnly) query = query.eq('availability', 'available');

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map((row) => mapMenuItem(row as Record<string, unknown>));
}

function demoMenuItems(
  restaurantId: string,
  categoryId?: string,
  availableOnly = false
): MenuItem[] {
  const items = demoGetMenuItems(restaurantId, categoryId);
  return availableOnly ? items.filter((item) => item.availability === 'available') : items;
}

// ─── Categories ───────────────────────────────────────────────

export async function getCategories(restaurantId: string, activeOnly = false): Promise<Category[]> {
  if (useLocalData()) return demoGetCategories(restaurantId, activeOnly);

  try {
    const categories = await fetchSupabaseCategories(restaurantId, activeOnly);
    const items = await fetchSupabaseMenuItems(restaurantId, undefined, false);

    if (!isSupabaseMenuConsistent(categories, items)) {
      return demoGetCategories(restaurantId, activeOnly);
    }

    return categories;
  } catch {
    return demoGetCategories(restaurantId, activeOnly);
  }
}

export async function getCategoryById(id: string): Promise<Category | null> {
  if (useLocalData()) {
    return demoGetCategories(SOBANA_RESTAURANT_ID).find((c) => c.id === id) || getDemoCategoryById(id);
  }

  const { data, error } = await supabase.from('categories').select('*').eq('id', id).single();
  if (error) return getDemoCategoryById(id);
  return mapCategory(data);
}

export async function createCategory(
  category: Omit<Category, 'id' | 'created_at'>
): Promise<Category> {
  if (useLocalData()) return demoCreateCategory(category);

  const { data, error } = await supabase.from('categories').insert(category).select().single();
  if (error) throw new Error(error.message);
  return mapCategory(data);
}

export async function updateCategory(id: string, updates: Partial<Category>): Promise<Category> {
  if (useLocalData()) return demoUpdateCategory(id, updates);

  const { data, error } = await supabase
    .from('categories')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return mapCategory(data);
}

export async function deleteCategory(id: string): Promise<void> {
  if (useLocalData()) {
    demoDeleteCategory(id);
    return;
  }
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function reorderCategories(
  items: { id: string; display_order: number }[]
): Promise<void> {
  const updates = items.map(({ id, display_order }) =>
    supabase.from('categories').update({ display_order }).eq('id', id)
  );
  await Promise.all(updates);
}

// ─── Menu Items ───────────────────────────────────────────────

export async function getMenuItems(
  restaurantId: string,
  categoryId?: string,
  options?: { availableOnly?: boolean }
): Promise<MenuItem[]> {
  const availableOnly = options?.availableOnly ?? false;

  if (useLocalData()) {
    return demoMenuItems(restaurantId, categoryId, availableOnly);
  }

  try {
    const categories = await fetchSupabaseCategories(restaurantId, false);
    const items = await fetchSupabaseMenuItems(restaurantId, categoryId, availableOnly);

    if (!isSupabaseMenuConsistent(categories, items)) {
      return demoMenuItems(restaurantId, categoryId, availableOnly);
    }

    return items;
  } catch {
    return demoMenuItems(restaurantId, categoryId, availableOnly);
  }
}

export async function getMenuItemById(id: string): Promise<MenuItem | null> {
  if (useLocalData()) return demoGetMenuItemById(id);

  const { data, error } = await supabase
    .from('menu_items')
    .select('*, category:categories(*)')
    .eq('id', id)
    .single();

  if (error) return demoGetMenuItemById(id);
  return mapMenuItem(data);
}

export async function searchMenuItems(
  restaurantId: string,
  query: string
): Promise<MenuItem[]> {
  if (useLocalData()) {
    return searchDemoMenuItems(restaurantId, query).filter((i) => i.availability === 'available');
  }

  const { data, error } = await supabase
    .from('menu_items')
    .select('*, category:categories(*)')
    .eq('restaurant_id', restaurantId)
    .eq('availability', 'available')
    .or(`name.ilike.%${query}%,description.ilike.%${query}%`)
    .order('name');

  if (error) {
    return searchDemoMenuItems(restaurantId, query).filter((i) => i.availability === 'available');
  }
  return (data || []).map(mapMenuItem);
}

export async function createMenuItem(
  item: Omit<MenuItem, 'id' | 'created_at' | 'updated_at' | 'category'>
): Promise<MenuItem> {
  if (useLocalData()) return demoCreateMenuItem(item);

  const { data, error } = await supabase
    .from('menu_items')
    .insert(item)
    .select('*, category:categories(*)')
    .single();
  if (error) throw new Error(error.message);
  return mapMenuItem(data);
}

export async function updateMenuItem(
  id: string,
  updates: Partial<MenuItem>
): Promise<MenuItem> {
  const { category, ...rest } = updates;
  void category;

  if (useLocalData()) return demoUpdateMenuItem(id, rest);

  const { data, error } = await supabase
    .from('menu_items')
    .update({ ...rest, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*, category:categories(*)')
    .single();

  if (error) {
    if (/schema cache|could not find the table/i.test(error.message)) {
      throw new Error(
        'Database tables are missing. In Supabase SQL Editor run: 001_initial_schema.sql, then 002_rls_policies.sql, then 010_daros_restaurant.sql'
      );
    }
    throw new Error(error.message);
  }
  return mapMenuItem(data);
}

export async function deleteMenuItem(id: string): Promise<void> {
  if (useLocalData()) {
    demoDeleteMenuItem(id);
    return;
  }
  const { error } = await supabase.from('menu_items').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function getRelatedMenuItems(
  itemId: string,
  categoryId: string,
  limit = 4
): Promise<MenuItem[]> {
  if (isDemoMode()) return getDemoRelatedItems(itemId, categoryId, limit);

  const { data, error } = await supabase
    .from('menu_items')
    .select('*, category:categories(*)')
    .eq('category_id', categoryId)
    .neq('id', itemId)
    .eq('availability', 'available')
    .limit(limit);

  if (error) return getDemoRelatedItems(itemId, categoryId, limit);
  return (data || []).map(mapMenuItem);
}

function mapMenuItem(row: Record<string, unknown>): MenuItem {
  const category_id = row.category_id as string;
  const name = row.name as string;
  const storedImage = row.image as string | null;
  const category = row.category ? mapCategory(row.category as Record<string, unknown>) : undefined;
  const availabilityRaw = row.availability;
  const legacyAvailable = row.available as boolean | undefined;
  const availability: MenuItem['availability'] =
    availabilityRaw === 'available' || availabilityRaw === 'unavailable'
      ? availabilityRaw
      : legacyAvailable === false
        ? 'unavailable'
        : 'available';

  return {
    id: row.id as string,
    category_id,
    restaurant_id: row.restaurant_id as string,
    name,
    description: row.description as string | null,
    image: resolveMenuItemImage(name, category_id, storedImage, category?.name),
    price: Number(row.price),
    availability,
    display_order: Number(row.display_order ?? 0),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    category,
  };
}

// ─── Dashboard ───────────────────────────────────────────────

export async function getDashboardStats(restaurantId: string): Promise<DashboardStats> {
  const buildStats = (
    categories: { length: number },
    items: { availability: string }[],
    pendingReservations = 0
  ) => ({
    totalCategories: categories.length,
    totalMenuItems: items.length,
    availableItems: items.filter((i) => i.availability === 'available').length,
    unavailableItems: items.filter((i) => i.availability === 'unavailable').length,
    pendingReservations,
  });

  if (useLocalData()) {
    return buildStats(
      demoGetCategories(restaurantId),
      demoGetMenuItems(restaurantId),
      demoPendingReservationCount(restaurantId)
    );
  }

  try {
    const [categories, items, pending] = await Promise.all([
      getCategories(restaurantId),
      getMenuItems(restaurantId),
      countPendingReservations(restaurantId),
    ]);

    if (categories.length === 0 && items.length === 0) {
      return buildStats(
        demoGetCategories(restaurantId),
        demoGetMenuItems(restaurantId),
        demoPendingReservationCount(restaurantId)
      );
    }

    return buildStats(categories, items, pending);
  } catch {
    return buildStats(
      demoGetCategories(restaurantId),
      demoGetMenuItems(restaurantId),
      demoPendingReservationCount(restaurantId)
    );
  }
}

export async function getRecentActivity(
  restaurantId: string,
  limit = 10
): Promise<ActivityLog[]> {
  if (useLocalData() || isDemoMode()) return [];

  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) return [];
    return (data || []) as ActivityLog[];
  } catch {
    return [];
  }
}

export async function logActivity(
  restaurantId: string,
  action: string,
  entityType: string,
  entityId?: string,
  details?: string
): Promise<void> {
  if (isDemoMode()) return;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  await supabase.from('activity_logs').insert({
    restaurant_id: restaurantId,
    user_id: user?.id || null,
    action,
    entity_type: entityType,
    entity_id: entityId || null,
    details: details || null,
  });
}

// ─── Storage ──────────────────────────────────────────────────

function resolveImageContentType(file: File): string {
  const normalized = file.type?.toLowerCase();
  if (normalized && normalized !== 'application/octet-stream') {
    if (normalized === 'image/jpg' || normalized === 'image/pjpeg') return 'image/jpeg';
    return normalized;
  }

  const ext = file.name.split('.').pop()?.toLowerCase();
  const byExt: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
  };
  return byExt[ext || ''] || 'image/jpeg';
}

function formatStorageError(error: { message: string; statusCode?: string; error?: string }): string {
  const code = error.statusCode || error.error;
  const base = error.message || 'Upload failed';
  if (code) return `${base} (${code})`;
  return base;
}

export async function uploadImage(file: File, folder: string): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error('You must be signed in to upload images. Sign out and sign in again.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext) ? ext : 'jpg';
  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${safeExt}`;
  const contentType = resolveImageContentType(file);

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(fileName, file, {
    cacheControl: '3600',
    upsert: true,
    contentType,
  });

  if (error) {
    const message = formatStorageError(error);
    if (message.toLowerCase().includes('bucket not found')) {
      throw new Error(
        'Storage bucket "menu-images" is missing. Run: npm run setup-storage from the project folder.'
      );
    }
    if (message.toLowerCase().includes('mime') || message.toLowerCase().includes('invalid')) {
      throw new Error(
        `${message}. Use JPG, PNG, or WebP under 5MB, then run supabase/migrations/003_storage.sql in Supabase SQL Editor.`
      );
    }
    if (message.includes('403') || message.toLowerCase().includes('policy')) {
      throw new Error(
        'Upload not allowed. Run supabase/migrations/003_storage.sql in Supabase SQL Editor, then sign in again.'
      );
    }
    throw new Error(message);
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
}

export async function deleteImage(url: string): Promise<void> {
  const path = extractStoragePath(url);
  if (!path) return;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}

export async function listImages(folder?: string): Promise<string[]> {
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .list(folder || '', { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });

  if (error) throw new Error(error.message);

  return (data || [])
    .filter((f) => f.name !== '.emptyFolderPlaceholder')
    .map((f) => {
      const path = folder ? `${folder}/${f.name}` : f.name;
      const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
      return urlData.publicUrl;
    });
}

function extractStoragePath(url: string): string | null {
  const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length);
}

// ─── Profile ──────────────────────────────────────────────────

export async function getProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (error) return null;
  return data;
}

export async function updateProfile(
  userId: string,
  updates: { full_name?: string; avatar_url?: string }
) {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// ─── Reservations ─────────────────────────────────────────────

function mapReservation(row: Record<string, unknown>): Reservation {
  return {
    id: row.id as string,
    restaurant_id: row.restaurant_id as string,
    guest_name: row.guest_name as string,
    guest_email: row.guest_email as string,
    guest_phone: row.guest_phone as string,
    party_size: Number(row.party_size),
    reservation_date: row.reservation_date as string,
    reservation_time: row.reservation_time as string,
    occasion: (row.occasion as string) || null,
    message: (row.message as string) || null,
    table_number: (row.table_number as string) || null,
    status: row.status as ReservationStatus,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

export async function createReservation(
  payload: ReservationFormPayload
): Promise<Reservation> {
  if (!hasSupabaseConfig()) {
    return demoCreateReservation(payload);
  }

  const { error } = await supabase
    .from('reservations')
    .insert({
      restaurant_id: payload.restaurant_id,
      guest_name: payload.guest_name,
      guest_email: payload.guest_email,
      guest_phone: payload.guest_phone,
      party_size: payload.party_size,
      reservation_date: payload.reservation_date,
      reservation_time: payload.reservation_time,
      occasion: payload.occasion || null,
      message: payload.message || null,
      status: 'pending',
    });

  if (error) {
    if (error.code === '23503') {
      throw new Error('Restaurant is not configured in Supabase yet. Please run seed SQL first.');
    }
    if (error.code === '23505') {
      throw new Error('A similar reservation already exists. Please use another time or contact support.');
    }
    throw new Error(error.message || 'Unable to save reservation');
  }

  // Customer flow only needs submit success. Build a local reservation object
  // so the function contract remains stable without requiring SELECT permission.
  const now = new Date().toISOString();
  return {
    id: `submitted-${Date.now()}`,
    restaurant_id: payload.restaurant_id,
    guest_name: payload.guest_name,
    guest_email: payload.guest_email,
    guest_phone: payload.guest_phone,
    party_size: payload.party_size,
    reservation_date: payload.reservation_date,
    reservation_time: payload.reservation_time,
    occasion: payload.occasion || null,
    message: payload.message || null,
    table_number: null,
    status: 'pending',
    created_at: now,
    updated_at: now,
  };
}

export async function getReservations(restaurantId: string): Promise<Reservation[]> {
  if (!hasSupabaseConfig()) return demoGetReservations(restaurantId);

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return [];

  const { data, error } = await supabase
    .from('reservations')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST301' || /jwt|auth/i.test(error.message)) return [];
    throw new Error(error.message);
  }
  return (data || []).map((row: Record<string, unknown>) => mapReservation(row));
}

export async function updateReservationStatus(
  id: string,
  status: ReservationStatus,
  extras?: { table_number?: string | null }
): Promise<Reservation | null> {
  if (!hasSupabaseConfig()) return demoUpdateReservationStatus(id, status, extras);

  const payload: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (extras && 'table_number' in extras) {
    payload.table_number = extras.table_number?.trim() || null;
  }

  const { data, error } = await supabase
    .from('reservations')
    .update(payload)
    .eq('id', id)
    .select()
    .single();

  if (error || !data) throw new Error(error?.message || 'Unable to update reservation');
  return mapReservation(data as Record<string, unknown>);
}

export async function lookupReservationsByEmail(
  restaurantId: string,
  email: string
): Promise<Reservation[]> {
  if (!hasSupabaseConfig()) return demoGetReservationsByEmail(restaurantId, email);

  const { data, error } = await supabase.rpc('lookup_reservations_by_email', {
    restaurant_uuid: restaurantId,
    guest_email_input: email.trim(),
  });

  if (error) throw new Error(error.message);
  return (data || []).map((row: Record<string, unknown>) => mapReservation(row));
}

export async function deleteReservation(id: string): Promise<void> {
  if (!hasSupabaseConfig()) {
    demoDeleteReservation(id);
    return;
  }

  const { error } = await supabase.from('reservations').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// Real-time reservations subscription for live updates across devices
export function subscribeToReservations(
  restaurantId: string,
  onChangeCallback: ReservationChangeCallback
): (() => void) | null {
  if (!hasSupabaseConfig()) return null;

  // Initial load
  getReservations(restaurantId)
    .then((data) => onChangeCallback(data))
    .catch((error) => console.error('Failed to load reservations', error));

  // Subscribe to changes
  const subscription = supabase
    .channel(`reservations:${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'reservations',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      async () => {
        // Refetch all reservations when any change occurs
        try {
          const data = await getReservations(restaurantId);
          onChangeCallback(data);
        } catch (error) {
          console.error('Failed to sync reservations', error);
        }
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    subscription.unsubscribe();
  };
}

async function countPendingReservations(restaurantId: string): Promise<number> {
  try {
    const { count, error } = await supabase
      .from('reservations')
      .select('*', { count: 'exact', head: true })
      .eq('restaurant_id', restaurantId)
      .eq('status', 'pending');

    if (error) return demoPendingReservationCount(restaurantId);
    return count ?? 0;
  } catch {
    return demoPendingReservationCount(restaurantId);
  }
}

// ─── Contact messages ─────────────────────────────────────────

export async function createContactMessage(
  payload: ContactMessagePayload
): Promise<ContactMessage> {
  return demoCreateContactMessage(payload);
}

export async function getContactMessages(restaurantId: string): Promise<ContactMessage[]> {
  return demoGetContactMessages(restaurantId);
}

export async function markContactMessageRead(id: string): Promise<ContactMessage | null> {
  return demoMarkContactMessageRead(id);
}

export async function deleteContactMessage(id: string): Promise<void> {
  demoDeleteContactMessage(id);
}
