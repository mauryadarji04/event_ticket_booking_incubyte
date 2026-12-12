import { useState } from 'react';
import { hasActiveFilters } from '../lib/format';
import { CATEGORIES, EMPTY_FILTERS, type SearchFilters } from '../lib/types';
import { Button, Field, Input } from './ui';

/** Name search and category chips are always visible; venue, dates and price sit behind "More filters". */
export function FilterBar({ filters, onChange }: { filters: SearchFilters; onChange: (f: SearchFilters) => void }) {
  const [open, setOpen] = useState(false);
  const set = (k: keyof SearchFilters, v: string) => onChange({ ...filters, [k]: v });

  return (
    <section aria-label="Search and filter events" className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="min-w-0 flex-1 basis-64">
          <Input type="search" aria-label="Search by event name" placeholder="Search events by name" value={filters.name} onChange={(e) => set('name', e.target.value)} />
        </div>
        <Button variant="secondary" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Hide filters' : 'More filters'}
        </Button>
        {hasActiveFilters(filters) && <Button variant="ghost" onClick={() => onChange(EMPTY_FILTERS)}>Clear all</Button>}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
        {['', ...CATEGORIES].map((c) => (
          <button
            key={c || 'all'}
            type="button"
            aria-pressed={filters.category === c}
            onClick={() => set('category', c)}
            className={`min-h-9 rounded-full px-4 text-sm font-semibold capitalize transition-colors ${
              filters.category === c ? 'bg-brand text-white' : 'bg-card text-ink ring-1 ring-inset ring-line hover:bg-brand-soft'
            }`}
          >
            {c || 'All'}
          </button>
        ))}
      </div>

      {open && (
        <div className="grid gap-3 rounded-2xl bg-card p-4 ring-1 ring-line sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Venue"><Input value={filters.venue} onChange={(e) => set('venue', e.target.value)} placeholder="e.g. Arena" /></Field>
          <Field label="From date"><Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set('from', e.target.value)} /></Field>
          <Field label="To date"><Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set('to', e.target.value)} /></Field>
          <Field label="Lowest price (USD)"><Input type="number" min={0} value={filters.minPrice} onChange={(e) => set('minPrice', e.target.value)} /></Field>
          <Field label="Highest price (USD)"><Input type="number" min={0} value={filters.maxPrice} onChange={(e) => set('maxPrice', e.target.value)} /></Field>
        </div>
      )}
    </section>
  );
}
