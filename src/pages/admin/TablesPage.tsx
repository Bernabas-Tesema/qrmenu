import { useCallback, useEffect, useState } from 'react';
import { Download, Pencil, Plus, Printer, QrCode, Trash2, Armchair } from 'lucide-react';
import { AdminHeader } from '@/components/admin/Sidebar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { getQrImageUrl, getTableMenuUrl } from '@/components/admin/QrCodePanel';
import { useAuth } from '@/contexts/AuthContext';
import { useOrders } from '@/contexts/OrdersContext';
import { createTable, deleteTable, getTables, updateTable } from '@/services/api';
import { cn, formatPrice } from '@/utils';
import type { DiningTable } from '@/types';

interface TableForm {
  number: string;
  label: string;
  seats: number;
}

const EMPTY_FORM: TableForm = { number: '', label: '', seats: 4 };

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Opens a print-ready sheet with one QR card per table. */
function printQrSheet(tables: DiningTable[]) {
  const win = window.open('', '_blank');
  if (!win) {
    alert('Allow pop-ups to print the QR sheet.');
    return;
  }
  const cards = tables
    .map(
      (tbl) => `
      <div class="card">
        <img src="${getQrImageUrl(getTableMenuUrl(tbl.number), 400)}" alt="" />
        <div class="num">Table ${escapeHtml(tbl.number)}</div>
        <div class="am">ጠረጴዛ ${escapeHtml(tbl.number)}</div>
        <div class="hint">Scan to see the menu &amp; order · ምናሌውን ለማየትና ለማዘዝ ይቃኙ</div>
      </div>`
    )
    .join('');
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Table QR codes</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Noto+Sans+Ethiopic:wght@400;700&display=swap" rel="stylesheet">
    <style>
      body{font-family:Inter,'Noto Sans Ethiopic',sans-serif;margin:24px;color:#222}
      .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:20px}
      .card{border:2px solid #F1B233;border-radius:18px;padding:20px;text-align:center;break-inside:avoid}
      img{width:220px;height:220px}
      .num{font-size:28px;font-weight:700;margin-top:8px}
      .am{font-size:18px;font-weight:700;color:#555}
      .hint{font-size:12px;color:#666;margin-top:6px}
    </style></head><body><div class="grid">${cards}</div>
    <script>window.onload=()=>setTimeout(()=>window.print(),600)</script></body></html>`);
  win.document.close();
}

async function downloadQr(tbl: DiningTable) {
  const url = getQrImageUrl(getTableMenuUrl(tbl.number), 600);
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = `table-${tbl.number}-qr.png`;
    a.click();
    URL.revokeObjectURL(objectUrl);
  } catch {
    window.open(url, '_blank');
  }
}

export function TablesPage() {
  const { profile } = useAuth();
  const restaurantId = profile?.restaurant_id ?? '';
  const { orders } = useOrders();
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<DiningTable | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<TableForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [qrFor, setQrFor] = useState<DiningTable | null>(null);
  const [bulkCount, setBulkCount] = useState(10);

  const load = useCallback(async () => {
    if (!restaurantId) return;
    try {
      setTables(await getTables(restaurantId));
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    const nums = tables.map((t) => parseInt(t.number, 10)).filter((n) => !Number.isNaN(n));
    setForm({ ...EMPTY_FORM, number: String(nums.length ? Math.max(...nums) + 1 : 1) });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (tbl: DiningTable) => {
    setEditing(tbl);
    setForm({ number: tbl.number, label: tbl.label, seats: tbl.seats });
    setFormError('');
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await updateTable(editing.id, form);
      } else {
        await createTable({ ...form, restaurant_id: restaurantId, is_active: true });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save table');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (tbl: DiningTable) => {
    await updateTable(tbl.id, { is_active: !tbl.is_active });
    load();
  };

  const remove = async (tbl: DiningTable) => {
    if (!confirm(`Delete table ${tbl.number}? Its printed QR code will stop matching a table.`)) return;
    await deleteTable(tbl.id);
    load();
  };

  const addMany = async () => {
    const existing = new Set(tables.map((t) => t.number));
    const nums = tables.map((t) => parseInt(t.number, 10)).filter((n) => !Number.isNaN(n));
    let next = nums.length ? Math.max(...nums) + 1 : 1;
    setSaving(true);
    try {
      for (let i = 0; i < bulkCount; i++) {
        while (existing.has(String(next))) next++;
        await createTable({
          restaurant_id: restaurantId,
          number: String(next),
          label: '',
          seats: 4,
          is_active: true,
        });
        existing.add(String(next));
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not add tables');
    } finally {
      setSaving(false);
      load();
    }
  };

  const openByTable = new Map<string, { count: number; total: number }>();
  for (const o of orders) {
    if (!['new', 'preparing', 'ready', 'served'].includes(o.status)) continue;
    const entry = openByTable.get(o.table_number) ?? { count: 0, total: 0 };
    entry.count += 1;
    entry.total += o.total;
    openByTable.set(o.table_number, entry);
  }

  const activeTables = tables.filter((t) => t.is_active);

  return (
    <div>
      <AdminHeader
        title="Tables & QR codes"
        action={
          <div className="flex gap-2">
            {activeTables.length > 0 && (
              <Button variant="outline" onClick={() => printQrSheet(activeTables)}>
                <Printer className="h-4 w-4" />
                <span className="hidden sm:inline">Print all QR codes</span>
              </Button>
            )}
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add table
            </Button>
          </div>
        }
      />

      <div className="p-6 lg:p-8">
        <p className="mb-6 max-w-2xl text-sm text-text-secondary">
          Each table has its own QR code. When a guest scans it, the menu opens with that table number
          already filled in, so every order shows up on the Orders page with the right table.
        </p>

        {loading ? (
          <PageLoader />
        ) : tables.length === 0 ? (
          <div className="space-y-4">
            <EmptyState
              icon={<Armchair className="h-8 w-8" />}
              title="No tables yet"
              description="Without tables, guests type any table number when ordering. Add tables to give each one a QR code."
            />
            <div className="flex items-center justify-center gap-2">
              <input
                type="number"
                min={1}
                max={100}
                value={bulkCount}
                onChange={(e) => setBulkCount(Math.max(1, Math.min(100, Number(e.target.value))))}
                className="w-20 rounded-xl border border-border px-3 py-2 text-sm"
                aria-label="Number of tables"
              />
              <Button onClick={addMany} loading={saving}>
                Create tables 1–{bulkCount}
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {tables.map((tbl) => {
              const open = openByTable.get(tbl.number);
              return (
                <div
                  key={tbl.id}
                  className={cn(
                    'rounded-2xl border bg-white p-4 shadow-sm',
                    tbl.is_active ? 'border-border' : 'border-dashed border-border opacity-60'
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-2xl font-bold text-text-primary">Table {tbl.number}</p>
                      <p className="text-sm text-text-secondary">
                        {tbl.label || `${tbl.seats} seats`}
                        {!tbl.is_active && ' · hidden'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQrFor(tbl)}
                      className="rounded-xl bg-gray-50 p-2 text-text-primary hover:bg-primary/10"
                      aria-label={`Show QR for table ${tbl.number}`}
                    >
                      <QrCode className="h-6 w-6" />
                    </button>
                  </div>

                  <div className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-sm">
                    {open ? (
                      <span className="font-medium text-text-primary">
                        {open.count} open order{open.count === 1 ? '' : 's'} · {formatPrice(open.total)}
                      </span>
                    ) : (
                      <span className="text-text-secondary">No open orders</span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Button variant="ghost" size="sm" onClick={() => downloadQr(tbl)}>
                      <Download className="h-4 w-4" /> QR
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(tbl)}>
                      <Pencil className="h-4 w-4" /> Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => toggleActive(tbl)}>
                      {tbl.is_active ? 'Hide' : 'Show'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(tbl)}
                      className="text-error hover:bg-error/5 hover:text-error"
                      aria-label={`Delete table ${tbl.number}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit table ${editing.number}` : 'Add table'} size="sm">
        <form onSubmit={save} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-error/10 px-4 py-3 text-sm text-error">{formError}</div>
          )}
          <Input
            label="Table number"
            required
            maxLength={20}
            value={form.number}
            onChange={(e) => setForm({ ...form, number: e.target.value })}
            hint="Shown to staff on every order. Can be a number or a name like “VIP-1”."
          />
          <Input
            label="Label (optional)"
            maxLength={100}
            value={form.label}
            placeholder="e.g. Terrace, Window"
            onChange={(e) => setForm({ ...form, label: e.target.value })}
          />
          <Input
            label="Seats"
            type="number"
            min={1}
            max={50}
            value={form.seats}
            onChange={(e) => setForm({ ...form, seats: Number(e.target.value) || 1 })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={qrFor !== null} onClose={() => setQrFor(null)} title={qrFor ? `Table ${qrFor.number} QR code` : ''} size="sm">
        {qrFor && (
          <div className="text-center">
            <img
              src={getQrImageUrl(getTableMenuUrl(qrFor.number))}
              alt={`QR code for table ${qrFor.number}`}
              className="mx-auto h-64 w-64 rounded-xl border border-border p-2"
            />
            <p className="mt-3 break-all font-mono text-xs text-text-secondary">
              {getTableMenuUrl(qrFor.number)}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Button onClick={() => downloadQr(qrFor)}>
                <Download className="h-4 w-4" /> Download PNG
              </Button>
              <Button variant="outline" onClick={() => printQrSheet([qrFor])}>
                <Printer className="h-4 w-4" /> Print
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
