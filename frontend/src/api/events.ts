import { ApiError, apiRequest } from "./client";
import type {
  AddSeatsRequest,
  EventItem,
  EventListResponse,
  EventSearchFilters,
  EventWriteRequest,
} from "../types/event";

function isValidEventRecord(item: unknown): item is EventItem {
  if (!item || typeof item !== "object") {
    return false;
  }
  const candidate = item as Partial<EventItem>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.event_code === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.venue === "string" &&
    typeof candidate.category === "string" &&
    typeof candidate.start_time === "string" &&
    typeof candidate.seats_available === "number" &&
    typeof candidate.total_seats === "number"
  );
}

function assertEventRecord(response: unknown): EventItem {
  if (!isValidEventRecord(response)) {
    throw new ApiError(500, "Received an unexpected event format from the server.");
  }
  return response;
}

function normalizeEventListResponse(response: unknown): EventItem[] {
  if (
    !response ||
    typeof response !== "object" ||
    !Array.isArray((response as EventListResponse).events)
  ) {
    throw new ApiError(500, "Received an unexpected event list format from the server.");
  }
  return (response as EventListResponse).events.filter(isValidEventRecord);
}

export async function fetchUpcomingEvents(
  accessToken: string,
  signal?: AbortSignal,
): Promise<EventItem[]> {
  const response = await apiRequest<EventListResponse>("/events", {
    method: "GET",
    accessToken,
    signal,
  });
  return normalizeEventListResponse(response);
}

export async function searchUpcomingEvents(
  accessToken: string,
  filters: EventSearchFilters,
  signal?: AbortSignal,
): Promise<EventItem[]> {
  const params = new URLSearchParams();

  const entries: Array<[keyof EventSearchFilters, string | undefined]> = [
    ["name", filters.name?.trim()],
    ["venue", filters.venue?.trim()],
    ["category", filters.category?.trim().toLowerCase()],
    ["start_from", filters.start_from?.trim()],
    ["start_to", filters.start_to?.trim()],
    ["min_price", filters.min_price?.trim()],
    ["max_price", filters.max_price?.trim()],
  ];

  for (const [key, value] of entries) {
    if (value) {
      params.set(key, value);
    }
  }

  const query = params.toString();
  const path = query ? `/events/search?${query}` : "/events/search";

  const response = await apiRequest<EventListResponse>(path, {
    method: "GET",
    accessToken,
    signal,
  });
  return normalizeEventListResponse(response);
}

export async function createEvent(
  accessToken: string,
  payload: EventWriteRequest,
  signal?: AbortSignal,
): Promise<EventItem> {
  const response = await apiRequest<EventItem>("/events", {
    method: "POST",
    body: payload,
    accessToken,
    signal,
  });
  return assertEventRecord(response);
}

export async function updateEvent(
  accessToken: string,
  eventId: string,
  payload: EventWriteRequest,
  signal?: AbortSignal,
): Promise<EventItem> {
  const response = await apiRequest<EventItem>(
    `/events/${encodeURIComponent(eventId)}`,
    {
      method: "PUT",
      body: payload,
      accessToken,
      signal,
    },
  );
  return assertEventRecord(response);
}

export async function addEventSeats(
  accessToken: string,
  eventId: string,
  payload: AddSeatsRequest,
  signal?: AbortSignal,
): Promise<EventItem> {
  const response = await apiRequest<EventItem>(
    `/events/${encodeURIComponent(eventId)}/add-seats`,
    {
      method: "POST",
      body: payload,
      accessToken,
      signal,
    },
  );
  return assertEventRecord(response);
}

export async function deleteEvent(
  accessToken: string,
  eventId: string,
  signal?: AbortSignal,
): Promise<void> {
  await apiRequest<null>(`/events/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
    accessToken,
    signal,
  });
}
