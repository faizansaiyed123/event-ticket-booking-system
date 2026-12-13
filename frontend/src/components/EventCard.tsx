import type { EventItem } from "../types/event";
import {
  formatEventDateTime,
  formatTicketPrice,
  getEventAvailability,
  getEventCalendarStamp,
  hasEventStarted,
  isEventBookable,
} from "../utils/format";
import { StatusBadge } from "./StatusBadge";
import { PRIMARY_BUTTON_CLASS } from "./ui/uiClasses";

const BADGE_TONE_MAP = {
  available: "success",
  low: "warning",
  sold_out: "danger",
  started: "neutral",
} as const;

const METER_BAR_MAP = {
  available: "bg-emerald-600",
  low: "bg-amber-600",
  sold_out: "bg-rose-600",
  started: "bg-zinc-400",
} as const;

interface EventCardProps {
  event: EventItem;
  onBookClick?: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const availability = getEventAvailability(event);
  const started = hasEventStarted(event.start_time);
  const bookable = isEventBookable(event);
  const calendarStamp = getEventCalendarStamp(event.start_time);

  const seatRatio =
    event.total_seats > 0
      ? Math.max(0, Math.min(100, Math.round((event.seats_available / event.total_seats) * 100)))
      : 0;

  return (
    <article
      className={`group flex h-full min-w-0 flex-col justify-between rounded-2xl border bg-white p-5 transition ${
        bookable
          ? "border-[#E6E1D8] shadow-[0_1px_2px_rgba(24,24,27,0.04)] hover:border-[#CFC6B8] hover:shadow-md"
          : "border-[#E6E1D8] bg-[#FCFBF8]"
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {calendarStamp ? (
              <div
                aria-hidden="true"
                className="flex h-12 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] text-center"
              >
                <span className="text-[10px] font-bold tracking-wider text-[#D94E28]">
                  {calendarStamp.month}
                </span>
                <span className="tabular-nums text-base leading-tight font-bold text-zinc-900">
                  {calendarStamp.day}
                </span>
              </div>
            ) : null}

            <div className="min-w-0">
              <span className="inline-flex max-w-full items-center truncate rounded-md bg-[#F4F1EA] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-zinc-700 capitalize">
                {event.category}
              </span>
              <p className="mt-1 truncate font-mono text-[11px] font-medium text-zinc-500">
                {event.event_code}
              </p>
            </div>
          </div>

          <StatusBadge
            tone={BADGE_TONE_MAP[availability.tone]}
            label={availability.label}
          />
        </div>

        <h2 className="mt-4 text-lg leading-snug font-bold tracking-[-0.015em] break-words text-zinc-900">
          {event.name}
        </h2>

        <dl className="mt-4 space-y-2.5 text-sm text-zinc-600">
          <div className="flex items-start justify-between gap-3">
            <dt className="flex shrink-0 items-center gap-1.5 font-medium text-zinc-500">
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="currentColor"
                className="h-3.5 w-3.5 text-zinc-400"
              >
                <path
                  fillRule="evenodd"
                  d="m7.539 14.841.003.003.002.002a.755.755 0 0 0 .912 0l.002-.002.003-.003.012-.009a5.57 5.57 0 0 0 .19-.153 15.588 15.588 0 0 0 2.046-2.082c1.101-1.362 2.291-3.342 2.291-5.597A5 5 0 0 0 3 7c0 2.255 1.19 4.235 2.292 5.597a15.591 15.591 0 0 0 2.046 2.082 8.916 8.916 0 0 0 .189.153l.012.01ZM8 8.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Venue</span>
            </dt>
            <dd className="min-w-0 text-right font-medium break-words text-zinc-800">
              {event.venue}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="flex shrink-0 items-center gap-1.5 font-medium text-zinc-500">
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="currentColor"
                className="h-3.5 w-3.5 text-zinc-400"
              >
                <path
                  fillRule="evenodd"
                  d="M4 1.75a.75.75 0 0 1 1.5 0V3h5V1.75a.75.75 0 0 1 1.5 0V3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2V1.75ZM4.5 7a.5.5 0 0 0-.5.5v4a.5.5 0 0 0 .5.5h7a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5h-7Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Date & Time</span>
            </dt>
            <dd className="tabular-nums text-right text-zinc-800">
              {formatEventDateTime(event.start_time)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 border-t border-dashed border-[#DFD8CC] pt-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              Ticket Price
            </p>
            <p className="tabular-nums text-xl font-bold tracking-[-0.02em] text-zinc-900">
              {formatTicketPrice(event.ticket_price)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              Available Seats
            </p>
            <p className="tabular-nums text-sm font-bold text-zinc-900">
              {event.seats_available} / {event.total_seats}
            </p>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6]"
        >
          <div
            className={`h-full rounded-full transition-all ${METER_BAR_MAP[availability.tone]}`}
            style={{ width: `${seatRatio}%` }}
          />
        </div>

        <div className="mt-4">
          {bookable ? (
            <button
              type="button"
              onClick={() => onBookClick?.(event)}
              className={`${PRIMARY_BUTTON_CLASS} w-full`}
            >
              Book Tickets
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="min-h-[44px] w-full cursor-not-allowed rounded-xl border border-[#E6E1D8] bg-[#F4F1EA] px-4 py-2.5 text-sm font-semibold text-zinc-500"
            >
              {started ? "Booking Closed (Started)" : "Booking Closed (Sold Out)"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
