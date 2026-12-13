import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { Booking, Event } from '../api/types';
import { useResource } from '../api/use-resource';
import { BookingPanel } from '../bookings/booking-panel';
import { inr, toPaise } from '../shared/format';
import { useClock } from '../shared/use-clock';
import { Empty, Notice } from '../ui/feedback';
import { Icon } from '../ui/icon';
import { EventCard } from './event-card';

const emptyFilters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPriceMinor: '',
  maxPriceMinor: '',
};
type Filters = typeof emptyFilters;
type Field = keyof Filters;
type FilterError = { fields: Field[]; text: string };
const fields = [
  ['name', 'Event name', 'search'],
  ['venue', 'Venue', 'search'],
  ['from', 'From date', 'date'],
  ['to', 'To date', 'date'],
  ['minPriceMinor', 'Min price (₹)', 'text'],
  ['maxPriceMinor', 'Max price (₹)', 'text'],
] as const;

export function DiscoveryPage() {
  const [input, setInput] = useState(emptyFilters);
  const [query, setQuery] = useState<object>();
  const [validation, setValidation] = useState<FilterError>();
  const [categories, setCategories] = useState<string[]>([]);
  const [selected, setSelected] = useState<Event>();
  const [booked, setBooked] = useState<Booking>();
  const { data, loading, error, reload } = useResource<{ events: Event[] }>(
    query ? '/events/search' : '/events',
    query,
  );
  const now = useClock();

  useEffect(() => {
    if (!query && !loading && !error && data) {
      const byName = new Map(
        data.events.map(({ category }) => [category.toLowerCase(), category]),
      );
      setCategories([...byName.values()].sort((a, b) => a.localeCompare(b)));
    }
  }, [query, data, loading, error]);

  function apply(event: FormEvent) {
    event.preventDefault();
    const minPriceMinor = input.minPriceMinor
      ? toPaise(input.minPriceMinor)
      : undefined;
    const maxPriceMinor = input.maxPriceMinor
      ? toPaise(input.maxPriceMinor)
      : undefined;
    if (input.minPriceMinor && minPriceMinor === undefined) {
      setValidation({
        fields: ['minPriceMinor'],
        text: 'Enter a valid minimum price in rupees.',
      });
      return;
    }
    if (input.maxPriceMinor && maxPriceMinor === undefined) {
      setValidation({
        fields: ['maxPriceMinor'],
        text: 'Enter a valid maximum price in rupees.',
      });
      return;
    }
    if (
      minPriceMinor !== undefined &&
      maxPriceMinor !== undefined &&
      minPriceMinor > maxPriceMinor
    ) {
      setValidation({
        fields: ['minPriceMinor', 'maxPriceMinor'],
        text: 'Minimum price cannot exceed maximum price.',
      });
      return;
    }
    if (input.from && input.to && input.from > input.to) {
      setValidation({
        fields: ['from', 'to'],
        text: 'From date cannot be after To date.',
      });
      return;
    }

    const params = Object.fromEntries(
      Object.entries({
        name: input.name.trim(),
        venue: input.venue.trim(),
        category: input.category,
        from: input.from
          ? new Date(`${input.from}T00:00:00`).toISOString()
          : undefined,
        to: input.to
          ? new Date(`${input.to}T23:59:59.999`).toISOString()
          : undefined,
        minPriceMinor,
        maxPriceMinor,
      }).filter(([, value]) => value !== '' && value !== undefined),
    );
    setValidation(undefined);
    setQuery(Object.keys(params).length ? params : undefined);
  }

  function reset() {
    setInput(emptyFilters);
    setValidation(undefined);
    setQuery(undefined);
  }

  return (
    <div className="wrap page">
      <section className="hero">
        <div className="hero__copy">
          <p className="eyebrow">
            <Icon name="spark" /> The city is calling
          </p>
          <h1>
            Make time for
            <br />
            good events.
          </h1>
          <p>
            From first encores to new ideas, find the things worth going out
            for.
          </p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <span />
          <span />
          <strong>
            OUT
            <br />
            THERE <Icon name="ticket" />
          </strong>
        </div>
      </section>
      <form
        className="surface filters"
        onSubmit={apply}
        aria-label="Event filters"
      >
        <div className="filters__title">
          <Icon name="search" />
          <h2>Find your next event</h2>
        </div>
        <div className="field-grid">
          {fields.map(([key, label, type]) => {
            const invalid = validation?.fields.includes(key);
            return (
              <div className="field" key={key}>
                <label htmlFor={`filter-${key}`}>{label}</label>
                <input
                  id={`filter-${key}`}
                  type={type}
                  inputMode={key.includes('Price') ? 'decimal' : undefined}
                  aria-invalid={Boolean(invalid)}
                  aria-describedby={invalid ? 'filter-error' : undefined}
                  value={input[key]}
                  onChange={(event) =>
                    setInput({ ...input, [key]: event.target.value })
                  }
                />
              </div>
            );
          })}
          <div className="field">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              value={input.category}
              onChange={(event) =>
                setInput({ ...input, category: event.target.value })
              }
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </div>
        </div>
        {validation && (
          <div id="filter-error">
            <Notice kind="error">{validation.text}</Notice>
          </div>
        )}
        <div className="actions">
          <button className="button button--primary" type="submit">
            Apply filters
          </button>
          <button
            className="button button--secondary"
            type="button"
            onClick={reset}
          >
            Reset filters
          </button>
        </div>
      </form>
      {booked && (
        <Notice kind="success">
          Booking confirmed: {booked.tickets}{' '}
          {booked.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
          {inr(booked.totalPriceMinor)}.{' '}
          <Link className="inline-link" to="/bookings">
            View my bookings
          </Link>
        </Notice>
      )}
      {selected && (
        <BookingPanel
          key={selected.id}
          event={
            data?.events.find((event) => event.id === selected.id) ?? selected
          }
          now={now}
          onClose={() => setSelected(undefined)}
          refresh={reload}
          onBooked={(booking) => {
            setBooked(booking);
            setSelected(undefined);
            reload();
          }}
        />
      )}
      <div className="page-heading">
        <div>
          <p className="eyebrow">What’s on</p>
          <h2 className="section-heading">Upcoming events</h2>
        </div>
        {!loading && !error && <p>{data?.events.length ?? 0} events</p>}
      </div>
      {loading && <Notice>Loading events…</Notice>}
      {error && (
        <div className="form-stack">
          <Notice kind="error">{error}</Notice>
          <div>
            <button
              type="button"
              className="button button--secondary"
              onClick={reload}
            >
              Retry
            </button>
          </div>
        </div>
      )}
      {!loading && !error && data?.events.length === 0 && (
        <Empty title="No events found">
          Try clearing your filters or check back for new events.
        </Empty>
      )}
      {data && data.events.length > 0 && (
        <div className="event-grid">
          {data.events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              now={now}
              onBook={setSelected}
            />
          ))}
        </div>
      )}
    </div>
  );
}
