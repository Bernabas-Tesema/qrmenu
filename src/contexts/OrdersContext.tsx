import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getOrders } from '@/services/api';
import type { Order } from '@/types';

const POLL_MS = 5000;
const SOUND_KEY = 'qrmenu-admin-order-sound';

interface OrdersContextType {
  /** Active orders (any day) plus everything from today, newest first. */
  orders: Order[];
  newCount: number;
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  refresh: () => Promise<void>;
  replaceOrder: (order: Order) => void;
  removeOrder: (id: string) => void;
  soundOn: boolean;
  setSoundOn: (on: boolean) => void;
}

const OrdersContext = createContext<OrdersContextType | undefined>(undefined);

/** Short two-tone chime generated with WebAudio (no audio file needed). */
function playChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
    window.setTimeout(() => ctx.close(), 1000);
  } catch {
    /* audio not available */
  }
}

function notify(order: Order) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const items = order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ');
  const n = new Notification(`New order · Table ${order.table_number}`, {
    body: `#${order.number} — ${items}`,
    tag: order.id,
  });
  n.onclick = () => {
    window.focus();
    n.close();
  };
}

export function OrdersProvider({
  restaurantId,
  children,
}: {
  restaurantId: string | null | undefined;
  children: ReactNode;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [soundOn, setSoundOnState] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off');
  const seenNewIds = useRef<Set<string> | null>(null);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  const setSoundOn = (on: boolean) => {
    setSoundOnState(on);
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    if (on) playChime();
  };

  const refresh = useCallback(async () => {
    if (!restaurantId) {
      setLoading(false);
      return;
    }
    try {
      const [active, today] = await Promise.all([
        getOrders(restaurantId, { active: true }),
        getOrders(restaurantId, { today: true }),
      ]);
      const byId = new Map<string, Order>();
      [...active, ...today].forEach((o) => byId.set(o.id, o));
      const merged = [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));

      const newOnes = merged.filter((o) => o.status === 'new');
      if (seenNewIds.current) {
        const fresh = newOnes.filter((o) => !seenNewIds.current!.has(o.id));
        if (fresh.length > 0) {
          if (soundRef.current) playChime();
          fresh.forEach(notify);
        }
      }
      seenNewIds.current = new Set(newOnes.map((o) => o.id));

      setOrders(merged);
      setError(null);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load orders');
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    refresh();
    // Keep polling in background tabs too, so the chime/notification still fires
    const timer = window.setInterval(refresh, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  const replaceOrder = (order: Order) =>
    setOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)));
  const removeOrder = (id: string) => setOrders((prev) => prev.filter((o) => o.id !== id));

  const newCount = orders.filter((o) => o.status === 'new').length;

  return (
    <OrdersContext.Provider
      value={{
        orders,
        newCount,
        loading,
        error,
        lastUpdated,
        refresh,
        replaceOrder,
        removeOrder,
        soundOn,
        setSoundOn,
      }}
    >
      {children}
    </OrdersContext.Provider>
  );
}

export function useOrders() {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error('useOrders must be used within OrdersProvider');
  return ctx;
}
