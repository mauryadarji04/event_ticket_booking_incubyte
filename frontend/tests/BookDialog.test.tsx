import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookDialog, validateTickets } from '../src/components/BookDialog';
import { api } from '../src/lib/api';
import type { EventItem } from '../src/lib/types';

const event: EventItem = {
  id: 7, code: 'E7', name: 'Derby', venue: 'Stadium', category: 'sports',
  dateTime: '2030-02-01T19:00:00.000Z', price: 20, seatsAvailable: 5,
};

describe('validateTickets', () => {
  it.each([['', 5], ['0', 5], ['-1', 5], ['1.5', 5], ['abc', 5]])('rejects %j', (value, seats) => {
    expect(validateTickets(value, seats)).toMatch(/whole number/);
  });
  it('rejects more tickets than seats left', () => {
    expect(validateTickets('6', 5)).toBe('Only 5 seats left.');
    expect(validateTickets('2', 1)).toBe('Only 1 seat left.');
  });
  it('accepts a valid count, including exactly the seats left', () => {
    expect(validateTickets('1', 5)).toBeNull();
    expect(validateTickets('5', 5)).toBeNull();
  });
});

describe('<BookDialog />', () => {
  beforeAll(() => {
    // jsdom does not implement the <dialog> modal API.
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows the running total as the ticket count changes', async () => {
    render(<BookDialog event={event} onClose={() => {}} onBooked={() => {}} />);
    expect(screen.getByText('$20.00', { selector: 'span' })).toBeInTheDocument();
    const input = screen.getByLabelText(/Number of tickets/);
    await userEvent.clear(input);
    await userEvent.type(input, '3');
    expect(screen.getByText('$60.00')).toBeInTheDocument();
  });

  it('blocks confirmation for too many tickets and never calls the API', async () => {
    const book = vi.spyOn(api, 'book');
    render(<BookDialog event={event} onClose={() => {}} onBooked={() => {}} />);
    const input = screen.getByLabelText(/Number of tickets/);
    await userEvent.clear(input);
    await userEvent.type(input, '9');
    expect(screen.getByRole('alert')).toHaveTextContent('Only 5 seats left.');
    expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeDisabled();
    expect(book).not.toHaveBeenCalled();
  });

  it('submits the chosen count and reports success', async () => {
    const book = vi.spyOn(api, 'book').mockResolvedValue({ id: 1 });
    const onBooked = vi.fn();
    render(<BookDialog event={event} onClose={() => {}} onBooked={onBooked} />);
    const input = screen.getByLabelText(/Number of tickets/);
    await userEvent.clear(input);
    await userEvent.type(input, '2');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
    await waitFor(() => expect(onBooked).toHaveBeenCalled());
    expect(book).toHaveBeenCalledWith(7, 2);
  });

  it('shows the server error when booking fails', async () => {
    vi.spyOn(api, 'book').mockRejectedValue(new Error('This event has already started'));
    render(<BookDialog event={event} onClose={() => {}} onBooked={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This event has already started');
  });
});
