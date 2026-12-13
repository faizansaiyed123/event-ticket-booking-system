import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { ApiError } from "../../api/client";
import { addEventSeats } from "../../api/events";
import type { EventItem } from "../../types/event";
import { validatePositiveWholeNumber } from "../../utils/format";

interface AddSeatsModalProps {
  event: EventItem;
  accessToken: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onSuccess: (updatedEvent: EventItem, addedSeats: number) => void;
  onStaleEventDetected: () => void;
}

export function AddSeatsModal({
  event,
  accessToken,
  onClose,
  onUnauthorized,
  onSuccess,
  onStaleEventDetected,
}: AddSeatsModalProps) {
  const titleId = useId();
  const inputId = useId();

  const [seatsInput, setSeatsInput] = useState("10");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSubmittingRef = useRef(false);

  useEffect(() => {
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape" && !isSubmittingRef.current) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const parsedSeats = validatePositiveWholeNumber(seatsInput, "Seats to add");
  const projectedAvailable =
    parsedSeats.value !== null
      ? event.seats_available + parsedSeats.value
      : event.seats_available;
  const projectedTotal =
    parsedSeats.value !== null
      ? event.total_seats + parsedSeats.value
      : event.total_seats;

  function updateSeatsInput(nextValue: string) {
    setSeatsInput(nextValue);
    setValidationError(null);
    setApiError(null);
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (isSubmittingRef.current) {
      return;
    }

    const { value, error } = validatePositiveWholeNumber(seatsInput, "Seats to add");
    if (error || value === null) {
      setValidationError(error ?? "Please enter a valid number of seats.");
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setValidationError(null);
    setApiError(null);

    try {
      const updated = await addEventSeats(accessToken, event.id, { seats: value });
      onSuccess(updated, value);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        if (err.status === 404) {
          onStaleEventDetected();
        }
        setApiError(err.message);
      } else {
        setApiError("Could not add seats to this event. Please try again.");
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const activeError = validationError ?? apiError;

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
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase">
              Capacity Update
            </p>
            <h2
              id={titleId}
              className="mt-1 text-xl font-bold break-words text-slate-900"
            >
              Add Seats — {event.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{event.event_code}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close add seats dialog"
            className="min-h-[40px] shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <dl className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Current Availability</dt>
              <dd className="font-semibold text-slate-900">
                {event.seats_available} / {event.total_seats}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Projected Availability</dt>
              <dd className="font-bold text-indigo-700">
                {projectedAvailable} / {projectedTotal}
              </dd>
            </div>
          </dl>

          <div>
            <label
              htmlFor={inputId}
              className="block text-sm font-medium text-slate-700"
            >
              Number of seats to add
            </label>
            <input
              id={inputId}
              type="text"
              inputMode="numeric"
              value={seatsInput}
              onChange={(e) => updateSeatsInput(e.target.value)}
              disabled={isSubmitting}
              className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-semibold text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          {activeError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-words text-rose-800"
            >
              <p className="font-semibold">Unable to add seats</p>
              <p className="mt-1">{activeError}</p>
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
              disabled={isSubmitting}
              className="min-h-[44px] rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Adding seats..." : "Add Seats"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
