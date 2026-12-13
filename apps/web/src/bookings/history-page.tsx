import { useState } from 'react';
import { Link } from 'react-router';
import { statusOf } from '../api/client';
import type { Booking, BookingWithEvent } from '../api/types';
import { useResource } from '../api/use-resource';
import { useSession } from '../auth/session';
import { displayDate, inr } from '../shared/format';
import { useClock } from '../shared/use-clock';
import { ConfirmAction } from '../ui/confirm-action';
import { Empty, Notice } from '../ui/feedback';
import { Icon } from '../ui/icon';

function canCancel(booking: BookingWithEvent, now: number) {
  return (
    booking.status === 'confirmed' &&
    booking.event !== null &&
    new Date(booking.event.startsAt).getTime() > now
  );
}

export function HistoryPage() {
  const { request } = useSession();
  const { data, loading, error, reload, updateData } = useResource<{
    bookings: BookingWithEvent[];
  }>('/bookings/me');
  const [selected, setSelected] = useState<string>();
  const [success, setSuccess] = useState(false);
  const now = useClock();
  const chosen = data?.bookings.find((booking) => booking.id === selected);

  async function cancel(id: string) {
    const { booking } = await request<{ booking: Booking }>({
      method: 'post',
      url: `/bookings/${id}/cancel`,
    });
    updateData((previous) => ({
      bookings: previous.bookings.map((entry) =>
        entry.id === id ? { ...entry, ...booking } : entry,
      ),
    }));
    setSelected(undefined);
    setSuccess(true);
    reload();
  }

  return (
    <div className="wrap page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Your plans</p>
          <h1>My bookings</h1>
        </div>
        <Link className="button button--secondary" to="/">
          Discover events <Icon name="arrow" />
        </Link>
      </div>
      {success && <Notice kind="success">Booking cancelled.</Notice>}
      {chosen && (
        <ConfirmAction
          key={chosen.id}
          title={`Cancel booking for ${chosen.event?.name ?? 'this event'}`}
          confirmLabel="Confirm cancellation"
          busyLabel="Cancelling…"
          action={() => cancel(chosen.id)}
          disabled={!canCancel(chosen, now)}
          onClose={() => setSelected(undefined)}
          onFailure={(failure) => {
            if (statusOf(failure) === 409) reload();
          }}
        >
          <p>
            This will release {chosen.tickets}{' '}
            {chosen.tickets === 1 ? 'seat' : 'seats'}. Your cancelled booking
            will remain in your history.
          </p>
        </ConfirmAction>
      )}
      {loading && <Notice>Loading bookings…</Notice>}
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
      {!error && !loading && data?.bookings.length === 0 && (
        <Empty title="No bookings yet">
          Book an upcoming event and your tickets will appear here.
        </Empty>
      )}
      {data && data.bookings.length > 0 && (
        <ul className="management-list">
          {data.bookings.map((entry) => (
            <li key={entry.id} className="surface management-row">
              <div className="management-row__main">
                <span
                  className={`pill ${entry.status === 'confirmed' ? 'pill--good' : 'pill--closed'}`}
                >
                  {entry.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                </span>
                <h2>{entry.event?.name ?? 'Event details unavailable'}</h2>
                {entry.event && (
                  <div className="event-meta">
                    <Icon name="pin" />
                    {entry.event.venue} ·{' '}
                    <time dateTime={entry.event.startsAt}>
                      {displayDate(entry.event.startsAt)}
                    </time>
                  </div>
                )}
                <p className="subtle">
                  Booked{' '}
                  <time dateTime={entry.bookedAt}>
                    {displayDate(entry.bookedAt)}
                  </time>
                </p>
              </div>
              <div className="management-row__value">
                <strong>{inr(entry.totalPriceMinor)}</strong>
                <p className="subtle">
                  {entry.tickets} {entry.tickets === 1 ? 'ticket' : 'tickets'}
                </p>
              </div>
              {canCancel(entry, now) && (
                <button
                  type="button"
                  className="button button--secondary"
                  aria-label={`Cancel booking for ${entry.event?.name}`}
                  disabled={Boolean(selected)}
                  onClick={() => {
                    setSelected(entry.id);
                    setSuccess(false);
                  }}
                >
                  Cancel booking
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
