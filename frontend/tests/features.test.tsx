import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QRCode from 'qrcode';
import { TicketQrDialog } from '../src/components/TicketQrDialog';
import { WaitlistDialog } from '../src/components/WaitlistDialog';
import { api } from '../src/lib/api';
import type { BookingItem, EventItem } from '../src/lib/types';
import { AdminDashboardPage } from '../src/pages/AdminDashboardPage';
import { ToastProvider, useToast } from '../src/lib/toast';

const soldOutEvent: EventItem = {
  id: 9,
  code: 'SOLDOUT-1',
  name: 'Midnight Improv',
  venue: 'Basement Stage',
  category: 'theatre',
  dateTime: '2030-05-01T20:00:00.000Z',
  price: 25,
  seatsAvailable: 0,
};

const confirmedBooking: BookingItem = {
  id: 42,
  userId: 1,
  eventId: 9,
  tickets: 2,
  totalPrice: 50,
  bookedAt: '2030-01-05T10:00:00.000Z',
  status: 'confirmed',
  cancellable: true,
  event: {
    id: 9,
    code: 'SOLDOUT-1',
    name: 'Midnight Improv',
    venue: 'Basement Stage',
    category: 'theatre',
    dateTime: '2030-05-01T20:00:00.000Z',
  },
};

describe('WaitlistDialog, TicketQrDialog, and AdminDashboardPage', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  });
  afterEach(() => vi.restoreAllMocks());

  it('submits a waitlist request and reports waitlist position', async () => {
    const join = vi.spyOn(api, 'joinWaitlist').mockResolvedValue({ ...confirmedBooking, status: 'waitlisted', waitlistPosition: 3 });
    const onJoined = vi.fn();
    render(<WaitlistDialog event={soldOutEvent} onClose={() => {}} onJoined={onJoined} />);

    const input = screen.getByLabelText(/Tickets needed/);
    await userEvent.clear(input);
    await userEvent.type(input, '2');
    await userEvent.click(screen.getByRole('button', { name: 'Join waitlist' }));

    await waitFor(() => expect(onJoined).toHaveBeenCalledWith(3));
    expect(join).toHaveBeenCalledWith(9, 2);
  });

  it('renders a QR code for a confirmed booking', async () => {
    vi.spyOn(QRCode, 'toDataURL').mockImplementation((() => Promise.resolve('data:image/png;base64,FAKEQR')) as typeof QRCode.toDataURL);
    render(<TicketQrDialog booking={confirmedBooking} holderName="Asha" onClose={() => {}} />);

    const img = await screen.findByAltText('QR code for booking 42');
    expect(img).toHaveAttribute('src', 'data:image/png;base64,FAKEQR');
    expect(screen.getByRole('button', { name: 'Download ticket' })).toBeEnabled();
  });

  it('renders summary metrics and per-event stats in AdminDashboardPage', async () => {
    vi.spyOn(api, 'dashboard').mockResolvedValue([
      {
        eventId: 1,
        eventName: 'Rock Night',
        venue: 'City Arena',
        dateTime: '2030-02-01T19:00:00.000Z',
        totalTicketsSold: 30,
        totalRevenue: 1500,
        seatsAvailable: 70,
        totalSeats: 100,
        occupancyPct: 30,
      },
    ]);

    render(<AdminDashboardPage />);
    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
    expect(screen.getAllByText('$1,500.00').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('30%').length).toBeGreaterThanOrEqual(1);
  });

  it('renders toast messages with theme-adaptive text and background classes', async () => {
    function Trigger() {
      const toast = useToast();
      return <button type="button" onClick={() => toast('success', 'Event updated')}>Notify</button>;
    }
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));
    const msg = await screen.findByText('Event updated');
    expect(msg.className).toContain('bg-ink');
    expect(msg.className).toContain('text-paper');
    expect(msg.className).not.toContain('text-white');
  });
});
