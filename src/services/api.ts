import { apiFetch, getAccessToken, resolveMediaUrl } from '@/lib/apiClient';
import type {
  Restaurant,
  Category,
  MenuItem,
  DashboardStats,
  ActivityLog,
  Profile,
  Reservation,
  ReservationFormPayload,
  ReservationStatus,
  ContactMessage,
  ContactMessagePayload,
  Order,
  OrderFormPayload,
  OrderStatus,
} from '@/types';
import { resolveCategoryImage } from '@/data/menu-images';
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

export { SOBANA_RESTAURANT_ID };

function normalizeCategory(category: Category): Category {
  return {
    ...category,
    image: resolveCategoryImage(category.name, resolveMediaUrl(category.image)),
  };
}

function normalizeMenuItem(item: MenuItem): MenuItem {
  return {
    ...item,
    image: resolveMediaUrl(item.image),
    price: Number(item.price),
    category: item.category ? normalizeCategory(item.category) : undefined,
  };
}

function normalizeRestaurant(r: Restaurant): Restaurant {
  return {
    ...r,
    logo: resolveMediaUrl(r.logo),
    banner: resolveMediaUrl(r.banner),
  };
}

// ─── Restaurant ───────────────────────────────────────────────

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  if (useLocalData()) return getDemoRestaurantBySlug(slug);

  try {
    const data = await apiFetch<Restaurant>(`/restaurants/slug/${encodeURIComponent(slug)}/`, {
      skipAuth: true,
    });
    return normalizeRestaurant(data);
  } catch {
    return getDemoRestaurantBySlug(slug);
  }
}

export async function getRestaurantById(id: string): Promise<Restaurant | null> {
  if (useLocalData()) return getDemoRestaurantById(id);

  try {
    const data = await apiFetch<Restaurant>(`/restaurants/${encodeURIComponent(id)}/`, {
      skipAuth: true,
    });
    return normalizeRestaurant(data);
  } catch {
    return getDemoRestaurantById(id);
  }
}

export async function updateRestaurant(
  id: string,
  updates: Partial<Restaurant>
): Promise<Restaurant | null> {
  if (useLocalData()) return getDemoRestaurantById(id);

  const data = await apiFetch<Restaurant>(`/restaurants/${encodeURIComponent(id)}/`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return normalizeRestaurant(data);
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
    const params = new URLSearchParams({ restaurant_id: restaurantId });
    if (activeOnly) params.set('active_only', 'true');
    const data = await apiFetch<Category[]>(`/categories/?${params.toString()}`, {
      skipAuth: true,
    });
    return data.map(normalizeCategory);
  } catch {
    return demoGetCategories(restaurantId, activeOnly);
  }
}

export async function getCategoryById(id: string): Promise<Category | null> {
  if (useLocalData()) {
    return demoGetCategories(SOBANA_RESTAURANT_ID).find((c) => c.id === id) || getDemoCategoryById(id);
  }

  try {
    const data = await apiFetch<Category>(`/categories/${encodeURIComponent(id)}/`, {
      skipAuth: true,
    });
    return normalizeCategory(data);
  } catch {
    return getDemoCategoryById(id);
  }
}

export async function createCategory(
  category: Omit<Category, 'id' | 'created_at'>
): Promise<Category> {
  if (useLocalData()) return demoCreateCategory(category);

  const data = await apiFetch<Category>('/categories/', {
    method: 'POST',
    body: JSON.stringify(category),
  });
  return normalizeCategory(data);
}

export async function updateCategory(id: string, updates: Partial<Category>): Promise<Category> {
  if (useLocalData()) return demoUpdateCategory(id, updates);

  const data = await apiFetch<Category>(`/categories/${encodeURIComponent(id)}/`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return normalizeCategory(data);
}

export async function deleteCategory(id: string): Promise<void> {
  if (useLocalData()) {
    demoDeleteCategory(id);
    return;
  }
  await apiFetch<void>(`/categories/${encodeURIComponent(id)}/`, {
    method: 'DELETE',
  });
}

export async function reorderCategories(
  items: { id: string; display_order: number }[]
): Promise<void> {
  if (useLocalData()) return;
  await apiFetch('/categories/reorder/', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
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
    const params = new URLSearchParams({ restaurant_id: restaurantId });
    if (categoryId) params.set('category_id', categoryId);
    if (availableOnly) params.set('available_only', 'true');
    const data = await apiFetch<MenuItem[]>(`/menu-items/?${params.toString()}`, {
      skipAuth: true,
    });
    return data.map(normalizeMenuItem);
  } catch {
    return demoMenuItems(restaurantId, categoryId, availableOnly);
  }
}

export async function getMenuItemById(id: string): Promise<MenuItem | null> {
  if (useLocalData()) return demoGetMenuItemById(id);

  try {
    const data = await apiFetch<MenuItem>(`/menu-items/${encodeURIComponent(id)}/`, {
      skipAuth: true,
    });
    return normalizeMenuItem(data);
  } catch {
    return demoGetMenuItemById(id);
  }
}

export async function searchMenuItems(
  restaurantId: string,
  query: string
): Promise<MenuItem[]> {
  if (useLocalData()) {
    return searchDemoMenuItems(restaurantId, query).filter((i) => i.availability === 'available');
  }

  try {
    const params = new URLSearchParams({
      restaurant_id: restaurantId,
      available_only: 'true',
      q: query,
    });
    const data = await apiFetch<MenuItem[]>(`/menu-items/?${params.toString()}`, {
      skipAuth: true,
    });
    return data.map(normalizeMenuItem);
  } catch {
    return searchDemoMenuItems(restaurantId, query).filter((i) => i.availability === 'available');
  }
}

export async function createMenuItem(
  item: Omit<MenuItem, 'id' | 'created_at' | 'updated_at' | 'category'>
): Promise<MenuItem> {
  if (useLocalData()) return demoCreateMenuItem(item);

  const data = await apiFetch<MenuItem>('/menu-items/', {
    method: 'POST',
    body: JSON.stringify(item),
  });
  return normalizeMenuItem(data);
}

export async function updateMenuItem(
  id: string,
  updates: Partial<MenuItem>
): Promise<MenuItem> {
  const { category, ...rest } = updates;
  void category;

  if (useLocalData()) return demoUpdateMenuItem(id, rest);

  const data = await apiFetch<MenuItem>(`/menu-items/${encodeURIComponent(id)}/`, {
    method: 'PATCH',
    body: JSON.stringify(rest),
  });
  return normalizeMenuItem(data);
}

export async function deleteMenuItem(id: string): Promise<void> {
  if (useLocalData()) {
    demoDeleteMenuItem(id);
    return;
  }
  await apiFetch<void>(`/menu-items/${encodeURIComponent(id)}/`, {
    method: 'DELETE',
  });
}

export async function getRelatedMenuItems(
  itemId: string,
  categoryId: string,
  limit = 4
): Promise<MenuItem[]> {
  if (useLocalData()) return getDemoRelatedItems(itemId, categoryId, limit);

  try {
    const data = await apiFetch<MenuItem[]>(
      `/menu-items/${encodeURIComponent(itemId)}/related/?limit=${limit}`,
      { skipAuth: true }
    );
    return data.map(normalizeMenuItem);
  } catch {
    return getDemoRelatedItems(itemId, categoryId, limit);
  }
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
    const params = new URLSearchParams({ restaurant_id: restaurantId });
    return await apiFetch<DashboardStats>(`/dashboard/stats/?${params.toString()}`);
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
  if (useLocalData()) return [];

  try {
    const params = new URLSearchParams({
      restaurant_id: restaurantId,
      limit: String(limit),
    });
    return await apiFetch<ActivityLog[]>(`/activity-logs/?${params.toString()}`);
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
  if (useLocalData() || !getAccessToken()) return;

  try {
    await apiFetch('/activity-logs/', {
      method: 'POST',
      body: JSON.stringify({
        restaurant_id: restaurantId,
        action,
        entity_type: entityType,
        entity_id: entityId || null,
        details: details || null,
      }),
    });
  } catch {
    /* non-blocking */
  }
}

// ─── Storage / Media ──────────────────────────────────────────

export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!getAccessToken()) {
    throw new Error('You must be signed in to upload images. Sign out and sign in again.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  const data = await apiFetch<{ url: string }>('/media/', {
    method: 'POST',
    body: formData,
  });
  return resolveMediaUrl(data.url) || data.url;
}

export async function deleteImage(url: string): Promise<void> {
  await apiFetch('/media/', {
    method: 'DELETE',
    body: JSON.stringify({ url }),
  });
}

export async function listImages(folder?: string): Promise<string[]> {
  const params = new URLSearchParams();
  if (folder) params.set('folder', folder);
  const query = params.toString();
  const data = await apiFetch<{ urls: string[] }>(`/media/${query ? `?${query}` : ''}`);
  return (data.urls || []).map((u) => resolveMediaUrl(u) || u);
}

// ─── Profile ──────────────────────────────────────────────────

export async function getProfile(_userId: string): Promise<Profile | null> {
  try {
    return await apiFetch<Profile>('/auth/me/');
  } catch {
    return null;
  }
}

export async function updateProfile(
  _userId: string,
  updates: { full_name?: string; avatar_url?: string }
): Promise<Profile> {
  return apiFetch<Profile>('/auth/me/', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

// ─── Reservations ─────────────────────────────────────────────

export async function createReservation(
  payload: ReservationFormPayload
): Promise<Reservation> {
  if (useLocalData()) {
    return demoCreateReservation(payload);
  }

  return apiFetch<Reservation>('/reservations/', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  });
}

export async function getReservations(restaurantId: string): Promise<Reservation[]> {
  if (useLocalData()) return demoGetReservations(restaurantId);
  if (!getAccessToken()) return [];

  try {
    const params = new URLSearchParams({ restaurant_id: restaurantId });
    return await apiFetch<Reservation[]>(`/reservations/?${params.toString()}`);
  } catch {
    return [];
  }
}

export async function updateReservationStatus(
  id: string,
  status: ReservationStatus,
  extras?: { table_number?: string | null }
): Promise<Reservation | null> {
  if (useLocalData()) return demoUpdateReservationStatus(id, status, extras);

  const payload: Record<string, unknown> = { status };
  if (extras && 'table_number' in extras) {
    payload.table_number = extras.table_number?.trim() || null;
  }

  return apiFetch<Reservation>(`/reservations/${encodeURIComponent(id)}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function lookupReservationsByEmail(
  restaurantId: string,
  email: string
): Promise<Reservation[]> {
  if (useLocalData()) return demoGetReservationsByEmail(restaurantId, email);

  const params = new URLSearchParams({
    restaurant_id: restaurantId,
    email: email.trim(),
  });
  return apiFetch<Reservation[]>(`/reservations/lookup/?${params.toString()}`, {
    skipAuth: true,
  });
}

export async function deleteReservation(id: string): Promise<void> {
  if (useLocalData()) {
    demoDeleteReservation(id);
    return;
  }

  await apiFetch<void>(`/reservations/${encodeURIComponent(id)}/`, {
    method: 'DELETE',
  });
}

// Polling subscription for reservation updates across devices
export function subscribeToReservations(
  restaurantId: string,
  onChangeCallback: ReservationChangeCallback
): (() => void) | null {
  if (useLocalData()) return null;

  let active = true;
  const load = () => {
    getReservations(restaurantId)
      .then((data) => {
        if (active) onChangeCallback(data);
      })
      .catch((error) => console.error('Failed to load reservations', error));
  };

  load();
  const timerId = window.setInterval(load, 10000);

  return () => {
    active = false;
    window.clearInterval(timerId);
  };
}

// ─── Contact messages ─────────────────────────────────────────

export async function createContactMessage(
  payload: ContactMessagePayload
): Promise<ContactMessage> {
  if (useLocalData()) return demoCreateContactMessage(payload);

  return apiFetch<ContactMessage>('/contact-messages/', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  });
}

export async function getContactMessages(restaurantId: string): Promise<ContactMessage[]> {
  if (useLocalData()) return demoGetContactMessages(restaurantId);
  if (!getAccessToken()) return [];

  const params = new URLSearchParams({ restaurant_id: restaurantId });
  return apiFetch<ContactMessage[]>(`/contact-messages/?${params.toString()}`);
}

export async function markContactMessageRead(id: string): Promise<ContactMessage | null> {
  if (useLocalData()) return demoMarkContactMessageRead(id);

  return apiFetch<ContactMessage>(`/contact-messages/${encodeURIComponent(id)}/`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'read' }),
  });
}

export async function deleteContactMessage(id: string): Promise<void> {
  if (useLocalData()) {
    demoDeleteContactMessage(id);
    return;
  }

  await apiFetch<void>(`/contact-messages/${encodeURIComponent(id)}/`, {
    method: 'DELETE',
  });
}

// ─── Orders ───────────────────────────────────────────────────

type OrderChangeCallback = (orders: Order[]) => void;

export async function createOrder(payload: OrderFormPayload): Promise<Order> {
  return apiFetch<Order>('/orders/', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  });
}

export async function getOrders(restaurantId: string): Promise<Order[]> {
  if (!getAccessToken()) return [];
  try {
    const params = new URLSearchParams({ restaurant_id: restaurantId });
    return await apiFetch<Order[]>(`/orders/?${params.toString()}`);
  } catch {
    return [];
  }
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus
): Promise<Order> {
  return apiFetch<Order>(`/orders/${encodeURIComponent(id)}/`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteOrder(id: string): Promise<void> {
  await apiFetch<void>(`/orders/${encodeURIComponent(id)}/`, {
    method: 'DELETE',
  });
}

export function subscribeToOrders(
  restaurantId: string,
  onChangeCallback: OrderChangeCallback
): () => void {
  let active = true;
  const load = () => {
    getOrders(restaurantId)
      .then((data) => {
        if (active) onChangeCallback(data);
      })
      .catch((error) => console.error('Failed to load orders', error));
  };

  load();
  const timerId = window.setInterval(load, 8000);

  return () => {
    active = false;
    window.clearInterval(timerId);
  };
}
