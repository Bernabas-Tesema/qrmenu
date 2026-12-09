import { useMemo } from 'react';
import { Download, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/Button';

const SLUG = import.meta.env.VITE_DEFAULT_RESTAURANT_SLUG || 'daros-hotel';
const DEFAULT_FRONTEND_URL = 'https://qrmenu-1-93hc.onrender.com';

export function getCustomerMenuUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();
  const origin =
    configured?.replace(/\/$/, '') ||
    (typeof window !== 'undefined' && window.location.hostname !== '127.0.0.1'
      ? window.location.origin
      : DEFAULT_FRONTEND_URL);
  return `${origin}/r/${SLUG}/menu`;
}

export function getAdminLoginUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();
  const origin =
    configured?.replace(/\/$/, '') ||
    (typeof window !== 'undefined' && window.location.hostname !== '127.0.0.1'
      ? window.location.origin
      : DEFAULT_FRONTEND_URL);
  return `${origin}/admin/login`;
}

/** Build a downloadable QR image URL (PNG) for the customer menu */
export function getQrImageUrl(menuUrl: string, size = 512): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=12&data=${encodeURIComponent(menuUrl)}`;
}

interface QrCodePanelProps {
  className?: string;
}

export function QrCodePanel({ className = '' }: QrCodePanelProps) {
  const menuUrl = useMemo(() => getCustomerMenuUrl(), []);
  const qrUrl = useMemo(() => getQrImageUrl(menuUrl), [menuUrl]);

  const downloadPng = async () => {
    try {
      const res = await fetch(qrUrl);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = 'daros-menu-qr.png';
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(qrUrl, '_blank');
    }
  };

  return (
    <div className={`rounded-2xl border border-border bg-white p-6 shadow-sm ${className}`}>
      <div className="flex items-center gap-2">
        <QrCode className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold text-text-primary">Menu QR Code</h2>
      </div>
      <p className="mt-2 text-sm text-text-secondary">
        Scanning this QR code opens the digital menu directly so guests can browse and place orders
        immediately.
      </p>

      <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <div className="rounded-2xl border border-border bg-white p-4 shadow-inner">
          <img
            src={qrUrl}
            alt="QR code for Daros menu"
            className="h-56 w-56"
            width={224}
            height={224}
          />
        </div>

        <div className="flex-1 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={downloadPng}>
              <Download className="h-4 w-4" />
              Download PNG
            </Button>
            <a href={menuUrl} target="_blank" rel="noopener noreferrer" className="inline-flex">
              <Button type="button" variant="outline">
                Open Menu
              </Button>
            </a>
          </div>

          <p className="text-xs text-text-secondary">
            To pre-fill a table number automatically when a guest scans, append{' '}
            <code className="rounded bg-gray-100 px-1">?table=5</code> to the table&apos;s printed
            QR link.
          </p>
        </div>
      </div>
    </div>
  );
}
