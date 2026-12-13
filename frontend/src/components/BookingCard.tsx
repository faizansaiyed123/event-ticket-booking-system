import type { BookingItem } from "../types/booking";
import {
  formatEventDateTime,
  formatTicketPrice,
  hasEventStarted,
  isBookingCancellable,
} from "../utils/format";
import { StatusBadge } from "./StatusBadge";

interface BookingCardProps {
  booking: BookingItem;
  onCancelClick: (booking: BookingItem) => void;
}

export function BookingCard({ booking, onCancelClick }: BookingCardProps) {
  const isCancelled = booking.status === "cancelled";
  const isConfirmed = booking.status === "confirmed";
  const eventStarted = hasEventStarted(booking.event.start_time);
  const cancellable = isBookingCancellable(booking);

  const badgeTone = isCancelled ? "neutral" : isConfirmed ? "success" : "warning";
  const badgeLabel = isCancelled
    ? "Cancelled"
    : isConfirmed
      ? "Confirmed"
      : booking.status;

  return (
    <article
      className={`flex h-full min-w-0 flex-col justify-between rounded-2xl border p-5 shadow-sm transition ${
        isCancelled
          ? "border-slate-200 bg-slate-50/70"
          : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-md"
      }`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex max-w-full items-center truncate rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 capitalize">
            {booking.event.category}
          </span>
          <StatusBadge tone={badgeTone} label={badgeLabel} />
        </div>

        <h2 className="mt-3 text-lg font-semibold leading-snug break-words text-slate-900">
          {booking.event.name}
        </h2>
        <p className="mt-0.5 text-xs font-medium tracking-wide text-slate-500">
          {booking.event.event_code}
        </p>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Venue</dt>
            <dd className="min-w-0 text-right break-words text-slate-800">
              {booking.event.venue}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Event Date</dt>
            <dd className="text-right text-slate-800">
              {formatEventDateTime(booking.event.start_time)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Tickets</dt>
            <dd className="font-semibold text-slate-900">
              {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Price per Ticket</dt>
            <dd className="text-slate-800">
              {formatTicketPrice(booking.ticket_price_at_booking)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 font-medium text-slate-500">Booked On</dt>
            <dd className="text-right text-slate-800">
              {formatEventDateTime(booking.booked_at)}
            </dd>
          </div>
          {booking.cancelled_at ? (
            <div className="flex items-start justify-between gap-3">
              <dt className="shrink-0 font-medium text-slate-500">Cancelled On</dt>
              <dd className="text-right text-slate-800">
                {formatEventDateTime(booking.cancelled_at)}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">Total Price</span>
          <span className="text-lg font-bold text-slate-900">
            {formatTicketPrice(booking.total_price)}
          </span>
        </div>

        <div className="mt-4">
          {cancellable ? (
            <button
              type="button"
              onClick={() => onCancelClick(booking)}
              className="min-h-[44px] w-full rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus:ring-2 focus:ring-rose-500 focus:outline-none"
            >
              Cancel Booking
            </button>
          ) : isConfirmed && eventStarted ? (
            <p className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-center text-xs font-medium text-slate-600">
              Cancellation closed because this event has already started.
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
