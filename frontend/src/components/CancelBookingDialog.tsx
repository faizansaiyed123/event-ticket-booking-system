import { useId, useRef, useState } from "react";

import { cancelBooking } from "../api/bookings";
import { ApiError } from "../api/client";
import type { BookingItem } from "../types/booking";
import { formatEventDateTime, formatTicketPrice } from "../utils/format";
import { AlertBanner } from "./ui/AlertBanner";
import { ModalShell } from "./ui/ModalShell";
import { DANGER_BUTTON_CLASS, SECONDARY_BUTTON_CLASS } from "./ui/uiClasses";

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
    <ModalShell
      titleId={titleId}
      eyebrow="Confirm Cancellation"
      eyebrowTone="danger"
      title={`Cancel booking for ${booking.event.name}?`}
      closeLabel="Close cancellation dialog"
      isBusy={isCancelling}
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <p className="text-sm text-zinc-600">
        This action will cancel your reservation and return{" "}
        <span className="font-semibold text-zinc-900">
          {booking.tickets} {booking.tickets === 1 ? "seat" : "seats"}
        </span>{" "}
        to event availability.
      </p>

      <dl className="mt-4 space-y-2.5 rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] p-4 text-sm">
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-zinc-500">Venue</dt>
          <dd className="min-w-0 text-right break-words text-zinc-900">
            {booking.event.venue}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-zinc-500">Event Date</dt>
          <dd className="tabular-nums text-right text-zinc-900">
            {formatEventDateTime(booking.event.start_time)}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3 border-t border-dashed border-[#DFD8CC] pt-2.5">
          <dt className="shrink-0 text-zinc-600">Booking Total</dt>
          <dd className="tabular-nums font-bold text-zinc-900">
            {formatTicketPrice(booking.total_price)}
          </dd>
        </div>
      </dl>

      {errorMessage ? (
        <AlertBanner tone="error" title="Unable to cancel booking" className="mt-4">
          {errorMessage}
        </AlertBanner>
      ) : null}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={isCancelling}
          className={SECONDARY_BUTTON_CLASS}
        >
          Keep Booking
        </button>
        <button
          type="button"
          onClick={() => void handleConfirmCancel()}
          disabled={isCancelling}
          className={DANGER_BUTTON_CLASS}
        >
          {isCancelling ? "Cancelling booking..." : "Confirm Cancellation"}
        </button>
      </div>
    </ModalShell>
  );
}
