import { apiRequest } from "./client";
import type { EventItem, EventListResponse } from "../types/event";

export async function fetchUpcomingEvents(
  accessToken: string,
  signal?: AbortSignal,
): Promise<EventItem[]> {
  const response = await apiRequest<EventListResponse>("/events", {
    method: "GET",
    accessToken,
    signal,
  });
  return response.events;
}
