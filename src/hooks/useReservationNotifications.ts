import { useCallback, useEffect, useRef, useState } from 'react';
import { getReservations } from '@/services/api';
import type { Reservation } from '@/types';

const RESERVATIONS_STORAGE_KEY = 'daros-reservations';
const POLL_INTERVAL_MS = 15000;

function formatReservationSummary(reservation: Reservation) {
  const parts = [
    `${reservation.guest_name} submitted a reservation`,
    `${reservation.party_size} guest${reservation.party_size === 1 ? '' : 's'}`,
    `${reservation.reservation_date} at ${reservation.reservation_time}`,
  ];

  if (reservation.message?.trim()) {
    parts.push(`Note: ${reservation.message.trim()}`);
  }

  return parts.join(' • ');
}

function notifyAdmin(reservation: Reservation) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const notification = new Notification('New reservation received', {
    body: formatReservationSummary(reservation),
  });

  notification.onclick = () => {
    window.focus();
    notification.close();
  };
}

export function useReservationNotifications(restaurantId: string | undefined) {
  const [pendingCount, setPendingCount] = useState(0);
  const [latestReservation, setLatestReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const seenReservationIdsRef = useRef<Set<string>>(new Set());
  const readyRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!restaurantId) {
      setPendingCount(0);
      setLatestReservation(null);
      setLoading(false);
      return;
    }

    try {
      const reservations = await getReservations(restaurantId);
      const pendingReservations = reservations.filter((reservation) => reservation.status === 'pending');
      const nextPendingCount = pendingReservations.length;
      const nextLatestReservation = pendingReservations[0] ?? null;
      const nextSeenIds = new Set(pendingReservations.map((reservation) => reservation.id));

      if (readyRef.current) {
        const newReservations = pendingReservations.filter(
          (reservation) => !seenReservationIdsRef.current.has(reservation.id)
        );

        if (newReservations.length > 0) {
          const newestReservation = newReservations.reduce((current, candidate) => {
            if (!current) return candidate;
            return candidate.created_at > current.created_at ? candidate : current;
          }, newReservations[0]);
          notifyAdmin(newestReservation);
        }
      }

      seenReservationIdsRef.current = nextSeenIds;
      readyRef.current = true;
      setPendingCount(nextPendingCount);
      setLatestReservation(nextLatestReservation);
    } catch (error) {
      console.error('Failed to load reservation notifications', error);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    let timerId: number | undefined;

    refresh();

    if (restaurantId) {
      timerId = window.setInterval(refresh, POLL_INTERVAL_MS);

      const handleStorage = (event: StorageEvent) => {
        if (event.key === RESERVATIONS_STORAGE_KEY || event.key === null) {
          refresh();
        }
      };

      window.addEventListener('storage', handleStorage);

      return () => {
        if (timerId) window.clearInterval(timerId);
        window.removeEventListener('storage', handleStorage);
      };
    }

    return undefined;
  }, [refresh, restaurantId]);

  return {
    pendingCount,
    latestReservation,
    loading,
    refresh,
  };
}