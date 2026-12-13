export interface EventItem {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  start_time: string;
  ticket_price: string;
  total_seats: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export interface EventListResponse {
  events: EventItem[];
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  start_from?: string;
  start_to?: string;
  min_price?: string;
  max_price?: string;
}

export interface EventWriteRequest {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  start_time: string;
  ticket_price: string;
  total_seats: number;
}

export interface AddSeatsRequest {
  seats: number;
}
