import { useCallback, useEffect, useState } from 'react';
import { Mail, Trash2, Inbox } from 'lucide-react';
import { AdminHeader } from '@/components/admin/Sidebar';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import {
  SOBANA_RESTAURANT_ID,
  deleteContactMessage,
  getContactMessages,
  markContactMessageRead,
} from '@/services/api';
import { formatRelativeTime } from '@/utils';
import type { ContactMessage } from '@/types';

export function MessagesAdminPage() {
  const { profile } = useAuth();
  const restaurantId = profile?.restaurant_id || SOBANA_RESTAURANT_ID;
  const [rows, setRows] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await getContactMessages(restaurantId));
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    load();
  }, [load]);

  const onOpen = async (msg: ContactMessage) => {
    if (msg.status !== 'new') return;
    const updated = await markContactMessageRead(msg.id);
    if (updated) setRows((prev) => prev.map((m) => (m.id === msg.id ? updated : m)));
  };

  const onDelete = async (id: string) => {
    if (!confirm('Delete this message?')) return;
    await deleteContactMessage(id);
    setRows((prev) => prev.filter((m) => m.id !== id));
  };

  const newCount = rows.filter((m) => m.status === 'new').length;

  return (
    <div>
      <AdminHeader
        title="Messages"
        action={
          newCount > 0 ? (
            <span className="rounded-full bg-primary/15 px-3 py-1 text-sm font-medium text-primary">
              {newCount} new
            </span>
          ) : undefined
        }
      />

      <div className="p-6 lg:p-8">
        <p className="mb-6 text-sm text-text-secondary">
          Messages guests send from the Contact page form.
        </p>

        {loading ? (
          <PageLoader />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-8 w-8" />}
            title="No messages yet"
            description="When guests use the contact form, their messages will appear here."
          />
        ) : (
          <div className="space-y-4">
            {rows.map((msg) => (
              <Card key={msg.id} onClick={() => onOpen(msg)} hover>
                <CardBody className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-text-primary">{msg.name}</h3>
                        <Badge variant={msg.status === 'new' ? 'primary' : 'default'}>
                          {msg.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm font-medium text-text-primary">{msg.subject}</p>
                      <p className="mt-1 text-xs text-text-secondary">
                        {formatRelativeTime(msg.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(msg.id);
                      }}
                      className="rounded-lg p-2 text-error hover:bg-error/10"
                      aria-label="Delete message"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-4 text-sm text-text-secondary">
                    <a
                      href={`mailto:${msg.email}`}
                      className="inline-flex items-center gap-1.5 hover:text-primary"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Mail className="h-4 w-4" />
                      {msg.email}
                    </a>
                    {msg.phone && (
                      <a
                        href={`tel:${msg.phone}`}
                        className="hover:text-primary"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {msg.phone}
                      </a>
                    )}
                  </div>

                  <p className="rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-text-secondary">
                    {msg.message}
                  </p>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
