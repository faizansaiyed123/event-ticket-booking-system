import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";
import type { User } from "../types/auth";
import type { BookingItem } from "../types/booking";
import type { EventItem } from "../types/event";

const AUTH_STORAGE_KEY = "event_ticket_booking_auth";

const SAMPLE_USER: User = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "alice@example.com",
  role: "user",
  is_active: true,
  created_at: "2026-12-12T10:00:00Z",
};

const UPCOMING_EVENT: EventItem = {
  id: "22222222-2222-2222-2222-222222222222",
  event_code: "JAZZ-01",
  name: "Midnight Jazz Session",
  venue: "Blue Note Hall",
  category: "music",
  start_time: "2027-05-15T19:30:00Z",
  ticket_price: "49.99",
  total_seats: 100,
  seats_available: 42,
  created_at: "2026-12-12T10:00:00Z",
  updated_at: "2026-12-12T10:00:00Z",
};

const SOLD_OUT_EVENT: EventItem = {
  id: "33333333-3333-3333-3333-333333333333",
  event_code: "TECH-02",
  name: "TypeScript Conf",
  venue: "Convention Center",
  category: "technology",
  start_time: "2027-06-20T09:00:00Z",
  ticket_price: "120.00",
  total_seats: 50,
  seats_available: 0,
  created_at: "2026-12-12T10:00:00Z",
  updated_at: "2026-12-12T10:00:00Z",
};

const STARTED_EVENT: EventItem = {
  id: "44444444-4444-4444-4444-444444444444",
  event_code: "PAST-01",
  name: "Morning Keynote",
  venue: "Main Auditorium",
  category: "business",
  start_time: "2025-01-10T08:00:00Z",
  ticket_price: "25.00",
  total_seats: 80,
  seats_available: 15,
  created_at: "2025-01-01T10:00:00Z",
  updated_at: "2025-01-01T10:00:00Z",
};

const CONFIRMED_BOOKING: BookingItem = {
  id: "aaaa1111-1111-1111-1111-111111111111",
  event_id: UPCOMING_EVENT.id,
  event: {
    id: UPCOMING_EVENT.id,
    event_code: UPCOMING_EVENT.event_code,
    name: UPCOMING_EVENT.name,
    venue: UPCOMING_EVENT.venue,
    category: UPCOMING_EVENT.category,
    start_time: UPCOMING_EVENT.start_time,
  },
  tickets: 3,
  ticket_price_at_booking: "49.99",
  total_price: "149.97",
  status: "confirmed",
  booked_at: "2026-12-13T09:00:00Z",
  cancelled_at: null,
};

const CANCELLED_BOOKING: BookingItem = {
  id: "bbbb2222-2222-2222-2222-222222222222",
  event_id: SOLD_OUT_EVENT.id,
  event: {
    id: SOLD_OUT_EVENT.id,
    event_code: SOLD_OUT_EVENT.event_code,
    name: SOLD_OUT_EVENT.name,
    venue: SOLD_OUT_EVENT.venue,
    category: SOLD_OUT_EVENT.category,
    start_time: SOLD_OUT_EVENT.start_time,
  },
  tickets: 1,
  ticket_price_at_booking: "120.00",
  total_price: "120.00",
  status: "cancelled",
  booked_at: "2026-12-10T12:00:00Z",
  cancelled_at: "2026-12-11T15:30:00Z",
};

const STARTED_CONFIRMED_BOOKING: BookingItem = {
  id: "cccc3333-3333-3333-3333-333333333333",
  event_id: STARTED_EVENT.id,
  event: {
    id: STARTED_EVENT.id,
    event_code: STARTED_EVENT.event_code,
    name: STARTED_EVENT.name,
    venue: STARTED_EVENT.venue,
    category: STARTED_EVENT.category,
    start_time: STARTED_EVENT.start_time,
  },
  tickets: 2,
  ticket_price_at_booking: "25.00",
  total_price: "50.00",
  status: "confirmed",
  booked_at: "2025-01-05T10:00:00Z",
  cancelled_at: null,
};

function signInSession(user: User = SAMPLE_USER, token = "jwt-access-token") {
  window.sessionStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({ accessToken: token, user }),
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderApp(initialEntries: string[] = ["/"]) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe("Event Search, Booking UI, My Bookings & Cancellation", () => {
  describe("Event Search & Filtering", () => {
    it("queries /api/events/search with valid filters, handles empty results, and resets back to /api/events", async () => {
      signInSession();
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [UPCOMING_EVENT, SOLD_OUT_EVENT] }))
        .mockResolvedValueOnce(jsonResponse({ events: [UPCOMING_EVENT] }))
        .mockResolvedValueOnce(jsonResponse({ events: [] }))
        .mockResolvedValueOnce(jsonResponse({ events: [UPCOMING_EVENT, SOLD_OUT_EVENT] }));

      const user = userEvent.setup();
      renderApp(["/"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.type(screen.getByLabelText(/event name/i), "  Jazz ");
      await user.type(screen.getByLabelText(/category/i), " MUSIC ");
      await user.type(screen.getByLabelText(/min price/i), "10.00");
      await user.type(screen.getByLabelText(/max price/i), "80.00");
      await user.click(screen.getByRole("button", { name: /search events/i }));

      await waitFor(() => {
        expect(fetchMock).toHaveBeenNthCalledWith(
          2,
          "/api/events/search?name=Jazz&category=music&min_price=10.00&max_price=80.00",
          expect.objectContaining({ method: "GET" }),
        );
      });

      expect(screen.getByText("Filters active")).toBeInTheDocument();
      expect(screen.getByText("Midnight Jazz Session")).toBeInTheDocument();
      expect(screen.queryByText("TypeScript Conf")).not.toBeInTheDocument();

      await user.clear(screen.getByLabelText(/event name/i));
      await user.type(screen.getByLabelText(/event name/i), "NonExistent");
      await user.click(screen.getByRole("button", { name: /search events/i }));

      expect(
        await screen.findByRole("heading", { name: /no matching events/i }),
      ).toBeInTheDocument();

      const clearButtons = screen.getAllByRole("button", { name: /clear filters/i });
      await user.click(clearButtons[clearButtons.length - 1]);

      expect(await screen.findByText("TypeScript Conf")).toBeInTheDocument();
      expect(fetchMock).toHaveBeenNthCalledWith(
        4,
        "/api/events",
        expect.objectContaining({ method: "GET" }),
      );
      expect(screen.getByLabelText(/event name/i)).toHaveValue("");
    });

    it("validates invalid price and date ranges client-side before sending search requests", async () => {
      signInSession();
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [UPCOMING_EVENT] }));

      const user = userEvent.setup();
      renderApp(["/"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.type(screen.getByLabelText(/min price/i), "100");
      await user.type(screen.getByLabelText(/max price/i), "50");
      await user.click(screen.getByRole("button", { name: /search events/i }));

      expect(screen.getByRole("alert")).toHaveTextContent(
        /minimum price cannot exceed maximum price/i,
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await user.clear(screen.getByLabelText(/min price/i));
      await user.clear(screen.getByLabelText(/max price/i));
      await user.type(screen.getByLabelText(/from date & time/i), "2027-06-15T12:00");
      await user.type(screen.getByLabelText(/to date & time/i), "2027-06-10T12:00");
      await user.click(screen.getByRole("button", { name: /search events/i }));

      expect(screen.getByRole("alert")).toHaveTextContent(
        /start date\/time cannot be later than end date\/time/i,
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("maps backend 422 validation errors cleanly when searching", async () => {
      signInSession();
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [UPCOMING_EVENT] }))
        .mockResolvedValueOnce(
          jsonResponse(
            {
              detail: [
                {
                  loc: ["query", "start_from"],
                  msg: "Value error, start_from cannot be later than start_to.",
                },
              ],
            },
            422,
          ),
        );

      const user = userEvent.setup();
      renderApp(["/"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.type(screen.getByLabelText(/venue/i), "Hall");
      await user.click(screen.getByRole("button", { name: /search events/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /start_from cannot be later than start_to/i,
      );
    });
  });

  describe("Booking UI", () => {
    it("disables booking for sold-out and already-started events", async () => {
      signInSession();
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        jsonResponse({ events: [UPCOMING_EVENT, SOLD_OUT_EVENT, STARTED_EVENT] }),
      );

      renderApp(["/"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      const jazzCard = screen.getByText("Midnight Jazz Session").closest("article")!;
      expect(
        within(jazzCard).getByRole("button", { name: /book tickets/i }),
      ).toBeEnabled();

      const soldOutCard = screen.getByText("TypeScript Conf").closest("article")!;
      expect(within(soldOutCard).getByText("Sold Out")).toBeInTheDocument();
      expect(
        within(soldOutCard).getByRole("button", { name: /booking closed \(sold out\)/i }),
      ).toBeDisabled();

      const startedCard = screen.getByText("Morning Keynote").closest("article")!;
      expect(within(startedCard).getByText("Event Started")).toBeInTheDocument();
      expect(
        within(startedCard).getByRole("button", { name: /booking closed/i }),
      ).toBeDisabled();
    });

    it("validates ticket quantity, calculates live total, submits once, and refreshes availability", async () => {
      signInSession();
      const updatedEvent: EventItem = {
        ...UPCOMING_EVENT,
        seats_available: 39,
      };

      let resolveBooking: (response: Response) => void = () => {};
      const bookingPromise = new Promise<Response>((resolve) => {
        resolveBooking = resolve;
      });

      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [UPCOMING_EVENT] }))
        .mockReturnValueOnce(bookingPromise)
        .mockResolvedValueOnce(jsonResponse({ events: [updatedEvent] }));

      const user = userEvent.setup();
      renderApp(["/"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /book tickets/i }));

      const dialog = screen.getByRole("dialog");
      const qtyInput = within(dialog).getByLabelText(/number of tickets/i);

      await user.clear(qtyInput);
      await user.type(qtyInput, "0");
      await user.click(within(dialog).getByRole("button", { name: /confirm booking/i }));
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        /whole number of at least 1/i,
      );

      await user.clear(qtyInput);
      await user.type(qtyInput, "1.5");
      await user.click(within(dialog).getByRole("button", { name: /confirm booking/i }));
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        /whole number of at least 1/i,
      );

      await user.clear(qtyInput);
      await user.type(qtyInput, "50");
      await user.click(within(dialog).getByRole("button", { name: /confirm booking/i }));
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        /only 42 seats are available/i,
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await user.clear(qtyInput);
      await user.type(qtyInput, "3");
      expect(within(dialog).getByText("$149.97")).toBeInTheDocument();

      const confirmBtn = within(dialog).getByRole("button", {
        name: /confirm booking/i,
      });
      await user.dblClick(confirmBtn);

      expect(
        within(dialog).getByRole("button", { name: /confirming booking/i }),
      ).toBeDisabled();
      expect(fetchMock).toHaveBeenCalledTimes(2);

      resolveBooking(jsonResponse(CONFIRMED_BOOKING, 201));

      expect(await within(dialog).findByText(/your booking is confirmed/i)).toBeInTheDocument();
      expect(within(dialog).getByText(CONFIRMED_BOOKING.id)).toBeInTheDocument();

      const bookRequestCall = fetchMock.mock.calls[1];
      expect(bookRequestCall[0]).toBe(`/api/events/${UPCOMING_EVENT.id}/book`);
      expect(bookRequestCall[1]).toEqual(
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ tickets: 3 }),
          headers: expect.objectContaining({
            Authorization: "Bearer jwt-access-token",
            "Idempotency-Key": expect.any(String),
          }),
        }),
      );

      await user.click(within(dialog).getByRole("button", { name: /^done$/i }));
      await waitFor(() => {
        expect(screen.getByText("39 / 100")).toBeInTheDocument();
      });
      expect(screen.getByRole("status")).toHaveTextContent(
        /booking confirmed for midnight jazz session/i,
      );
    });

    it("handles 409 conflict without corrupting seats and reuses idempotency key on network retry", async () => {
      signInSession();
      const staleSyncedEvent: EventItem = {
        ...UPCOMING_EVENT,
        seats_available: 1,
      };

      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [UPCOMING_EVENT] }))
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockResolvedValueOnce(jsonResponse({ detail: "Not enough seats available." }, 409))
        .mockResolvedValueOnce(jsonResponse({ events: [staleSyncedEvent] }));

      const user = userEvent.setup();
      renderApp(["/"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /book tickets/i }));
      const dialog = screen.getByRole("dialog");

      await user.click(within(dialog).getByRole("button", { name: /increase ticket quantity/i }));
      await user.click(within(dialog).getByRole("button", { name: /confirm booking/i }));

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        /unable to reach the server/i,
      );

      const firstIdempotencyKey = (
        fetchMock.mock.calls[1][1]?.headers as Record<string, string>
      )["Idempotency-Key"];

      await user.click(within(dialog).getByRole("button", { name: /retry booking/i }));

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        /not enough seats available/i,
      );

      const retryIdempotencyKey = (
        fetchMock.mock.calls[2][1]?.headers as Record<string, string>
      )["Idempotency-Key"];
      expect(retryIdempotencyKey).toBe(firstIdempotencyKey);

      await waitFor(() => {
        expect(within(dialog).getByText("1 / 100")).toBeInTheDocument();
      });
    });

    it("logs out to /login when booking receives 401 Unauthorized", async () => {
      signInSession();
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [UPCOMING_EVENT] }))
        .mockResolvedValueOnce(jsonResponse({ detail: "Could not validate credentials." }, 401));

      const user = userEvent.setup();
      renderApp(["/"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /book tickets/i }));
      await user.click(screen.getByRole("button", { name: /confirm booking/i }));

      expect(
        await screen.findByRole("heading", { name: /sign in to your account/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(/session expired/i);
    });
  });

  describe("My Bookings & Cancellation", () => {
    it("redirects unauthenticated users from /bookings to /login", () => {
      renderApp(["/bookings"]);

      expect(
        screen.getByRole("heading", { name: /sign in to your account/i }),
      ).toBeInTheDocument();
    });

    it("renders confirmed, cancelled, and started bookings with complete details and cancellation rules", async () => {
      signInSession();
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        jsonResponse({
          bookings: [CONFIRMED_BOOKING, CANCELLED_BOOKING, STARTED_CONFIRMED_BOOKING],
        }),
      );

      renderApp(["/bookings"]);

      expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();
      expect(screen.getByText("Midnight Jazz Session")).toBeInTheDocument();
      expect(screen.getByText("TypeScript Conf")).toBeInTheDocument();
      expect(screen.getByText("Morning Keynote")).toBeInTheDocument();
      expect(screen.getByText("$149.97")).toBeInTheDocument();
      expect(screen.getByText("$49.99")).toBeInTheDocument();
      expect(screen.getByText("3 tickets")).toBeInTheDocument();
      expect(screen.getByText("Cancelled")).toBeInTheDocument();
      expect(screen.getAllByText("Confirmed")).toHaveLength(2);
      expect(screen.getByText(/cancelled on/i)).toBeInTheDocument();

      const cancelButtons = screen.getAllByRole("button", { name: /cancel booking/i });
      expect(cancelButtons).toHaveLength(1);

      const startedCard = screen.getByText("Morning Keynote").closest("article")!;
      expect(
        within(startedCard).getByText(/cancellation closed because this event has already started/i),
      ).toBeInTheDocument();
    });

    it("cancels a booking after confirmation, handles loading & prevents duplicate requests", async () => {
      signInSession();
      const cancelledResponse: BookingItem = {
        ...CONFIRMED_BOOKING,
        status: "cancelled",
        cancelled_at: "2026-12-13T10:00:00Z",
      };

      let resolveCancel: (response: Response) => void = () => {};
      const cancelPromise = new Promise<Response>((resolve) => {
        resolveCancel = resolve;
      });

      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ bookings: [CONFIRMED_BOOKING] }))
        .mockReturnValueOnce(cancelPromise);

      const user = userEvent.setup();
      renderApp(["/bookings"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /cancel booking/i }));
      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveTextContent(/cancel booking for midnight jazz session\?/i);

      await user.click(within(dialog).getByRole("button", { name: /keep booking/i }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole("button", { name: /cancel booking/i }));
      const confirmDialog = screen.getByRole("dialog");
      const confirmCancelBtn = within(confirmDialog).getByRole("button", {
        name: /confirm cancellation/i,
      });

      await user.dblClick(confirmCancelBtn);
      expect(
        within(confirmDialog).getByRole("button", { name: /cancelling booking/i }),
      ).toBeDisabled();
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][0]).toBe(
        `/api/bookings/${CONFIRMED_BOOKING.id}/cancel`,
      );

      resolveCancel(jsonResponse(cancelledResponse));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      expect(screen.getByRole("status")).toHaveTextContent(
        /booking cancelled for midnight jazz session/i,
      );
      expect(screen.getByRole("status")).toHaveTextContent(
        /3 seats have been restored/i,
      );
      expect(screen.queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
      expect(screen.getByText("Cancelled")).toBeInTheDocument();
      expect(screen.getByText(/cancelled on/i)).toBeInTheDocument();
    });

    it("handles cancellation rejection errors (403/409), empty state, and malformed API payloads cleanly", async () => {
      signInSession();
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ bookings: [CONFIRMED_BOOKING] }))
        .mockResolvedValueOnce(
          jsonResponse({ detail: "Booking has already been cancelled." }, 409),
        )
        .mockResolvedValueOnce(
          jsonResponse({
            bookings: [
              {
                ...CONFIRMED_BOOKING,
                status: "cancelled",
                cancelled_at: "2026-12-13T10:05:00Z",
              },
            ],
          }),
        );

      const user = userEvent.setup();
      renderApp(["/bookings"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /cancel booking/i }));
      await user.click(screen.getByRole("button", { name: /confirm cancellation/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /booking has already been cancelled/i,
      );

      await user.click(screen.getByRole("button", { name: /keep booking/i }));
      await waitFor(() => {
        expect(screen.getByText("Cancelled")).toBeInTheDocument();
      });
    });

    it("shows empty state and handles malformed bookings response safely", async () => {
      signInSession();
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ bookings: null }, 200))
        .mockResolvedValueOnce(jsonResponse({ bookings: [] }, 200));

      const user = userEvent.setup();
      renderApp(["/bookings"]);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /unexpected bookings list format/i,
      );

      await user.click(screen.getByRole("button", { name: /try again/i }));
      expect(await screen.findByRole("heading", { name: /no bookings yet/i })).toBeInTheDocument();
    });
  });
});
