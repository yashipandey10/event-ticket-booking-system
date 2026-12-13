import type { Event } from '../api/types';
import { displayDate, inr } from '../shared/format';
import { Icon } from '../ui/icon';

const categoryArts = [
  { theme: 'violet', icon: 'music' },
  { theme: 'peach', icon: 'spark' },
  { theme: 'mint', icon: 'layers' },
] as const;

export function EventCard({
  event,
  now,
  onBook,
}: {
  event: Event;
  now: number;
  onBook: (event: Event) => void;
}) {
  const category = event.category.toLowerCase();
  const art =
    categoryArts[
      category === 'music'
        ? 0
        : category === 'arts'
          ? 1
          : [...category].reduce(
              (sum, letter) => sum + letter.codePointAt(0)!,
              0,
            ) % categoryArts.length
    ];
  const started = new Date(event.startsAt).getTime() <= now;
  const soldOut = event.availableSeats === 0;
  return (
    <article className="event-card surface">
      <div className={`event-art event-art--${art.theme}`}>
        <span className="event-category">{event.category}</span>
        <Icon name={art.icon} />
      </div>
      <div className="event-card__body">
        <h3>{event.name}</h3>
        <div className="event-meta">
          <Icon name="pin" />
          <span>{event.venue}</span>
        </div>
        <div className="event-meta">
          <Icon name="clock" />
          <time dateTime={event.startsAt}>{displayDate(event.startsAt)}</time>
        </div>
        <div className="event-card__footer">
          <div>
            <strong>
              {event.ticketPriceMinor ? inr(event.ticketPriceMinor) : 'Free'}
            </strong>
            <p className="subtle">
              {started
                ? 'Event started'
                : soldOut
                  ? 'Sold out'
                  : `${event.availableSeats} seats left`}
            </p>
          </div>
          <button
            type="button"
            className="button button--primary"
            disabled={started || soldOut}
            aria-label={`Book ${event.name}`}
            onClick={() => onBook(event)}
          >
            Book <Icon name="arrow" />
          </button>
        </div>
      </div>
    </article>
  );
}
