import { useId, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { bookEventTickets, generateIdempotencyKey } from "../api/bookings";
import { ApiError } from "../api/client";
import type { BookingItem } from "../types/booking";
import type { EventItem } from "../types/event";
import {
  calculateExpectedTotal,
  formatEventDateTime,
  formatTicketPrice,
  hasEventStarted,
  validateTicketQuantity,
} from "../utils/format";
import { AlertBanner } from "./ui/AlertBanner";
import { ModalShell } from "./ui/ModalShell";
import {
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  SUBTLE_ACCENT_BUTTON_CLASS,
} from "./ui/uiClasses";

interface BookingModalProps {
  event: EventItem;
  accessToken: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onBookingSuccess: (booking: BookingItem) => void;
  onStaleEventDetected: () => void;
}

export function BookingModal({
  event,
  accessToken,
  onClose,
  onUnauthorized,
  onBookingSuccess,
  onStaleEventDetected,
}: BookingModalProps) {
  const titleId = useId();
  const inputId = useId();

  const [ticketInput, setTicketInput] = useState("1");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isNetworkRetryable, setIsNetworkRetryable] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  const isSubmittingRef = useRef(false);
  const idempotencyRef = useRef<{ payloadKey: string; key: string } | null>(null);

  const started = hasEventStarted(event.start_time);
  const parsedValidation = validateTicketQuantity(ticketInput, event.seats_available);
  const expectedTotal =
    parsedValidation.quantity !== null
      ? calculateExpectedTotal(event.ticket_price, parsedValidation.quantity)
      : formatTicketPrice(0);

  function updateTicketInput(nextValue: string) {
    setTicketInput(nextValue);
    setValidationError(null);
    setApiError(null);
    setIsNetworkRetryable(false);
  }

  function handleStepChange(delta: number) {
    const current = /^\d+$/.test(ticketInput.trim()) ? Number(ticketInput.trim()) : 1;
    const next = Math.max(1, Math.min(Math.max(1, event.seats_available), current + delta));
    updateTicketInput(String(next));
  }

  async function submitBooking(quantity: number) {
    if (isSubmittingRef.current) {
      return;
    }

    const payloadKey = `${event.id}:${quantity}`;
    if (!idempotencyRef.current || idempotencyRef.current.payloadKey !== payloadKey) {
      idempotencyRef.current = {
        payloadKey,
        key: generateIdempotencyKey(),
      };
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setApiError(null);
    setValidationError(null);
    setIsNetworkRetryable(false);

    try {
      const booking = await bookEventTickets(
        accessToken,
        event.id,
        { tickets: quantity },
        { idempotencyKey: idempotencyRef.current.key },
      );
      idempotencyRef.current = null;
      setConfirmedBooking(booking);
      onBookingSuccess(booking);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          onUnauthorized();
          return;
        }
        if (error.status === 404 || error.status === 409) {
          idempotencyRef.current = null;
          setApiError(error.message);
          onStaleEventDetected();
          return;
        }
        if (error.status === 0) {
          setApiError(error.message);
          setIsNetworkRetryable(true);
          return;
        }
        idempotencyRef.current = null;
        setApiError(error.message);
        return;
      }
      setApiError("An unexpected error occurred while booking tickets. Please try again.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (started) {
      setValidationError("This event has already started and can no longer be booked.");
      return;
    }

    const { quantity, error } = validateTicketQuantity(ticketInput, event.seats_available);
    if (error || quantity === null) {
      setValidationError(error ?? "Please enter a valid ticket quantity.");
      return;
    }

    void submitBooking(quantity);
  }

  return (
    <ModalShell
      titleId={titleId}
      eyebrow={confirmedBooking ? "Booking Confirmed" : "Reserve Tickets"}
      title={event.name}
      subtitle={`${event.event_code} · ${event.venue}`}
      closeLabel="Close booking dialog"
      isBusy={isSubmitting}
      onClose={onClose}
    >
      {confirmedBooking ? (
        <div className="space-y-4">
          <AlertBanner tone="success" title="Your booking is confirmed.">
            Reserved {confirmedBooking.tickets}{" "}
            {confirmedBooking.tickets === 1 ? "ticket" : "tickets"} for{" "}
            <span className="tabular-nums font-semibold">
              {formatTicketPrice(confirmedBooking.total_price)}
            </span>
            .
          </AlertBanner>

          <dl className="space-y-2.5 rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="shrink-0 text-zinc-500">Booking ID</dt>
              <dd className="min-w-0 font-mono text-xs break-all text-zinc-800">
                {confirmedBooking.id}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-zinc-500">Status</dt>
              <dd className="font-semibold text-emerald-800 capitalize">
                {confirmedBooking.status}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-dashed border-[#DFD8CC] pt-2.5">
              <dt className="font-medium text-zinc-600">Total Paid</dt>
              <dd className="tabular-nums text-base font-bold text-zinc-900">
                {formatTicketPrice(confirmedBooking.total_price)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
            <Link to="/bookings" className={SUBTLE_ACCENT_BUTTON_CLASS}>
              View My Bookings
            </Link>
            <button type="button" onClick={onClose} className={PRIMARY_BUTTON_CLASS}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <dl className="space-y-2.5 rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-zinc-500">Date & Time</dt>
              <dd className="tabular-nums text-right font-medium text-zinc-900">
                {formatEventDateTime(event.start_time)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-zinc-500">Ticket Price</dt>
              <dd className="tabular-nums font-semibold text-zinc-900">
                {formatTicketPrice(event.ticket_price)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-zinc-500">Seats Available</dt>
              <dd className="tabular-nums font-semibold text-zinc-900">
                {event.seats_available} / {event.total_seats}
              </dd>
            </div>
          </dl>

          <div>
            <label
              htmlFor={inputId}
              className="block text-sm font-semibold text-zinc-800"
            >
              Number of tickets
            </label>
            <div className="mt-2 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleStepChange(-1)}
                disabled={isSubmitting || started || event.seats_available <= 0}
                aria-label="Decrease ticket quantity"
                className="min-h-[44px] min-w-[44px] cursor-pointer rounded-xl border border-[#D8D2C7] bg-[#FAF8F5] text-base font-bold text-zinc-800 transition duration-150 hover:border-[#BEB5A6] hover:bg-[#F3EFE8] active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
              >
                -
              </button>
              <input
                id={inputId}
                type="text"
                inputMode="numeric"
                value={ticketInput}
                onChange={(e) => updateTicketInput(e.target.value)}
                disabled={isSubmitting || started || event.seats_available <= 0}
                aria-describedby={validationError ? `${inputId}-error` : undefined}
                className="tabular-nums block min-h-[44px] w-full rounded-xl border border-[#D8D2C7] bg-white px-3 py-2 text-center text-base font-bold text-zinc-900 focus:border-[#D94E28] focus:ring-2 focus:ring-[#D94E28]/20 focus:outline-none disabled:bg-zinc-100"
              />
              <button
                type="button"
                onClick={() => handleStepChange(1)}
                disabled={isSubmitting || started || event.seats_available <= 0}
                aria-label="Increase ticket quantity"
                className="min-h-[44px] min-w-[44px] cursor-pointer rounded-xl border border-[#D8D2C7] bg-[#FAF8F5] text-base font-bold text-zinc-800 transition duration-150 hover:border-[#BEB5A6] hover:bg-[#F3EFE8] active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
              >
                +
              </button>
            </div>
            {validationError ? (
              <p
                id={`${inputId}-error`}
                role="alert"
                className="mt-2 text-sm font-medium text-rose-700"
              >
                {validationError}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#F3C8BA] bg-[#FDF1ED] px-4 py-3.5">
            <span className="text-sm font-semibold text-zinc-800">
              Expected Total
            </span>
            <span className="tabular-nums text-xl font-bold tracking-[-0.02em] text-[#9E3214]">
              {expectedTotal}
            </span>
          </div>

          {apiError ? (
            <AlertBanner tone="error" title="Booking could not be completed">
              {apiError}
            </AlertBanner>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className={SECONDARY_BUTTON_CLASS}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || started || event.seats_available <= 0}
              className={PRIMARY_BUTTON_CLASS}
            >
              {isSubmitting
                ? "Confirming booking..."
                : isNetworkRetryable
                  ? "Retry Booking"
                  : "Confirm Booking"}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
