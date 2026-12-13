import { ApiError, apiRequest } from "./client";
import type {
  BookingItem,
  BookingListResponse,
  BookTicketsRequest,
} from "../types/booking";

function isValidBookingRecord(item: unknown): item is BookingItem {
  if (!item || typeof item !== "object") {
    return false;
  }
  const candidate = item as Partial<BookingItem>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.event_id === "string" &&
    typeof candidate.tickets === "number" &&
    typeof candidate.status === "string" &&
    typeof candidate.booked_at === "string" &&
    Boolean(candidate.event) &&
    typeof candidate.event?.name === "string"
  );
}

function assertBookingRecord(response: unknown): BookingItem {
  if (!isValidBookingRecord(response)) {
    throw new ApiError(500, "Received an unexpected booking response format from the server.");
  }
  return response;
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `booking-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function bookEventTickets(
  accessToken: string,
  eventId: string,
  payload: BookTicketsRequest,
  options: { idempotencyKey?: string; signal?: AbortSignal } = {},
): Promise<BookingItem> {
  const headers = options.idempotencyKey
    ? { "Idempotency-Key": options.idempotencyKey }
    : undefined;

  const response = await apiRequest<BookingItem>(
    `/events/${encodeURIComponent(eventId)}/book`,
    {
      method: "POST",
      body: payload,
      accessToken,
      headers,
      signal: options.signal,
    },
  );
  return assertBookingRecord(response);
}

export async function fetchMyBookings(
  accessToken: string,
  signal?: AbortSignal,
): Promise<BookingItem[]> {
  const response = await apiRequest<BookingListResponse>("/bookings/me", {
    method: "GET",
    accessToken,
    signal,
  });

  if (
    !response ||
    typeof response !== "object" ||
    !Array.isArray(response.bookings)
  ) {
    throw new ApiError(500, "Received an unexpected bookings list format from the server.");
  }

  return response.bookings.filter(isValidBookingRecord);
}

export async function cancelBooking(
  accessToken: string,
  bookingId: string,
  signal?: AbortSignal,
): Promise<BookingItem> {
  const response = await apiRequest<BookingItem>(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    {
      method: "POST",
      accessToken,
      signal,
    },
  );
  return assertBookingRecord(response);
}
