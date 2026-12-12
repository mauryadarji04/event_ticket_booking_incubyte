import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TicketCard } from '../src/components/TicketCard';
import type { EventItem } from '../src/lib/types';

const NOW = new Date('2030-01-01T12:00:00Z').getTime();
const base: EventItem = {
  id: 1, code: 'EVT-1', name: 'Rock Night', venue: 'City Arena', category: 'concert',
  dateTime: '2030-02-01T19:00:00.000Z', price: 50, seatsAvailable: 100,
};
const noop = () => {};

function renderCard(event: Partial<EventItem> = {}, isAdmin = false, handlers = {}) {
  return render(
    <TicketCard event={{ ...base, ...event }} isAdmin={isAdmin} now={NOW} onBook={noop} onEdit={noop} onAddSeats={noop} onDelete={noop} {...handlers} />,
  );
}

describe('<TicketCard />', () => {
  it('shows details and an enabled Book button for a bookable event', () => {
    renderCard();
    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByText('City Arena')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book tickets' })).toBeEnabled();
  });

  it('disables the Book button when the event is sold out', () => {
    renderCard({ seatsAvailable: 0 });
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('shows Join waitlist when sold out and onWaitlist is provided', async () => {
    const onWaitlist = vi.fn();
    renderCard({ seatsAvailable: 0 }, false, { onWaitlist });
    const btn = screen.getByRole('button', { name: 'Join waitlist' });
    expect(btn).toBeEnabled();
    await userEvent.click(btn);
    expect(onWaitlist).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });

  it('disables the Book button when the event has already started', () => {
    renderCard({ dateTime: '2029-12-31T12:00:00.000Z' });
    expect(screen.getByRole('button', { name: 'Event started' })).toBeDisabled();
  });

  it('flags low availability but still allows booking', () => {
    renderCard({ seatsAvailable: 3 });
    expect(screen.getByText('Almost gone')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book tickets' })).toBeEnabled();
  });

  it('calls onBook with the event when clicked', async () => {
    const onBook = vi.fn();
    renderCard({}, false, { onBook });
    await userEvent.click(screen.getByRole('button', { name: 'Book tickets' }));
    expect(onBook).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });

  it('hides admin controls from normal users and shows them to admins', () => {
    const { unmount } = renderCard({}, false);
    expect(screen.queryByRole('button', { name: /Edit Rock Night/ })).toBeNull();
    unmount();
    renderCard({}, true);
    expect(screen.getByRole('button', { name: 'Edit Rock Night' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add seats to Rock Night' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Rock Night' })).toBeInTheDocument();
  });
});
