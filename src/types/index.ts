export type UserRole = 'admin' | 'staff';

export type AvailabilityStatus = 'available' | 'unavailable';

export type CategoryStatus = 'active' | 'inactive';

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  twitter?: string;
  tiktok?: string;
  youtube?: string;
  whatsapp?: string;
}

export interface OpeningHours {
  monday?: string;
  tuesday?: string;
  wednesday?: string;
  thursday?: string;
  friday?: string;
  saturday?: string;
  sunday?: string;
}

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  name_am?: string;
  logo: string | null;
  banner: string | null;
  description: string | null;
  description_am?: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  opening_hours: OpeningHours | null;
  social_links: SocialLinks | null;
  google_maps_url: string | null;
  welcome_message: string | null;
  welcome_message_am?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  restaurant_id: string;
  name: string;
  name_am?: string;
  image: string | null;
  display_order: number;
  status: CategoryStatus;
  created_at: string;
}

export interface MenuItem {
  id: string;
  category_id: string;
  restaurant_id: string;
  name: string;
  name_am?: string;
  description: string | null;
  description_am?: string | null;
  image: string | null;
  price: number;
  availability: AvailabilityStatus;
  display_order: number;
  created_at: string;
  updated_at: string;
  category?: Category;
}

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  role: UserRole;
  restaurant_id: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  restaurant_id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

export interface DashboardStats {
  totalCategories: number;
  totalMenuItems: number;
  availableItems: number;
  unavailableItems: number;
  pendingReservations?: number;
  newOrders?: number;
  activeOrders?: number;
  ordersToday?: number;
  revenueToday?: number;
  totalTables?: number;
}

// ─── Tables & orders ──────────────────────────────────────────

export interface DiningTable {
  id: string;
  restaurant_id: string;
  number: string;
  label: string;
  seats: number;
  is_active: boolean;
  created_at: string;
}

export type OrderStatus = 'new' | 'preparing' | 'ready' | 'served' | 'paid' | 'cancelled';

export interface OrderItem {
  id: number;
  menu_item_id: string | null;
  name: string;
  name_am: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  number: number;
  restaurant_id: string;
  table_number: string;
  customer_name: string;
  note: string;
  language: 'en' | 'am';
  status: OrderStatus;
  total: number;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface OrderPayload {
  restaurant_id: string;
  table_number: string;
  customer_name?: string;
  note?: string;
  language?: 'en' | 'am';
  items: { menu_item_id: string; quantity: number }[];
}

export type ReservationStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export interface Reservation {
  id: string;
  restaurant_id: string;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  party_size: number;
  reservation_date: string;
  reservation_time: string;
  occasion: string | null;
  message: string | null;
  table_number: string | null;
  status: ReservationStatus;
  created_at: string;
  updated_at: string;
}

export interface ReservationFormPayload {
  restaurant_id: string;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  party_size: number;
  reservation_date: string;
  reservation_time: string;
  occasion?: string;
  message?: string;
}

export interface ContactMessage {
  id: string;
  restaurant_id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'replied';
  created_at: string;
}

export interface ContactMessagePayload {
  restaurant_id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

export interface RestaurantFormData {
  name: string;
  slug: string;
  logo?: string;
  banner?: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  welcome_message: string;
  name_am?: string;
  welcome_message_am?: string;
  google_maps_url: string;
  opening_hours: OpeningHours;
  social_links: SocialLinks;
}

export interface CategoryFormData {
  name: string;
  name_am: string;
  image: string;
  display_order: number;
  status: CategoryStatus;
}

export interface MenuItemFormData {
  name: string;
  name_am: string;
  description: string;
  description_am: string;
  image: string;
  price: number;
  category_id: string;
  availability: AvailabilityStatus;
  display_order: number;
}
