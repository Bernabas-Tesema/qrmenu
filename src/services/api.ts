import { http } from '@/lib/http';
import type {
  Restaurant,
  Category,
  MenuItem,
  DashboardStats,
  ActivityLog,
  Reservation,
  ReservationFormPayload,
  ReservationStatus,
  ContactMessage,
  ContactMessagePayload,
  DiningTable,
  Order,
  OrderPayload,
  OrderStatus,
  Profile,
} from '@/types';
import { resolveCategoryImage } from '@/data/menu-images';

// ─── Mapping helpers ──────────────────────────────────────────

function mapCategory(row: Category): Category {
  return { ...row, image: resolveCategoryImage(row.name, row.image) };
}

function mapMenuItem(row: MenuItem): MenuItem {
  return {
    ...row,
    price: Number(row.price),
    category: row.category ? mapCategory(row.category) : undefined,
  };
}

function mapOrder(row: Order): Order {
  return {
    ...row,
    total: Number(row.total),
    items: row.items.map((i) => ({
      ...i,
      unit_price: Number(i.unit_price),
      subtotal: Number(i.subtotal),
    })),
  };
}

// ─── Restaurant ───────────────────────────────────────────────

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  try {
    return await http.get<Restaurant>(`/restaurants/${encodeURIComponent(slug)}/`);
  } catch {
    return null;
  }
}

export async function getRestaurantById(id: string): Promise<Restaurant | null> {
  return getRestaurantBySlug(id);
}

export async function updateRestaurant(
  id: string,
  updates: Partial<Restaurant>
): Promise<Restaurant | null> {
  const { id: _id, created_at: _c, updated_at: _u, ...rest } = updates;
  void _id; void _c; void _u;
  return http.patch<Restaurant>(`/restaurants/${id}/`, rest);
}

// ─── Categories ───────────────────────────────────────────────

export async function getCategories(restaurantId: string, activeOnly = false): Promise<Category[]> {
  const rows = await http.get<Category[]>('/categories/', {
    restaurant: restaurantId,
    active: activeOnly ? 1 : undefined,
  });
  return rows.map(mapCategory);
}

export async function getCategoryById(id: string): Promise<Category | null> {
  try {
    return mapCategory(await http.get<Category>(`/categories/${id}/`));
  } catch {
    return null;
  }
}

export async function createCategory(
  category: Omit<Category, 'id' | 'created_at'>
): Promise<Category> {
  return mapCategory(await http.post<Category>('/categories/', category));
}

export async function updateCategory(id: string, updates: Partial<Category>): Promise<Category> {
  return mapCategory(await http.patch<Category>(`/categories/${id}/`, updates));
}

export async function deleteCategory(id: string): Promise<void> {
  await http.delete(`/categories/${id}/`);
}

export async function reorderCategories(
  items: { id: string; display_order: number }[]
): Promise<void> {
  await http.post('/categories/reorder/', { items });
}

// ─── Menu Items ───────────────────────────────────────────────

export async function getMenuItems(
  restaurantId: string,
  categoryId?: string,
  options?: { availableOnly?: boolean }
): Promise<MenuItem[]> {
  const rows = await http.get<MenuItem[]>('/menu-items/', {
    restaurant: restaurantId,
    category: categoryId,
    available: options?.availableOnly ? 1 : undefined,
  });
  return rows.map(mapMenuItem);
}

export async function getMenuItemById(id: string): Promise<MenuItem | null> {
  try {
    return mapMenuItem(await http.get<MenuItem>(`/menu-items/${id}/`));
  } catch {
    return null;
  }
}

export async function searchMenuItems(restaurantId: string, query: string): Promise<MenuItem[]> {
  const rows = await http.get<MenuItem[]>('/menu-items/', {
    restaurant: restaurantId,
    available: 1,
    search: query,
  });
  return rows.map(mapMenuItem);
}

type MenuItemWrite = Omit<MenuItem, 'id' | 'created_at' | 'updated_at' | 'category'>;

export async function createMenuItem(item: MenuItemWrite): Promise<MenuItem> {
  return mapMenuItem(await http.post<MenuItem>('/menu-items/', item));
}

export async function updateMenuItem(id: string, updates: Partial<MenuItem>): Promise<MenuItem> {
  const { category, ...rest } = updates;
  void category;
  return mapMenuItem(await http.patch<MenuItem>(`/menu-items/${id}/`, rest));
}

export async function deleteMenuItem(id: string): Promise<void> {
  await http.delete(`/menu-items/${id}/`);
}

export async function getRelatedMenuItems(
  itemId: string,
  categoryId: string,
  limit = 4
): Promise<MenuItem[]> {
  try {
    const rows = await http.get<MenuItem[]>('/menu-items/', {
      category: categoryId,
      exclude: itemId,
      available: 1,
      limit,
    });
    return rows.map(mapMenuItem);
  } catch {
    return [];
  }
}

// ─── Tables ───────────────────────────────────────────────────

export async function getTables(restaurantId: string): Promise<DiningTable[]> {
  const rows = await http.get<DiningTable[]>('/tables/', { restaurant: restaurantId });
  // Natural order: 1, 2, … 10 rather than 1, 10, 2
  return rows.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
}

export async function createTable(
  table: Pick<DiningTable, 'restaurant_id' | 'number' | 'label' | 'seats' | 'is_active'>
): Promise<DiningTable> {
  return http.post<DiningTable>('/tables/', table);
}

export async function updateTable(id: string, updates: Partial<DiningTable>): Promise<DiningTable> {
  return http.patch<DiningTable>(`/tables/${id}/`, updates);
}

export async function deleteTable(id: string): Promise<void> {
  await http.delete(`/tables/${id}/`);
}

// ─── Orders ───────────────────────────────────────────────────

export async function placeOrder(payload: OrderPayload): Promise<Order> {
  return mapOrder(await http.post<Order>('/orders/', payload));
}

export async function getOrder(id: string): Promise<Order | null> {
  try {
    return mapOrder(await http.get<Order>(`/orders/${id}/`));
  } catch {
    return null;
  }
}

export async function getOrders(
  restaurantId: string,
  filters: { status?: OrderStatus[]; active?: boolean; today?: boolean; table?: string } = {}
): Promise<Order[]> {
  const rows = await http.get<Order[]>('/orders/', {
    restaurant: restaurantId,
    status: filters.status?.join(','),
    active: filters.active ? 1 : undefined,
    today: filters.today ? 1 : undefined,
    table: filters.table,
  });
  return rows.map(mapOrder);
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
  return mapOrder(await http.patch<Order>(`/orders/${id}/`, { status }));
}

export async function deleteOrder(id: string): Promise<void> {
  await http.delete(`/orders/${id}/`);
}

// ─── Dashboard ───────────────────────────────────────────────

export async function getDashboardStats(restaurantId: string): Promise<DashboardStats> {
  return http.get<DashboardStats>('/dashboard/', { restaurant: restaurantId });
}

export async function getRecentActivity(restaurantId: string, limit = 10): Promise<ActivityLog[]> {
  try {
    return await http.get<ActivityLog[]>('/activity/', { restaurant: restaurantId, limit });
  } catch {
    return [];
  }
}

// ─── Media ────────────────────────────────────────────────────

export async function uploadImage(file: File, folder: string): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  form.append('folder', folder);
  const res = await http.upload<{ url: string }>('/media/', form);
  return res.url;
}

export async function deleteImage(url: string): Promise<void> {
  await http.post('/media/delete-by-url/', { url });
}

export async function listImages(folder?: string): Promise<string[]> {
  const rows = await http.get<{ url: string }[]>('/media/', { folder });
  return rows.map((r) => r.url);
}

// ─── Profile ──────────────────────────────────────────────────

export async function updateProfile(
  _userId: string,
  updates: { full_name?: string; avatar_url?: string }
): Promise<Profile> {
  return http.patch<Profile>('/auth/me/', updates);
}

// ─── Reservations ─────────────────────────────────────────────

export async function createReservation(payload: ReservationFormPayload): Promise<Reservation> {
  return http.post<Reservation>('/reservations/', payload);
}

export async function getReservations(restaurantId: string): Promise<Reservation[]> {
  return http.get<Reservation[]>('/reservations/', { restaurant: restaurantId });
}

export async function updateReservationStatus(
  id: string,
  status: ReservationStatus,
  extras?: { table_number?: string | null }
): Promise<Reservation | null> {
  const payload: Record<string, unknown> = { status };
  if (extras && 'table_number' in extras) {
    payload.table_number = extras.table_number?.trim() || null;
  }
  return http.patch<Reservation>(`/reservations/${id}/`, payload);
}

export async function lookupReservationsByEmail(
  restaurantId: string,
  email: string
): Promise<Reservation[]> {
  return http.post<Reservation[]>('/reservations/lookup/', {
    restaurant_id: restaurantId,
    email: email.trim(),
  });
}

export async function deleteReservation(id: string): Promise<void> {
  await http.delete(`/reservations/${id}/`);
}

// ─── Contact messages ─────────────────────────────────────────

export async function createContactMessage(payload: ContactMessagePayload): Promise<ContactMessage> {
  return http.post<ContactMessage>('/contact-messages/', payload);
}

export async function getContactMessages(restaurantId: string): Promise<ContactMessage[]> {
  return http.get<ContactMessage[]>('/contact-messages/', { restaurant: restaurantId });
}

export async function markContactMessageRead(id: string): Promise<ContactMessage | null> {
  return http.patch<ContactMessage>(`/contact-messages/${id}/`, { status: 'read' });
}

export async function deleteContactMessage(id: string): Promise<void> {
  await http.delete(`/contact-messages/${id}/`);
}
