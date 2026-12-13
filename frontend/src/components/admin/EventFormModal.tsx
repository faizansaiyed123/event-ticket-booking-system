import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { ApiError } from "../../api/client";
import { createEvent, updateEvent } from "../../api/events";
import type { EventItem, EventWriteRequest } from "../../types/event";
import {
  formatIsoToLocalDateTimeInput,
  isValidPriceInput,
  parseLocalDateTimeToIso,
  validatePositiveWholeNumber,
} from "../../utils/format";

interface EventFormModalProps {
  mode: "create" | "edit";
  event?: EventItem;
  accessToken: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onSuccess: (savedEvent: EventItem, mode: "create" | "edit") => void;
  onStaleEventDetected: () => void;
}

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startTime: string;
  ticketPrice: string;
  totalSeats: string;
}

function buildInitialState(event?: EventItem): EventFormState {
  if (!event) {
    return {
      eventCode: "",
      name: "",
      venue: "",
      category: "",
      startTime: "",
      ticketPrice: "",
      totalSeats: "",
    };
  }
  return {
    eventCode: event.event_code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startTime: formatIsoToLocalDateTimeInput(event.start_time),
    ticketPrice: String(event.ticket_price),
    totalSeats: String(event.total_seats),
  };
}

function validateAndBuildPayload(
  form: EventFormState,
): { payload: EventWriteRequest | null; error: string | null } {
  const eventCode = form.eventCode.trim();
  const name = form.name.trim();
  const venue = form.venue.trim();
  const category = form.category.trim();
  const ticketPrice = form.ticketPrice.trim();

  if (!eventCode) {
    return { payload: null, error: "Event code is required." };
  }
  if (eventCode.length > 50) {
    return { payload: null, error: "Event code must be 50 characters or fewer." };
  }
  if (!name) {
    return { payload: null, error: "Event name is required." };
  }
  if (!venue) {
    return { payload: null, error: "Venue is required." };
  }
  if (!category) {
    return { payload: null, error: "Category is required." };
  }

  const startTimeIso = parseLocalDateTimeToIso(form.startTime);
  if (!startTimeIso) {
    return { payload: null, error: "Please provide a valid start date and time." };
  }
  if (Date.parse(startTimeIso) <= Date.now()) {
    return { payload: null, error: "Event start date and time must be in the future." };
  }

  if (!ticketPrice || !isValidPriceInput(ticketPrice)) {
    return {
      payload: null,
      error: "Ticket price must be a non-negative number with up to 2 decimal places.",
    };
  }

  const seatsValidation = validatePositiveWholeNumber(form.totalSeats, "Total seats");
  if (seatsValidation.error || seatsValidation.value === null) {
    return {
      payload: null,
      error: seatsValidation.error ?? "Total seats must be a valid whole number.",
    };
  }

  return {
    payload: {
      event_code: eventCode,
      name,
      venue,
      category,
      start_time: startTimeIso,
      ticket_price: ticketPrice,
      total_seats: seatsValidation.value,
    },
    error: null,
  };
}

export function EventFormModal({
  mode,
  event,
  accessToken,
  onClose,
  onUnauthorized,
  onSuccess,
  onStaleEventDetected,
}: EventFormModalProps) {
  const titleId = useId();
  const [form, setForm] = useState<EventFormState>(() => buildInitialState(event));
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

  function updateField<K extends keyof EventFormState>(
    field: K,
    value: EventFormState[K],
  ) {
    if (validationError) setValidationError(null);
    if (apiError) setApiError(null);
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (isSubmittingRef.current) {
      return;
    }

    const { payload, error } = validateAndBuildPayload(form);
    if (error || !payload) {
      setValidationError(error ?? "Please check the event details and try again.");
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setValidationError(null);
    setApiError(null);

    try {
      const saved =
        mode === "create"
          ? await createEvent(accessToken, payload)
          : await updateEvent(accessToken, event!.id, payload);
      onSuccess(saved, mode);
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
        setApiError("Could not save event changes. Please try again.");
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const bookedSeats = event ? Math.max(0, event.total_seats - event.seats_available) : 0;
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
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase">
              {mode === "create" ? "New Event" : "Edit Event"}
            </p>
            <h2
              id={titleId}
              className="mt-1 text-xl font-bold break-words text-slate-900"
            >
              {mode === "create" ? "Create Event" : `Update ${event?.name ?? "Event"}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close event form dialog"
            className="min-h-[40px] shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label
                htmlFor="admin-event-code"
                className="block text-sm font-medium text-slate-700"
              >
                Event code
              </label>
              <input
                id="admin-event-code"
                type="text"
                required
                maxLength={50}
                placeholder="e.g. JAZZ-2027"
                value={form.eventCode}
                onChange={(e) => updateField("eventCode", e.target.value)}
                disabled={isSubmitting}
                className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="admin-event-category"
                className="block text-sm font-medium text-slate-700"
              >
                Category
              </label>
              <input
                id="admin-event-category"
                type="text"
                required
                maxLength={100}
                placeholder="e.g. music, technology"
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
                disabled={isSubmitting}
                className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label
              htmlFor="admin-event-name"
              className="block text-sm font-medium text-slate-700"
            >
              Event name
            </label>
            <input
              id="admin-event-name"
              type="text"
              required
              maxLength={255}
              placeholder="e.g. Midnight Jazz Session"
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              disabled={isSubmitting}
              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="admin-event-venue"
              className="block text-sm font-medium text-slate-700"
            >
              Venue
            </label>
            <input
              id="admin-event-venue"
              type="text"
              required
              maxLength={255}
              placeholder="e.g. Blue Note Hall"
              value={form.venue}
              onChange={(e) => updateField("venue", e.target.value)}
              disabled={isSubmitting}
              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="min-w-0 sm:col-span-3 md:col-span-1">
              <label
                htmlFor="admin-event-price"
                className="block text-sm font-medium text-slate-700"
              >
                Ticket price ($)
              </label>
              <input
                id="admin-event-price"
                type="text"
                inputMode="decimal"
                required
                placeholder="49.99"
                value={form.ticketPrice}
                onChange={(e) => updateField("ticketPrice", e.target.value)}
                disabled={isSubmitting}
                className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="min-w-0 sm:col-span-3 md:col-span-1">
              <label
                htmlFor="admin-event-seats"
                className="block text-sm font-medium text-slate-700"
              >
                Total seats
              </label>
              <input
                id="admin-event-seats"
                type="text"
                inputMode="numeric"
                required
                placeholder="100"
                value={form.totalSeats}
                onChange={(e) => updateField("totalSeats", e.target.value)}
                disabled={isSubmitting}
                className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
              />
              {mode === "edit" && bookedSeats > 0 ? (
                <p className="mt-1 text-xs text-slate-500">
                  {bookedSeats} {bookedSeats === 1 ? "seat" : "seats"} already booked
                </p>
              ) : null}
            </div>

            <div className="min-w-0 sm:col-span-3 md:col-span-1">
              <label
                htmlFor="admin-event-start-time"
                className="block text-sm font-medium text-slate-700"
              >
                Start date & time
              </label>
              <input
                id="admin-event-start-time"
                type="datetime-local"
                required
                value={form.startTime}
                onChange={(e) => updateField("startTime", e.target.value)}
                disabled={isSubmitting}
                className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          {activeError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-words text-rose-800"
            >
              <p className="font-semibold">
                {mode === "create"
                  ? "Could not create event"
                  : "Could not update event"}
              </p>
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
              {isSubmitting
                ? mode === "create"
                  ? "Creating event..."
                  : "Saving changes..."
                : mode === "create"
                  ? "Create Event"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
