import type { BookingItem } from "../types/booking";
import {
  formatEventDateTime,
  formatTicketPrice,
  getEventCalendarStamp,
  hasEventStarted,
  isBookingCancellable,
} from "../utils/format";
import { StatusBadge } from "./StatusBadge";
import { DANGER_OUTLINE_BUTTON_CLASS } from "./ui/uiClasses";

interface BookingCardProps {
  booking: BookingItem;
  onCancelClick: (booking: BookingItem) => void;
}

export function BookingCard({ booking, onCancelClick }: BookingCardProps) {
  const isCancelled = booking.status === "cancelled";
  const isConfirmed = booking.status === "confirmed";
  const eventStarted = hasEventStarted(booking.event.start_time);
  const cancellable = isBookingCancellable(booking);
  const calendarStamp = getEventCalendarStamp(booking.event.start_time);

  const badgeTone = isCancelled ? "neutral" : isConfirmed ? "success" : "warning";
  const badgeLabel = isCancelled
    ? "Cancelled"
    : isConfirmed
      ? "Confirmed"
      : booking.status;

  return (
    <article
      className={`flex h-full min-w-0 flex-col justify-between rounded-2xl border p-5 transition ${
        isCancelled
          ? "border-[#E6E1D8] bg-[#FAF8F5]"
          : "border-[#E6E1D8] border-l-4 border-l-emerald-700 bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)] hover:border-[#CFC6B8] hover:shadow-md"
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {calendarStamp ? (
              <div
                aria-hidden="true"
                className="flex h-11 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] text-center"
              >
                <span className="text-[10px] font-bold tracking-wider text-[#D94E28]">
                  {calendarStamp.month}
                </span>
                <span className="tabular-nums text-sm leading-tight font-bold text-zinc-900">
                  {calendarStamp.day}
                </span>
              </div>
            ) : null}

            <div className="min-w-0">
              <span className="inline-flex max-w-full items-center truncate rounded-md bg-[#F4F1EA] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-zinc-700 capitalize">
                {booking.event.category}
              </span>
              <p className="mt-1 truncate font-mono text-[11px] font-medium text-zinc-500">
                {booking.event.event_code}
              </p>
            </div>
          </div>

          <StatusBadge tone={badgeTone} label={badgeLabel} />
        </div>

        <h2 className="mt-4 text-lg leading-snug font-bold tracking-[-0.015em] break-words text-zinc-900">
          {booking.event.name}
        </h2>

        <dl className="mt-4 space-y-2 text-sm text-zinc-600">
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-zinc-500">Venue</dt>
            <dd className="min-w-0 text-right font-medium break-words text-zinc-800">
              {booking.event.venue}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-zinc-500">Event Date</dt>
            <dd className="tabular-nums text-right text-zinc-800">
              {formatEventDateTime(booking.event.start_time)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-zinc-500">Tickets</dt>
            <dd className="tabular-nums font-semibold text-zinc-900">
              {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-zinc-500">Price per Ticket</dt>
            <dd className="tabular-nums text-zinc-800">
              {formatTicketPrice(booking.ticket_price_at_booking)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-zinc-500">Booked On</dt>
            <dd className="tabular-nums text-right text-zinc-800">
              {formatEventDateTime(booking.booked_at)}
            </dd>
          </div>
          {booking.cancelled_at ? (
            <div className="flex items-start justify-between gap-3">
              <dt className="shrink-0 font-medium text-zinc-500">Cancelled On</dt>
              <dd className="tabular-nums text-right text-zinc-700">
                {formatEventDateTime(booking.cancelled_at)}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="mt-5 border-t border-dashed border-[#DFD8CC] pt-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Total Price
          </span>
          <span className="tabular-nums text-xl font-bold tracking-[-0.02em] text-zinc-900">
            {formatTicketPrice(booking.total_price)}
          </span>
        </div>

        <div className="mt-4">
          {cancellable ? (
            <button
              type="button"
              onClick={() => onCancelClick(booking)}
              className={`${DANGER_OUTLINE_BUTTON_CLASS} w-full`}
            >
              Cancel Booking
            </button>
          ) : isConfirmed && eventStarted ? (
            <p className="rounded-xl border border-[#E6E1D8] bg-[#F4F1EA] px-3 py-2.5 text-center text-xs font-medium text-zinc-600">
              Cancellation closed because this event has already started.
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
