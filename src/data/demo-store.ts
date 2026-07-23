import type {
  Category,
  MenuItem,
  Reservation,
  ReservationFormPayload,
  ReservationStatus,
  ContactMessage,
  ContactMessagePayload,
} from '@/types';
import {
  SOBANA_CATEGORIES,
  SOBANA_MENU_ITEMS,
  SOBANA_RESTAURANT_ID,
} from '@/data/sobana-menu';
import { getMenuItemImageByName } from '@/data/item-images';

const STORAGE_KEY = 'sobana-demo-menu-items';
const CATEGORIES_KEY = 'sobana-demo-categories';

function loadItems(): MenuItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as MenuItem[];
      const byId = new Map(stored.map((i) => [i.id, i]));
      // Merge any newly seeded items (e.g. Juice / Smoothie) into existing demo cache
      for (const seed of SOBANA_MENU_ITEMS) {
        if (!byId.has(seed.id)) byId.set(seed.id, { ...seed });
      }
      const merged = Array.from(byId.values());
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      return merged;
    }
  } catch {
    /* ignore */
  }
  return SOBANA_MENU_ITEMS.map((item) => ({ ...item }));
}

function saveItems(items: MenuItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function loadCategories(): Category[] {
  try {
    const raw = localStorage.getItem(CATEGORIES_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Category[];
      const byId = new Map(stored.map((c) => [c.id, c]));
      for (const seed of SOBANA_CATEGORIES) {
        if (!byId.has(seed.id)) {
          byId.set(seed.id, { ...seed });
        } else {
          // Keep admin edits but sync display_order / name from seed for known IDs if missing fields
          const existing = byId.get(seed.id)!;
          byId.set(seed.id, {
            ...existing,
            display_order: seed.display_order,
            image: existing.image || seed.image,
          });
        }
      }
      const merged = Array.from(byId.values());
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(merged));
      return merged;
    }
  } catch {
    /* ignore */
  }
  return SOBANA_CATEGORIES.map((c) => ({ ...c }));
}

function saveCategories(categories: Category[]) {
  localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
}

let itemsCache = typeof localStorage !== 'undefined' ? loadItems() : [...SOBANA_MENU_ITEMS];
let categoriesCache =
  typeof localStorage !== 'undefined' ? loadCategories() : [...SOBANA_CATEGORIES];

function withCategory(item: MenuItem): MenuItem {
  const category = categoriesCache.find((c) => c.id === item.category_id);
  return { ...item, category };
}

export function demoGetCategories(restaurantId: string, activeOnly = false): Category[] {
  if (restaurantId !== SOBANA_RESTAURANT_ID) return [];
  return categoriesCache
    .filter((c) => !activeOnly || c.status === 'active')
    .sort((a, b) => a.display_order - b.display_order);
}

export function demoGetMenuItems(restaurantId: string, categoryId?: string): MenuItem[] {
  if (restaurantId !== SOBANA_RESTAURANT_ID) return [];
  let items = itemsCache.map(withCategory);
  if (categoryId) items = items.filter((i) => i.category_id === categoryId);
  return items.sort((a, b) => a.display_order - b.display_order);
}

export function demoGetMenuItemById(id: string): MenuItem | null {
  const item = itemsCache.find((i) => i.id === id);
  return item ? withCategory(item) : null;
}

export function demoCreateMenuItem(
  item: Omit<MenuItem, 'id' | 'created_at' | 'updated_at' | 'category'>
): MenuItem {
  const now = new Date().toISOString();
  const created: MenuItem = {
    ...item,
    id: `item-${Date.now()}`,
    image: item.image || getMenuItemImageByName(item.name) || null,
    created_at: now,
    updated_at: now,
  };
  itemsCache = [...itemsCache, created];
  saveItems(itemsCache);
  return withCategory(created);
}

export function demoUpdateMenuItem(id: string, updates: Partial<MenuItem>): MenuItem {
  const index = itemsCache.findIndex((i) => i.id === id);
  if (index < 0) throw new Error('Item not found');
  const { category: _c, ...rest } = updates;
  void _c;
  const updated: MenuItem = {
    ...itemsCache[index],
    ...rest,
    updated_at: new Date().toISOString(),
  };
  itemsCache = [...itemsCache];
  itemsCache[index] = updated;
  saveItems(itemsCache);
  return withCategory(updated);
}

export function demoDeleteMenuItem(id: string): void {
  itemsCache = itemsCache.filter((i) => i.id !== id);
  saveItems(itemsCache);
}

export function demoCreateCategory(
  category: Omit<Category, 'id' | 'created_at'>
): Category {
  const created: Category = {
    ...category,
    id: `cat-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  categoriesCache = [...categoriesCache, created];
  saveCategories(categoriesCache);
  return created;
}

export function demoUpdateCategory(id: string, updates: Partial<Category>): Category {
  const index = categoriesCache.findIndex((c) => c.id === id);
  if (index < 0) throw new Error('Category not found');
  const updated = { ...categoriesCache[index], ...updates };
  categoriesCache = [...categoriesCache];
  categoriesCache[index] = updated;
  saveCategories(categoriesCache);
  return updated;
}

export function demoDeleteCategory(id: string): void {
  categoriesCache = categoriesCache.filter((c) => c.id !== id);
  itemsCache = itemsCache.filter((i) => i.category_id !== id);
  saveCategories(categoriesCache);
  saveItems(itemsCache);
}

export const DEMO_ADMIN = {
  email: 'berni@gmail.com',
  password: '12341234',
  profile: {
    id: 'demo-admin-user',
    full_name: 'Berni Admin',
    email: 'berni@gmail.com',
    role: 'admin' as const,
    restaurant_id: SOBANA_RESTAURANT_ID,
    avatar_url: null,
    created_at: new Date().toISOString(),
  },
};

const DEMO_SESSION_KEY = 'sobana-demo-admin-session';

export function isDemoAdminSession(): boolean {
  try {
    return localStorage.getItem(DEMO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDemoAdminSession(active: boolean) {
  if (active) localStorage.setItem(DEMO_SESSION_KEY, '1');
  else localStorage.removeItem(DEMO_SESSION_KEY);
}

// ─── Reservations (shared so admin can see guest bookings) ───

const RESERVATIONS_KEY = 'daros-reservations';

function loadReservations(): Reservation[] {
  try {
    const raw = localStorage.getItem(RESERVATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Reservation | Record<string, unknown>>;
    return parsed
      .map((row) => normalizeStoredReservation(row))
      .filter((r): r is Reservation => Boolean(r));
  } catch {
    return [];
  }
}

/** Accept both new Reservation shape and older booking payloads */
function normalizeStoredReservation(row: Reservation | Record<string, unknown>): Reservation | null {
  if (!row || typeof row !== 'object') return null;
  if ('guest_name' in row && 'reservation_date' in row) {
    const r = row as Reservation;
    return {
      ...r,
      table_number: r.table_number ?? null,
    };
  }
  // Legacy shape from earlier ReservationPage
  const legacy = row as Record<string, unknown>;
  if (!legacy.name && !legacy.guest_name) return null;
  const now = (legacy.createdAt as string) || new Date().toISOString();
  return {
    id: (legacy.id as string) || `res-legacy-${now}`,
    restaurant_id: (legacy.restaurant_id as string) || SOBANA_RESTAURANT_ID,
    guest_name: String(legacy.guest_name || legacy.name || ''),
    guest_email: String(legacy.guest_email || legacy.email || ''),
    guest_phone: String(legacy.guest_phone || legacy.phone || ''),
    party_size: Number(legacy.party_size || legacy.people || 1),
    reservation_date: String(legacy.reservation_date || legacy.date || ''),
    reservation_time: String(legacy.reservation_time || legacy.time || ''),
    occasion: (legacy.occasion as string) || null,
    message: (legacy.message as string) || null,
    table_number: (legacy.table_number as string) || null,
    status: ((legacy.status as ReservationStatus) || 'pending'),
    created_at: now,
    updated_at: (legacy.updated_at as string) || now,
  };
}

function saveReservations(rows: Reservation[]) {
  localStorage.setItem(RESERVATIONS_KEY, JSON.stringify(rows));
}

export function demoCreateReservation(payload: ReservationFormPayload): Reservation {
  const now = new Date().toISOString();
  const row: Reservation = {
    id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    restaurant_id: payload.restaurant_id,
    guest_name: payload.guest_name,
    guest_email: payload.guest_email,
    guest_phone: payload.guest_phone,
    party_size: payload.party_size,
    reservation_date: payload.reservation_date,
    reservation_time: payload.reservation_time,
    occasion: payload.occasion?.trim() || null,
    message: payload.message?.trim() || null,
    table_number: null,
    status: 'pending',
    created_at: now,
    updated_at: now,
  };
  const all = loadReservations();
  all.unshift(row);
  saveReservations(all);
  return row;
}

export function demoGetReservations(restaurantId: string): Reservation[] {
  return loadReservations()
    .filter((r) => r.restaurant_id === restaurantId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function demoUpdateReservationStatus(
  id: string,
  status: ReservationStatus,
  extras?: { table_number?: string | null }
): Reservation | null {
  const all = loadReservations();
  const index = all.findIndex((r) => r.id === id);
  if (index === -1) return null;
  const updated: Reservation = {
    ...all[index],
    status,
    updated_at: new Date().toISOString(),
  };
  if (extras && 'table_number' in extras) {
    updated.table_number = extras.table_number?.trim() || null;
  }
  all[index] = updated;
  saveReservations(all);
  return updated;
}

export function demoGetReservationsByEmail(
  restaurantId: string,
  email: string
): Reservation[] {
  const q = email.trim().toLowerCase();
  if (!q) return [];
  return demoGetReservations(restaurantId).filter(
    (r) => r.guest_email.toLowerCase() === q
  );
}

export function demoDeleteReservation(id: string): void {
  saveReservations(loadReservations().filter((r) => r.id !== id));
}

export function demoPendingReservationCount(restaurantId: string): number {
  return demoGetReservations(restaurantId).filter((r) => r.status === 'pending').length;
}

// ─── Contact messages ─────────────────────────────────────────

const CONTACT_KEY = 'daros-contact-messages';

function loadContactMessages(): ContactMessage[] {
  try {
    const raw = localStorage.getItem(CONTACT_KEY);
    if (raw) return JSON.parse(raw) as ContactMessage[];
  } catch {
    /* ignore */
  }
  return [];
}

function saveContactMessages(rows: ContactMessage[]) {
  localStorage.setItem(CONTACT_KEY, JSON.stringify(rows));
}

export function demoCreateContactMessage(payload: ContactMessagePayload): ContactMessage {
  const row: ContactMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    restaurant_id: payload.restaurant_id,
    name: payload.name.trim(),
    email: payload.email.trim(),
    phone: payload.phone?.trim() || null,
    subject: payload.subject.trim(),
    message: payload.message.trim(),
    status: 'new',
    created_at: new Date().toISOString(),
  };
  const all = loadContactMessages();
  all.unshift(row);
  saveContactMessages(all);
  return row;
}

export function demoGetContactMessages(restaurantId: string): ContactMessage[] {
  return loadContactMessages()
    .filter((m) => m.restaurant_id === restaurantId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function demoMarkContactMessageRead(id: string): ContactMessage | null {
  const all = loadContactMessages();
  const i = all.findIndex((m) => m.id === id);
  if (i === -1) return null;
  const updated = { ...all[i], status: 'read' as const };
  all[i] = updated;
  saveContactMessages(all);
  return updated;
}

export function demoDeleteContactMessage(id: string): void {
  saveContactMessages(loadContactMessages().filter((m) => m.id !== id));
}
