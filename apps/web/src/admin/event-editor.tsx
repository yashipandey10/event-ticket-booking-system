import { useState, type FormEvent } from 'react';
import type { Event, EventDetails } from '../api/types';
import {
  localDateTime,
  rupeesField,
  toPaise,
  wholeNumber,
} from '../shared/format';
import { Notice, Panel } from '../ui/feedback';
import { useSave } from './use-save';

const fields = [
  ['code', 'Event code', 'text'],
  ['name', 'Event name', 'text'],
  ['venue', 'Venue', 'text'],
  ['category', 'Category', 'text'],
  ['startsAt', 'Starts at (local time)', 'datetime-local'],
  ['price', 'Ticket price (₹)', 'text'],
  ['seats', 'Available seats', 'number'],
] as const;
type Field = (typeof fields)[number][0];
const requiredDetails = ['code', 'name', 'venue', 'category'] as const;

export function EventEditor({
  event,
  onSave,
  onClose,
}: {
  event?: Event;
  onSave: (details: EventDetails, seats?: number) => Promise<void>;
  onClose: () => void;
}) {
  const [input, setInput] = useState({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? '',
    startsAt: event ? localDateTime(event.startsAt) : '',
    price: event ? rupeesField(event.ticketPriceMinor) : '',
    seats: '0',
  });
  const [validation, setValidation] = useState<Partial<Record<Field, string>>>(
    {},
  );
  const { pending, error, run } = useSave();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  function submit(submission: FormEvent) {
    submission.preventDefault();
    const errors: Partial<Record<Field, string>> = {};
    for (const field of requiredDetails) {
      if (!input[field].trim()) errors[field] = 'This field is required.';
    }
    const date = new Date(input.startsAt);
    if (!input.startsAt || Number.isNaN(date.getTime()))
      errors.startsAt = 'Enter a valid local date and time.';
    const ticketPriceMinor = toPaise(input.price);
    if (ticketPriceMinor === undefined)
      errors.price =
        'Enter a non-negative rupee amount with up to two decimal places.';
    const seats = event ? undefined : wholeNumber(input.seats, 0);
    if (!event && seats === undefined)
      errors.seats = 'Enter a non-negative whole number.';
    setValidation(errors);
    if (Object.keys(errors).length || ticketPriceMinor === undefined) return;

    const startsAt =
      event && localDateTime(event.startsAt) === input.startsAt
        ? event.startsAt
        : date.toISOString();
    void run(() =>
      onSave(
        {
          code: input.code.trim(),
          name: input.name.trim(),
          venue: input.venue.trim(),
          category: input.category.trim(),
          startsAt,
          ticketPriceMinor,
        },
        seats,
      ),
    );
  }

  return (
    <Panel title={event ? `Edit ${event.name}` : 'Create event'}>
      <form className="form-stack" noValidate onSubmit={submit}>
        <p className="subtle">
          {event ? 'Use Add seats to change inventory. ' : ''}Times use{' '}
          {timeZone}.
        </p>
        <div className="field-grid">
          {fields
            .filter(([field]) => !event || field !== 'seats')
            .map(([field, label, type]) => (
              <div className="field" key={field}>
                <label htmlFor={`event-${field}`}>{label}</label>
                <input
                  id={`event-${field}`}
                  type={type}
                  step={
                    field === 'startsAt'
                      ? 'any'
                      : field === 'seats'
                        ? '1'
                        : undefined
                  }
                  min={field === 'seats' ? 0 : undefined}
                  inputMode={field === 'price' ? 'decimal' : undefined}
                  maxLength={
                    requiredDetails.some((detail) => detail === field)
                      ? 120
                      : undefined
                  }
                  value={input[field]}
                  disabled={pending}
                  required
                  aria-invalid={Boolean(validation[field])}
                  aria-describedby={
                    validation[field] ? `event-${field}-error` : undefined
                  }
                  onChange={(change) => {
                    setInput({ ...input, [field]: change.target.value });
                    setValidation({ ...validation, [field]: undefined });
                  }}
                />
                {validation[field] && (
                  <p className="field-error" id={`event-${field}-error`}>
                    {validation[field]}
                  </p>
                )}
              </div>
            ))}
        </div>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={pending}
          >
            {pending ? 'Saving…' : 'Save event'}
          </button>
          <button
            type="button"
            className="button button--secondary"
            disabled={pending}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </form>
    </Panel>
  );
}
