import { useEffect, useId, useRef, useState } from "react";

import { cancelBooking } from "../api/bookings";
import { ApiError } from "../api/client";
import type { BookingItem } from "../types/booking";
import { formatEventDateTime, formatTicketPrice } from "../utils/format";

interface CancelBookingDialogProps {
  booking: BookingItem;
  accessToken: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onCancelSuccess: (updatedBooking: BookingItem) => void;
  onStaleBookingDetected: () => void;
}

export function CancelBookingDialog({
  booking,
  accessToken,
  onClose,
  onUnauthorized,
  onCancelSuccess,
  onStaleBookingDetected,
}: CancelBookingDialogProps) {
  const titleId = useId();
  const [isCancelling, setIsCancelling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isCancellingRef = useRef(false);

  useEffect(() => {
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape" && !isCancellingRef.current) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleConfirmCancel() {
    if (isCancellingRef.current) {
      return;
    }

    isCancellingRef.current = true;
    setIsCancelling(true);
    setErrorMessage(null);

    try {
      const updated = await cancelBooking(accessToken, booking.id);
      onCancelSuccess(updated);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          onUnauthorized();
          return;
        }
        if (error.status === 404 || error.status === 409) {
          onStaleBookingDetected();
        }
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not cancel this booking. Please try again.");
      }
    } finally {
      isCancellingRef.current = false;
      setIsCancelling(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget && !isCancelling) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
      >
        <p className="text-xs font-semibold tracking-wide text-rose-600 uppercase">
          Confirm Cancellation
        </p>
        <h2
          id={titleId}
          className="mt-1 text-xl font-bold break-words text-slate-900"
        >
          Cancel booking for {booking.event.name}?
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          This action will cancel your reservation and return{" "}
          <span className="font-semibold text-slate-900">
            {booking.tickets} {booking.tickets === 1 ? "seat" : "seats"}
          </span>{" "}
          to event availability.
        </p>

        <dl className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-slate-500">Venue</dt>
            <dd className="min-w-0 text-right break-words text-slate-800">
              {booking.event.venue}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-slate-500">Event Date</dt>
            <dd className="text-right text-slate-800">
              {formatEventDateTime(booking.event.start_time)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-slate-500">Booking Total</dt>
            <dd className="font-semibold text-slate-900">
              {formatTicketPrice(booking.total_price)}
            </dd>
          </div>
        </dl>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-words text-rose-800"
          >
            <p className="font-semibold">Unable to cancel booking</p>
            <p className="mt-1">{errorMessage}</p>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Keep Booking
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmCancel()}
            disabled={isCancelling}
            className="min-h-[44px] rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 focus:ring-2 focus:ring-rose-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCancelling ? "Cancelling booking..." : "Confirm Cancellation"}
          </button>
        </div>
      </div>
    </div>
  );
}
