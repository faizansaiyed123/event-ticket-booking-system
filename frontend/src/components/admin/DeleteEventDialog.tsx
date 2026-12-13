import { useId, useRef, useState } from "react";

import { ApiError } from "../../api/client";
import { deleteEvent } from "../../api/events";
import type { EventItem } from "../../types/event";
import { formatEventDateTime } from "../../utils/format";
import { AlertBanner } from "../ui/AlertBanner";
import { ModalShell } from "../ui/ModalShell";
import { DANGER_BUTTON_CLASS, SECONDARY_BUTTON_CLASS } from "../ui/uiClasses";

interface DeleteEventDialogProps {
  event: EventItem;
  accessToken: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onSuccess: (deletedEvent: EventItem) => void;
  onStaleEventDetected: () => void;
}

export function DeleteEventDialog({
  event,
  accessToken,
  onClose,
  onUnauthorized,
  onSuccess,
  onStaleEventDetected,
}: DeleteEventDialogProps) {
  const titleId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isDeletingRef = useRef(false);

  async function handleConfirmDelete() {
    if (isDeletingRef.current) {
      return;
    }

    isDeletingRef.current = true;
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      await deleteEvent(accessToken, event.id);
      onSuccess(event);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        if (err.status === 404) {
          onStaleEventDetected();
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Could not delete this event. Please try again.");
      }
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <ModalShell
      titleId={titleId}
      eyebrow="Confirm Deletion"
      eyebrowTone="danger"
      title={`Delete event ${event.name}?`}
      closeLabel="Close delete event dialog"
      isBusy={isDeleting}
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <p className="text-sm text-zinc-600">
        This will remove the event from upcoming listings and prevent any new ticket
        bookings.
      </p>

      <dl className="mt-4 space-y-2.5 rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] p-4 text-sm">
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-zinc-500">Event Code</dt>
          <dd className="font-mono text-xs text-zinc-900">{event.event_code}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-zinc-500">Venue</dt>
          <dd className="min-w-0 text-right break-words text-zinc-900">
            {event.venue}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-zinc-500">Date & Time</dt>
          <dd className="tabular-nums text-right text-zinc-900">
            {formatEventDateTime(event.start_time)}
          </dd>
        </div>
      </dl>

      {errorMessage ? (
        <AlertBanner tone="error" title="Unable to delete event" className="mt-4">
          {errorMessage}
        </AlertBanner>
      ) : null}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={isDeleting}
          className={SECONDARY_BUTTON_CLASS}
        >
          Keep Event
        </button>
        <button
          type="button"
          onClick={() => void handleConfirmDelete()}
          disabled={isDeleting}
          className={DANGER_BUTTON_CLASS}
        >
          {isDeleting ? "Deleting event..." : "Confirm Delete"}
        </button>
      </div>
    </ModalShell>
  );
}
