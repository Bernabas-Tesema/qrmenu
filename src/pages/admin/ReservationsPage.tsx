import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  CalendarDays,
  Mail,
  Phone,
  Trash2,
  Users,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Clock,
  Hash,
} from 'lucide-react';
import { AdminHeader } from '@/components/admin/Sidebar';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/contexts/AuthContext';
import {
  SOBANA_RESTAURANT_ID,
  deleteReservation,
  getReservations,
  updateReservationStatus,
  subscribeToReservations,
} from '@/services/api';
import { formatRelativeTime, cn } from '@/utils';
import type { Reservation, ReservationStatus } from '@/types';

const STATUS_OPTIONS: { value: ReservationStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' },
];

function statusVariant(status: ReservationStatus): 'warning' | 'success' | 'error' | 'default' {
  if (status === 'pending') return 'warning';
  if (status === 'confirmed' || status === 'completed') return 'success';
  if (status === 'cancelled') return 'error';
  return 'default';
}

function notifyGuest(reservation: Reservation, tableNumber: string) {
  const subject = encodeURIComponent(
    `Reservation confirmed — Table ${tableNumber}`
  );
  const body = encodeURIComponent(
    [
      `Dear ${reservation.guest_name},`,
      '',
      'Your table reservation has been confirmed.',
      '',
      `Table number: ${tableNumber}`,
      `Date: ${reservation.reservation_date}`,
      `Time: ${reservation.reservation_time}`,
      `Guests: ${reservation.party_size}`,
      reservation.occasion ? `Occasion: ${reservation.occasion}` : '',
      '',
      'We look forward to welcoming you.',
      'Daros Hotel Service PLC',
    ]
      .filter(Boolean)
      .join('\n')
  );
  window.open(
    `mailto:${reservation.guest_email}?subject=${subject}&body=${body}`,
    '_blank'
  );
}

export function ReservationsAdminPage() {
  const { profile } = useAuth();
  const restaurantId = profile?.restaurant_id || SOBANA_RESTAURANT_ID;
  const [rows, setRows] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | ReservationStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const [confirmTarget, setConfirmTarget] = useState<Reservation | null>(null);
  const [tableNumber, setTableNumber] = useState('');
  const [tableError, setTableError] = useState('');
  const [notifyByEmail, setNotifyByEmail] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getReservations(restaurantId);
      setRows(data);
    } catch (error) {
      console.error('Failed to load reservations', error);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    // Initial load
    load();

    // Subscribe to real-time changes
    const unsubscribe = subscribeToReservations(restaurantId, (data) => {
      setRows(data);
    });

    unsubscribeRef.current = unsubscribe;

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
    };
  }, [restaurantId, load]);

  const filtered = useMemo(() => {
    if (filter === 'all') return rows;
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const pendingCount = rows.filter((r) => r.status === 'pending').length;

  const openConfirmModal = (reservation: Reservation) => {
    setConfirmTarget(reservation);
    setTableNumber(reservation.table_number || '');
    setTableError('');
    setNotifyByEmail(true);
  };

  const closeConfirmModal = () => {
    setConfirmTarget(null);
    setTableNumber('');
    setTableError('');
  };

  const onStatusChange = async (
    id: string,
    status: ReservationStatus,
    extras?: { table_number?: string | null }
  ) => {
    if (status === 'confirmed' && !extras?.table_number) {
      const row = rows.find((r) => r.id === id);
      if (row) openConfirmModal(row);
      return;
    }

    setBusyId(id);
    try {
      const updated = await updateReservationStatus(id, status, extras);
      if (updated) {
        setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
      }
    } catch (error) {
      console.error('Failed to update reservation status', error);
      alert('Unable to update reservation. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const submitConfirm = async () => {
    if (!confirmTarget) return;
    const table = tableNumber.trim();
    if (!table) {
      setTableError('Enter a table number');
      return;
    }

    setBusyId(confirmTarget.id);
    try {
      const updated = await updateReservationStatus(confirmTarget.id, 'confirmed', {
        table_number: table,
      });
      if (updated) {
        setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        if (notifyByEmail) notifyGuest(updated, table);
      }
      closeConfirmModal();
    } catch (error) {
      console.error('Failed to confirm reservation', error);
      setTableError('Unable to confirm this reservation right now.');
    } finally {
      setBusyId(null);
    }
  };

  const onDelete = async (id: string) => {
    if (!confirm('Delete this reservation permanently?')) return;
    setBusyId(id);
    try {
      await deleteReservation(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (error) {
      console.error('Failed to delete reservation', error);
      alert('Unable to delete reservation. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const resendNotification = (r: Reservation) => {
    if (!r.table_number) {
      openConfirmModal(r);
      return;
    }
    notifyGuest(r, r.table_number);
  };

  return (
    <div>
      <AdminHeader
        title="Reservations"
        action={undefined}
      />

      <div className="p-6 lg:p-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div />
          <Select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            options={[
              { value: 'all', label: 'All statuses' },
              ...STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
            ]}
            className="sm:w-48"
          />
        </div>

        {loading ? (
          <PageLoader />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<CalendarDays className="h-8 w-8" />}
            title="No reservations yet"
            description="When guests submit the Find a Table form, their details will appear here."
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((r) => (
              <Card key={r.id}>
                <CardBody className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-text-primary">{r.guest_name}</h3>
                        <Badge variant={statusVariant(r.status)}>{r.status}</Badge>
                        {r.table_number && (
                          <Badge variant="primary">Table {r.table_number}</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        Submitted {formatRelativeTime(r.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={r.status}
                        disabled={busyId === r.id}
                        onChange={(e) =>
                          onStatusChange(r.id, e.target.value as ReservationStatus)
                        }
                        className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
                      >
                        {STATUS_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => onDelete(r.id)}
                        className="rounded-lg p-2 text-error hover:bg-error/10"
                        aria-label="Delete reservation"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <InfoChip
                      icon={<Users className="h-4 w-4" />}
                      label="Party size"
                      value={`${r.party_size} ${r.party_size === 1 ? 'guest' : 'guests'}`}
                    />
                    <InfoChip
                      icon={<CalendarDays className="h-4 w-4" />}
                      label="Date"
                      value={r.reservation_date}
                    />
                    <InfoChip
                      icon={<Clock className="h-4 w-4" />}
                      label="Time"
                      value={r.reservation_time}
                    />
                    <InfoChip
                      icon={<CheckCircle2 className="h-4 w-4" />}
                      label="Occasion"
                      value={r.occasion || '—'}
                    />
                    <InfoChip
                      icon={<Hash className="h-4 w-4" />}
                      label="Table"
                      value={r.table_number ? `No. ${r.table_number}` : 'Not assigned'}
                    />
                  </div>

                  <div className="grid gap-2 border-t border-border pt-4 sm:grid-cols-2">
                    <a
                      href={`mailto:${r.guest_email}`}
                      className="flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
                    >
                      <Mail className="h-4 w-4 shrink-0" />
                      {r.guest_email}
                    </a>
                    <a
                      href={`tel:${r.guest_phone}`}
                      className="flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
                    >
                      <Phone className="h-4 w-4 shrink-0" />
                      {r.guest_phone}
                    </a>
                  </div>

                  {r.message && (
                    <div
                      className={cn(
                        'flex gap-2 rounded-xl bg-gray-50 p-3 text-sm text-text-secondary'
                      )}
                    >
                      <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <p>{r.message}</p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {r.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-success/10 px-3 py-1.5 text-xs font-medium text-success hover:bg-success/20"
                          onClick={() => openConfirmModal(r)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Confirm + table
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-error/10 px-3 py-1.5 text-xs font-medium text-error hover:bg-error/20"
                          onClick={() => onStatusChange(r.id, 'cancelled')}
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel
                        </button>
                      </>
                    )}
                    {r.status === 'confirmed' && (
                      <>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
                          onClick={() => openConfirmModal(r)}
                        >
                          <Hash className="h-3.5 w-3.5" /> Edit table
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-gray-200"
                          onClick={() => resendNotification(r)}
                        >
                          <Mail className="h-3.5 w-3.5" /> Email guest
                        </button>
                      </>
                    )}
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(confirmTarget)}
        onClose={closeConfirmModal}
        title="Confirm reservation"
        size="sm"
      >
        {confirmTarget && (
          <div className="space-y-4">
            <p className="text-sm text-text-secondary">
              Assign a table for <strong>{confirmTarget.guest_name}</strong> (
              {confirmTarget.reservation_date} · {confirmTarget.reservation_time}).
            </p>
            <Input
              label="Table number"
              value={tableNumber}
              onChange={(e) => {
                setTableNumber(e.target.value);
                setTableError('');
              }}
              placeholder="e.g. 12 or A3"
              error={tableError}
              autoFocus
            />
            <label className="flex items-center gap-2 text-sm text-text-primary">
              <input
                type="checkbox"
                checked={notifyByEmail}
                onChange={(e) => setNotifyByEmail(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              Email table number to guest ({confirmTarget.guest_email})
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeConfirmModal}
                className="rounded-xl px-4 py-2 text-sm font-medium text-text-secondary hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmTarget.id}
                onClick={submitConfirm}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                Confirm &amp; notify
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function InfoChip({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-gray-50/80 px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-xs text-text-secondary">
        {icon}
        {label}
      </div>
      <p className="mt-1 text-sm font-medium text-text-primary">{value}</p>
    </div>
  );
}
