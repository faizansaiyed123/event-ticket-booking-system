import { useEffect, useId, useRef, useState, type FormEvent } from "react";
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

  useEffect(() => {
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape" && !isSubmittingRef.current) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
          // Keep the same idempotency key so a safe retry cannot double-book.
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase">
              {confirmedBooking ? "Booking Confirmed" : "Reserve Tickets"}
            </p>
            <h2
              id={titleId}
              className="mt-1 text-xl font-bold break-words text-slate-900"
            >
              {event.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {event.event_code} · <span className="break-words">{event.venue}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close booking dialog"
            className="min-h-[40px] min-w-[40px] shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Close
          </button>
        </div>

        {confirmedBooking ? (
          <div className="mt-5 space-y-4">
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
            >
              <p className="font-semibold">Your booking is confirmed.</p>
              <p className="mt-1">
                Reserved {confirmedBooking.tickets}{" "}
                {confirmedBooking.tickets === 1 ? "ticket" : "tickets"} for{" "}
                {formatTicketPrice(confirmedBooking.total_price)}.
              </p>
            </div>

            <dl className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Booking ID</dt>
                <dd className="min-w-0 font-mono text-xs break-all text-slate-800">
                  {confirmedBooking.id}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Status</dt>
                <dd className="font-semibold text-emerald-700 capitalize">
                  {confirmedBooking.status}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Total Paid</dt>
                <dd className="font-bold text-slate-900">
                  {formatTicketPrice(confirmedBooking.total_price)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Link
                to="/bookings"
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                View My Bookings
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <dl className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Date & Time</dt>
                <dd className="text-right font-medium text-slate-800">
                  {formatEventDateTime(event.start_time)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Ticket Price</dt>
                <dd className="font-semibold text-slate-900">
                  {formatTicketPrice(event.ticket_price)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Seats Available</dt>
                <dd className="font-semibold text-slate-900">
                  {event.seats_available} / {event.total_seats}
                </dd>
              </div>
            </dl>

            <div>
              <label
                htmlFor={inputId}
                className="block text-sm font-medium text-slate-700"
              >
                Number of tickets
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStepChange(-1)}
                  disabled={isSubmitting || started || event.seats_available <= 0}
                  aria-label="Decrease ticket quantity"
                  className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-300 bg-white text-base font-bold text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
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
                  className="block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-center text-base font-semibold text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={() => handleStepChange(1)}
                  disabled={isSubmitting || started || event.seats_available <= 0}
                  aria-label="Increase ticket quantity"
                  className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-300 bg-white text-base font-bold text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                >
                  +
                </button>
              </div>
              {validationError ? (
                <p
                  id={`${inputId}-error`}
                  role="alert"
                  className="mt-2 text-sm text-rose-700"
                >
                  {validationError}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">
                Expected Total
              </span>
              <span className="text-lg font-bold text-indigo-900">
                {expectedTotal}
              </span>
            </div>

            {apiError ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-words text-rose-800"
              >
                <p className="font-semibold">Booking could not be completed</p>
                <p className="mt-1">{apiError}</p>
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || started || event.seats_available <= 0}
                className="min-h-[44px] rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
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
      </div>
    </div>
  );
}
