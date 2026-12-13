import { useEffect, useId, useRef, useState } from "react";

import { ApiError } from "../../api/client";
import { deleteEvent } from "../../api/events";
import type { EventItem } from "../../types/event";
import { formatEventDateTime } from "../../utils/format";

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

  useEffect(() => {
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape" && !isDeletingRef.current) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget && !isDeleting) {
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
          Confirm Deletion
        </p>
        <h2
          id={titleId}
          className="mt-1 text-xl font-bold break-words text-slate-900"
        >
          Delete event {event.name}?
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          This will remove the event from upcoming listings and prevent any new ticket
          bookings.
        </p>

        <dl className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-slate-500">Event Code</dt>
            <dd className="font-mono text-xs text-slate-800">{event.event_code}</dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-slate-500">Venue</dt>
            <dd className="min-w-0 text-right break-words text-slate-800">
              {event.venue}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-slate-500">Date & Time</dt>
            <dd className="text-right text-slate-800">
              {formatEventDateTime(event.start_time)}
            </dd>
          </div>
        </dl>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-words text-rose-800"
          >
            <p className="font-semibold">Unable to delete event</p>
            <p className="mt-1">{errorMessage}</p>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Keep Event
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmDelete()}
            disabled={isDeleting}
            className="min-h-[44px] rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 focus:ring-2 focus:ring-rose-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? "Deleting event..." : "Confirm Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
