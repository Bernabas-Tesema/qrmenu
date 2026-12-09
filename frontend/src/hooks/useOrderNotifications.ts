import { useCallback, useEffect, useRef, useState } from 'react';
import { getOrders } from '@/services/api';
import type { Order } from '@/types';

const POLL_INTERVAL_MS = 10000;

function notifyNewOrder(order: Order) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const notification = new Notification(`New Order — Table ${order.table_number}`, {
    body: `${itemCount} item${itemCount === 1 ? '' : 's'} • ${order.total_amount.toLocaleString()} ETB`,
  });

  notification.onclick = () => {
    window.focus();
    notification.close();
  };
}

export function useOrderNotifications(restaurantId: string | undefined) {
  const [pendingCount, setPendingCount] = useState(0);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const readyRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!restaurantId) {
      setPendingCount(0);
      return;
    }

    try {
      const orders = await getOrders(restaurantId);
      const pending = orders.filter((o) => o.status === 'pending');
      const nextSeen = new Set(pending.map((o) => o.id));

      if (readyRef.current) {
        const newest = pending.find((o) => !seenOrderIdsRef.current.has(o.id));
        if (newest) notifyNewOrder(newest);
      }

      seenOrderIdsRef.current = nextSeen;
      readyRef.current = true;
      setPendingCount(pending.length);
    } catch {
      /* ignore */
    }
  }, [restaurantId]);

  useEffect(() => {
    refresh();
    if (!restaurantId) return undefined;
    const timerId = window.setInterval(refresh, POLL_INTERVAL_MS);
    return () => window.clearInterval(timerId);
  }, [refresh, restaurantId]);

  return { pendingCount, refresh };
}
