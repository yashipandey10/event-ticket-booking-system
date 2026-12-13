import { useState } from 'react';
import type { Event, EventDetails } from '../api/types';
import { useResource } from '../api/use-resource';
import { useSession } from '../auth/session';
import { displayDate, inr } from '../shared/format';
import { ConfirmAction } from '../ui/confirm-action';
import { Empty, Notice } from '../ui/feedback';
import { Icon } from '../ui/icon';
import { EventEditor } from './event-editor';
import { SeatEditor } from './seat-editor';

type Action =
  { type: 'create' } | { type: 'edit' | 'seats' | 'delete'; event: Event };

export function AdminPage() {
  const { request } = useSession();
  const { data, loading, error, reload, updateData } = useResource<{
    events: Event[];
  }>('/events');
  const [selected, setSelected] = useState<Action>();
  const [success, setSuccess] = useState('');

  function open(action: Action) {
    setSuccess('');
    setSelected(action);
  }

  function complete(message: string) {
    setSelected(undefined);
    setSuccess(message);
    reload();
  }

  async function saveEvent(details: EventDetails, availableSeats?: number) {
    if (selected?.type === 'create') {
      await request({
        method: 'post',
        url: '/events',
        data: { ...details, availableSeats },
      });
      complete('Event created.');
    } else if (selected?.type === 'edit') {
      await request({
        method: 'put',
        url: `/events/${selected.event.id}`,
        data: details,
      });
      complete('Event updated.');
    }
  }

  async function deleteEvent(id: string) {
    await request({ method: 'delete', url: `/events/${id}` });
    updateData(({ events }) => ({
      events: events.filter((event) => event.id !== id),
    }));
    complete('Event deleted.');
  }

  async function addSeats(id: string, seats: number) {
    const { event } = await request<{ event: Event }>({
      method: 'post',
      url: `/events/${id}/add-seats`,
      data: { seats },
    });
    updateData(({ events }) => ({
      events: events.map((entry) => (entry.id === id ? event : entry)),
    }));
    complete('Seats added.');
  }

  return (
    <div className="wrap page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Eventora operations</p>
          <h1>Manage events</h1>
          <p>Manage your upcoming programme and ticket inventory.</p>
        </div>
        <button
          type="button"
          className="button button--primary"
          disabled={Boolean(selected)}
          onClick={() => open({ type: 'create' })}
        >
          <Icon name="plus" /> Create event
        </button>
      </div>
      {success && <Notice kind="success">{success}</Notice>}
      {(selected?.type === 'create' || selected?.type === 'edit') && (
        <EventEditor
          key={selected.type === 'edit' ? selected.event.id : 'create'}
          event={selected.type === 'edit' ? selected.event : undefined}
          onSave={saveEvent}
          onClose={() => setSelected(undefined)}
        />
      )}
      {selected?.type === 'seats' && (
        <SeatEditor
          key={selected.event.id}
          event={selected.event}
          onSave={(seats) => addSeats(selected.event.id, seats)}
          onClose={() => setSelected(undefined)}
        />
      )}
      {selected?.type === 'delete' && (
        <ConfirmAction
          key={selected.event.id}
          title={`Delete ${selected.event.name}`}
          confirmLabel="Confirm delete"
          busyLabel="Deleting…"
          action={() => deleteEvent(selected.event.id)}
          onClose={() => setSelected(undefined)}
        >
          <p>
            This permanently removes the event. Events with booking history
            cannot be deleted.
          </p>
        </ConfirmAction>
      )}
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
        <Empty title="No upcoming events">
          Create an event to start building your programme.
        </Empty>
      )}
      {data && data.events.length > 0 && (
        <ul className="management-list" aria-label="Upcoming event inventory">
          {data.events.map((event) => (
            <li key={event.id} className="surface management-row">
              <div className="management-row__main">
                <p className="eyebrow">
                  {event.code} · {event.category}
                </p>
                <h2>{event.name}</h2>
                <p className="event-meta">
                  <Icon name="pin" />
                  <span>{event.venue}</span>
                </p>
                <p className="event-meta">
                  <Icon name="clock" />
                  <time dateTime={event.startsAt}>
                    {displayDate(event.startsAt)}
                  </time>
                </p>
              </div>
              <div className="management-row__value">
                <strong>{inr(event.ticketPriceMinor)}</strong>
                <p className="subtle">{event.availableSeats} seats available</p>
              </div>
              <div className="actions admin-actions">
                <button
                  type="button"
                  className="button button--secondary"
                  aria-label={`Edit ${event.name}`}
                  disabled={Boolean(selected)}
                  onClick={() => open({ type: 'edit', event })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  aria-label={`Add seats to ${event.name}`}
                  disabled={Boolean(selected)}
                  onClick={() => open({ type: 'seats', event })}
                >
                  Add seats
                </button>
                <button
                  type="button"
                  className="button button--secondary admin-delete"
                  aria-label={`Delete ${event.name}`}
                  disabled={Boolean(selected)}
                  onClick={() => open({ type: 'delete', event })}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
