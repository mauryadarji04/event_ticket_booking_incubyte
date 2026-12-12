import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { formatDateTime, formatPrice } from '../lib/format';
import type { BookingItem } from '../lib/types';
import { Button, ErrorNote, Modal } from './ui';

export function TicketQrDialog({
  booking,
  holderName,
  onClose,
}: {
  booking: BookingItem;
  holderName: string;
  onClose: () => void;
}) {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const payload = JSON.stringify({
      bookingId: booking.id,
      eventCode: booking.event.code,
      eventName: booking.event.name,
      tickets: booking.tickets,
      holder: holderName,
      status: booking.status,
    });
    QRCode.toDataURL(payload, { width: 220, margin: 2, color: { dark: '#171a2e', light: '#ffffff' } })
      .then((url) => { if (!cancelled) setQrUrl(url); })
      .catch(() => { if (!cancelled) setError('Could not generate QR code.'); });
    return () => { cancelled = true; };
  }, [booking, holderName]);

  function downloadTicket() {
    if (!qrUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 680;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Ticket background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#dcdeeb';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

    // Brand header stripe
    ctx.fillStyle = '#3a2ec9';
    ctx.fillRect(0, 0, canvas.width, 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('BOXOFFICE PASS', 24, 35);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`#${booking.id} · ${booking.event.code}`, canvas.width - 170, 34);

    // Event details
    ctx.fillStyle = '#171a2e';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(booking.event.name.slice(0, 32), 24, 100);

    ctx.fillStyle = '#5d6280';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(booking.event.venue, 24, 134);
    ctx.fillText(formatDateTime(booking.event.dateTime), 24, 162);

    ctx.fillStyle = '#171a2e';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`Holder: ${holderName}`, 24, 210);
    ctx.fillText(`${booking.tickets} ticket${booking.tickets === 1 ? '' : 's'} · ${formatPrice(booking.totalPrice)}`, 24, 242);

    ctx.fillStyle = '#0f7b55';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('CONFIRMED · PRESENT QR AT VENUE ENTRY', 24, 286);

    // Tear line
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = '#dcdeeb';
    ctx.beginPath();
    ctx.moveTo(430, 68);
    ctx.lineTo(430, 300);
    ctx.stroke();

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 455, 82, 196, 196);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `ticket-${booking.event.code}-${booking.id}.png`;
      a.click();
    };
    img.src = qrUrl;
  }

  return (
    <Modal title="E-Ticket Pass" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Booking #{booking.id} · {booking.event.code}</p>
          <h3 className="mt-1 text-xl font-bold">{booking.event.name}</h3>
          <p className="mt-1 text-sm text-muted">{booking.event.venue}</p>
          <p className="text-sm text-muted">{formatDateTime(booking.event.dateTime)}</p>
          <p className="mt-2 text-sm font-medium">
            {holderName} · {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'} · {formatPrice(booking.totalPrice)}
          </p>
        </div>

        <ErrorNote>{error}</ErrorNote>

        {qrUrl && (
          <div className="flex flex-col items-center rounded-xl bg-white p-4 ring-1 ring-line">
            <img src={qrUrl} alt={`QR code for booking ${booking.id}`} className="h-48 w-48" />
            <span className="mt-1 text-xs text-slate-600">Scan at venue entrance</span>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Close</Button>
          <Button type="button" onClick={downloadTicket} disabled={!qrUrl}>Download ticket</Button>
        </div>
      </div>
    </Modal>
  );
}
