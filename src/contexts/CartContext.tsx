import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';

export interface CartLine {
  id: string;
  name: string;
  name_am?: string;
  price: number;
  image: string | null;
  quantity: number;
}

export interface CartItemInput {
  id: string;
  name: string;
  name_am?: string;
  price: number;
  image?: string | null;
}

interface CartContextType {
  items: CartLine[];
  total: number;
  count: number;
  addItem: (item: CartItemInput) => void;
  removeItem: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  getQuantity: (id: string) => number;
  /** Table the guest is sitting at (from the table QR code, or chosen at checkout). */
  tableNumber: string;
  setTableNumber: (table: string) => void;
  /** Ids of orders placed from this device, newest first. */
  recentOrderIds: string[];
  rememberOrder: (id: string) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);
const CART_KEY = 'daros-cart';
const TABLE_KEY = 'daros-table';
const ORDERS_KEY = 'daros-orders';
const MAX_LINE_QUANTITY = 50;

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode) */
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [items, setItems] = useState<CartLine[]>(() => load(CART_KEY, []));
  const [tableNumber, setTableNumberState] = useState<string>(() => load(TABLE_KEY, ''));
  const [recentOrderIds, setRecentOrderIds] = useState<string[]>(() => load(ORDERS_KEY, []));

  useEffect(() => save(CART_KEY, items), [items]);
  useEffect(() => save(TABLE_KEY, tableNumber), [tableNumber]);
  useEffect(() => save(ORDERS_KEY, recentOrderIds), [recentOrderIds]);

  // Table QR codes link to /r/<slug>?table=<number>
  useEffect(() => {
    const fromUrl = new URLSearchParams(location.search).get('table')?.trim();
    if (fromUrl) setTableNumberState(fromUrl.slice(0, 20));
  }, [location.search]);

  const setTableNumber = useCallback((table: string) => setTableNumberState(table.trim()), []);

  const addItem = useCallback((item: CartItemInput) => {
    setItems((prev) => {
      const existing = prev.find((p) => p.id === item.id);
      if (existing) {
        return prev.map((p) =>
          p.id === item.id ? { ...p, quantity: Math.min(p.quantity + 1, MAX_LINE_QUANTITY) } : p
        );
      }
      return [
        ...prev,
        {
          id: item.id,
          name: item.name,
          name_am: item.name_am,
          price: item.price,
          image: item.image ?? null,
          quantity: 1,
        },
      ];
    });
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => {
      const existing = prev.find((p) => p.id === id);
      if (!existing) return prev;
      if (existing.quantity <= 1) return prev.filter((p) => p.id !== id);
      return prev.map((p) => (p.id === id ? { ...p, quantity: p.quantity - 1 } : p));
    });
  }, []);

  const setQuantity = useCallback((id: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) return prev.filter((p) => p.id !== id);
      return prev.map((p) =>
        p.id === id ? { ...p, quantity: Math.min(quantity, MAX_LINE_QUANTITY) } : p
      );
    });
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const rememberOrder = useCallback((id: string) => {
    setRecentOrderIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 10));
  }, []);

  const getQuantity = (id: string) => items.find((i) => i.id === id)?.quantity ?? 0;

  const total = useMemo(() => items.reduce((sum, i) => sum + i.price * i.quantity, 0), [items]);
  const count = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        total,
        count,
        addItem,
        removeItem,
        setQuantity,
        clearCart,
        getQuantity,
        tableNumber,
        setTableNumber,
        recentOrderIds,
        rememberOrder,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
