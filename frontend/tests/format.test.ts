import { availability, filtersToQuery, formatPrice, fromLocalInput, hasActiveFilters, hasStarted, toLocalInput } from '../src/lib/format';
import { EMPTY_FILTERS } from '../src/lib/types';

const NOW = new Date('2030-01-01T12:00:00Z').getTime();

describe('availability', () => {
  it('is "started" once the event time has been reached', () => {
    expect(availability({ dateTime: '2030-01-01T12:00:00Z', seatsAvailable: 50 }, NOW)).toBe('started');
    expect(availability({ dateTime: '2029-12-31T12:00:00Z', seatsAvailable: 50 }, NOW)).toBe('started');
  });
  it('is "sold-out" with no seats left', () => {
    expect(availability({ dateTime: '2030-02-01T12:00:00Z', seatsAvailable: 0 }, NOW)).toBe('sold-out');
  });
  it('is "low" at 10 seats or fewer and "available" above that', () => {
    expect(availability({ dateTime: '2030-02-01T12:00:00Z', seatsAvailable: 10 }, NOW)).toBe('low');
    expect(availability({ dateTime: '2030-02-01T12:00:00Z', seatsAvailable: 11 }, NOW)).toBe('available');
  });
  it('treats a started, sold-out event as started', () => {
    expect(availability({ dateTime: '2029-01-01T00:00:00Z', seatsAvailable: 0 }, NOW)).toBe('started');
  });
});

describe('hasStarted', () => {
  it('compares against the supplied clock', () => {
    expect(hasStarted('2030-01-01T12:00:01Z', NOW)).toBe(false);
    expect(hasStarted('2030-01-01T12:00:00Z', NOW)).toBe(true);
  });
});

describe('formatPrice', () => {
  it('formats USD with two decimals', () => expect(formatPrice(1234.5)).toBe('$1,234.50'));
});

describe('datetime-local conversion', () => {
  it('round-trips an ISO string', () => {
    const iso = '2030-02-01T19:00:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
  });
});

describe('filters', () => {
  it('detects whether any filter is set', () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, venue: 'arena' })).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, name: '   ' })).toBe(false);
  });

  it('builds a query string with only the filters that are set', () => {
    const q = filtersToQuery({ ...EMPTY_FILTERS, name: ' rock ', category: 'concert', minPrice: '10' });
    expect(Object.fromEntries(q)).toEqual({ name: 'rock', category: 'concert', minPrice: '10' });
  });

  it('turns date-only filters into an inclusive start-of-day and end-of-day range', () => {
    const q = filtersToQuery({ ...EMPTY_FILTERS, from: '2030-03-01', to: '2030-03-02' });
    expect(new Date(q.get('from')!).getTime()).toBe(new Date('2030-03-01T00:00:00').getTime());
    expect(new Date(q.get('to')!).getTime()).toBe(new Date('2030-03-02T23:59:59.999').getTime());
  });

  it('includes pagination and sorting options when supplied', () => {
    const q = filtersToQuery(EMPTY_FILTERS, { page: 2, limit: 6, sortBy: 'price', sortDir: 'desc' });
    expect(Object.fromEntries(q)).toEqual({ page: '2', limit: '6', sortBy: 'price', sortDir: 'desc' });
  });
});
