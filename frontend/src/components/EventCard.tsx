import type { EventItem } from "../types/event";
import {
  formatEventDateTime,
  formatTicketPrice,
  getEventAvailability,
} from "../utils/format";

const BADGE_CLASSES = {
  available: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  low: "bg-amber-50 text-amber-800 ring-amber-600/20",
  sold_out: "bg-rose-50 text-rose-700 ring-rose-600/20",
} as const;

interface EventCardProps {
  event: EventItem;
}

export function EventCard({ event }: EventCardProps) {
  const availability = getEventAvailability(event);

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 capitalize">
            {event.category}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE_CLASSES[availability.tone]}`}
          >
            {availability.label}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-semibold leading-snug break-words text-slate-900">
          {event.name}
        </h2>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Venue</dt>
            <dd className="text-right break-words text-slate-800">{event.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Date & Time</dt>
            <dd className="text-right text-slate-800">
              {formatEventDateTime(event.start_time)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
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
    </article>
  );
}
