import { useRef, useState, type FormEvent } from 'react';
import { apiError, statusOf } from '../api/client';
import type { Booking, Event } from '../api/types';
import { useSession } from '../auth/session';
import { displayDate, inr, wholeNumber } from '../shared/format';
import { Notice, Panel } from '../ui/feedback';

export function BookingPanel({
  event,
  now,
  onClose,
  onBooked,
  refresh,
}: {
  event: Event;
  now: number;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
  refresh: () => void;
}) {
  const { request } = useSession();
  const [input, setInput] = useState('1');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [validation, setValidation] = useState('');
  const inFlight = useRef(false);
  const quantity = wholeNumber(input);
  const total =
    quantity === undefined
      ? null
      : BigInt(quantity) * BigInt(event.ticketPriceMinor);
  const started = new Date(event.startsAt).getTime() <= now;
  const closed = event.availableSeats === 0 || started;

  async function submit(submission: FormEvent) {
    submission.preventDefault();
    if (inFlight.current || closed) return;
    setError('');
    if (quantity === undefined || quantity > event.availableSeats) {
      setValidation(`Enter a whole number from 1 to ${event.availableSeats}.`);
      return;
    }
    if (total !== null && total > BigInt(Number.MAX_SAFE_INTEGER)) {
      setValidation('The total is too large. Choose fewer tickets.');
      return;
    }
    setValidation('');
    setPending(true);
    inFlight.current = true;

    try {
      const { booking } = await request<{ booking: Booking }>({
        method: 'post',
        url: `/events/${event.id}/book`,
        data: { tickets: quantity },
      });
      onBooked(booking);
    } catch (failure) {
      setError(apiError(failure));
      if (statusOf(failure) === 409) refresh();
    } finally {
      setPending(false);
      inFlight.current = false;
    }
  }

  return (
    <Panel title={`Book ${event.name}`}>
      <p className="subtle">
        {event.venue} ·{' '}
        <time dateTime={event.startsAt}>{displayDate(event.startsAt)}</time>
      </p>
      <p>
        {started
          ? 'This event has already started.'
          : `${event.availableSeats} seats available`}
      </p>
      <form
        className="form-stack"
        noValidate
        onSubmit={(submission) => void submit(submission)}
      >
        <div className="booking-totals">
          <div className="field">
            <label htmlFor="tickets">Ticket quantity</label>
            <input
              id="tickets"
              type="number"
              min={1}
              max={event.availableSeats}
              step={1}
              value={input}
              disabled={pending || closed}
              aria-invalid={Boolean(validation)}
              aria-describedby={validation ? 'ticket-error' : undefined}
              onChange={(change) => {
                setInput(change.target.value);
                setValidation('');
              }}
            />
            {validation && (
              <p id="ticket-error" className="field-error">
                {validation}
              </p>
            )}
          </div>
          <div className="booking-total">
            <span className="subtle">Total price</span>
            <output aria-label="Total price">
              {total === null ? '—' : inr(total)}
            </output>
          </div>
        </div>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="actions">
          <button
            className="button button--primary"
            type="submit"
            disabled={pending || closed}
          >
            {pending
              ? 'Booking…'
              : closed
                ? started
                  ? 'Event started'
                  : 'Sold out'
                : 'Confirm booking'}
          </button>
          <button
            className="button button--secondary"
            type="button"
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
