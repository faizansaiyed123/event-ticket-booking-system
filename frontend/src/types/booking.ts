export type BookingStatus = "confirmed" | "cancelled" | string;

export interface BookingEventSummary {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  start_time: string;
}

export interface BookingItem {
  id: string;
  event_id: string;
  event: BookingEventSummary;
  tickets: number;
  ticket_price_at_booking: string;
  total_price: string;
  status: BookingStatus;
  booked_at: string;
  cancelled_at: string | null;
}

export interface BookTicketsRequest {
  tickets: number;
}

export interface BookingListResponse {
  bookings: BookingItem[];
}
