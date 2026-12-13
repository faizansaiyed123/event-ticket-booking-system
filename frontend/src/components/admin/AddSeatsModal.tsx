import { useId, useRef, useState, type FormEvent } from "react";

import { ApiError } from "../../api/client";
import { addEventSeats } from "../../api/events";
import type { EventItem } from "../../types/event";
import { validatePositiveWholeNumber } from "../../utils/format";
import { AlertBanner } from "../ui/AlertBanner";
import { ModalShell } from "../ui/ModalShell";
import {
  INPUT_FIELD_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "../ui/uiClasses";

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
    <ModalShell
      titleId={titleId}
      eyebrow="Capacity Update"
      title={`Add Seats — ${event.name}`}
      subtitle={event.event_code}
      closeLabel="Close add seats dialog"
      isBusy={isSubmitting}
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <dl className="space-y-2.5 rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-zinc-500">Current Availability</dt>
            <dd className="tabular-nums font-semibold text-zinc-900">
              {event.seats_available} / {event.total_seats}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-dashed border-[#DFD8CC] pt-2.5">
            <dt className="text-zinc-600">Projected Availability</dt>
            <dd className="tabular-nums font-bold text-[#9E3214]">
              {projectedAvailable} / {projectedTotal}
            </dd>
          </div>
        </dl>

        <div>
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold tracking-wide text-zinc-700"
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
            className={`${INPUT_FIELD_CLASS} tabular-nums text-base font-bold`}
          />
        </div>

        {activeError ? (
          <AlertBanner tone="error" title="Unable to add seats">
            {activeError}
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
            disabled={isSubmitting}
            className={PRIMARY_BUTTON_CLASS}
          >
            {isSubmitting ? "Adding seats..." : "Add Seats"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
