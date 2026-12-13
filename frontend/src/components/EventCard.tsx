import type { EventItem } from "../types/event";
import {
  formatEventDateTime,
  formatTicketPrice,
  getEventAvailability,
  hasEventStarted,
  isEventBookable,
} from "../utils/format";
import { StatusBadge } from "./StatusBadge";

const BADGE_TONE_MAP = {
  available: "success",
  low: "warning",
  sold_out: "danger",
  started: "neutral",
} as const;

interface EventCardProps {
  event: EventItem;
  onBookClick?: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const availability = getEventAvailability(event);
  const started = hasEventStarted(event.start_time);
  const bookable = isEventBookable(event);

  return (
    <article className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex max-w-full items-center truncate rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 capitalize">
            {event.category}
          </span>
          <StatusBadge
            tone={BADGE_TONE_MAP[availability.tone]}
            label={availability.label}
          />
        </div>

        <h2 className="mt-3 text-lg font-semibold leading-snug break-words text-slate-900">
          {event.name}
        </h2>
        <p className="mt-0.5 text-xs font-medium tracking-wide text-slate-500">
          {event.event_code}
        </p>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Venue</dt>
            <dd className="min-w-0 text-right break-words text-slate-800">
              {event.venue}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Date & Time</dt>
            <dd className="text-right text-slate-800">
              {formatEventDateTime(event.start_time)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Ticket Price</p>
            <p className="text-lg font-bold text-slate-900">
              {formatTicketPrice(event.ticket_price)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-slate-500">Available Seats</p>
            <p className="text-sm font-semibold text-slate-900">
              {event.seats_available} / {event.total_seats}
            </p>
          </div>
        </div>

        <div className="mt-4">
          {bookable ? (
            <button
              type="button"
              onClick={() => onBookClick?.(event)}
              className="min-h-[44px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 focus:outline-none"
            >
              Book Tickets
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="min-h-[44px] w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-500"
            >
              {started ? "Booking Closed (Started)" : "Booking Closed (Sold Out)"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
