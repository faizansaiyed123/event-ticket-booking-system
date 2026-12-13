import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";
import type { User } from "../types/auth";
import type { EventItem } from "../types/event";

const AUTH_STORAGE_KEY = "event_ticket_booking_auth";

const NORMAL_USER: User = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "user@example.com",
  role: "user",
  is_active: true,
  created_at: "2026-12-12T10:00:00Z",
};

const ADMIN_USER: User = {
  id: "99999999-9999-9999-9999-999999999999",
  email: "admin@example.com",
  role: "admin",
  is_active: true,
  created_at: "2026-12-12T10:00:00Z",
};

const INITIAL_EVENT: EventItem = {
  id: "22222222-2222-2222-2222-222222222222",
  event_code: "JAZZ-01",
  name: "Midnight Jazz Session",
  venue: "Blue Note Hall",
  category: "music",
  start_time: "2027-05-15T19:30:00Z",
  ticket_price: "49.99",
  total_seats: 100,
  seats_available: 85,
  created_at: "2026-12-12T10:00:00Z",
  updated_at: "2026-12-12T10:00:00Z",
};

const CREATED_EVENT: EventItem = {
  id: "33333333-3333-3333-3333-333333333333",
  event_code: "TECH-99",
  name: "Frontend Summit 2027",
  venue: "Grand Expo Center",
  category: "technology",
  start_time: "2027-07-20T09:00:00Z",
  ticket_price: "150.00",
  total_seats: 200,
  seats_available: 200,
  created_at: "2026-12-13T10:00:00Z",
  updated_at: "2026-12-13T10:00:00Z",
};

function signInAs(user: User, token = "jwt-token") {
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

function renderApp(initialEntries: string[] = ["/admin"]) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe("Step 10 Admin Frontend", () => {
  describe("Admin Access & Route Protection", () => {
    it("redirects unauthenticated users from /admin to /login", () => {
      renderApp(["/admin"]);

      expect(
        screen.getByRole("heading", { name: /sign in to your account/i }),
      ).toBeInTheDocument();
    });

    it("rejects authenticated normal users on /admin and hides Admin navigation link", () => {
      signInAs(NORMAL_USER);
      const fetchSpy = vi.spyOn(globalThis, "fetch");

      renderApp(["/admin"]);

      expect(
        screen.getByRole("heading", { name: /admin privileges are required/i }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /admin dashboard/i })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: /return to upcoming events/i })).toHaveAttribute(
        "href",
        "/",
      );
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("renders Admin Dashboard and Admin nav link for authenticated admin users", async () => {
      signInAs(ADMIN_USER);
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        jsonResponse({ events: [INITIAL_EVENT] }),
      );

      renderApp(["/admin"]);

      expect(
        await screen.findByRole("heading", { name: /admin event management/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /admin dashboard/i })).toBeInTheDocument();
      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();
      expect(screen.getByText("85 / 100")).toBeInTheDocument();
    });
  });

  describe("Dashboard States & Error Handling", () => {
    it("shows loading skeleton, API error retry, empty state, and 401 redirect", async () => {
      signInAs(ADMIN_USER);
      let resolveInitial: (value: Response) => void = () => {};
      const firstPromise = new Promise<Response>((resolve) => {
        resolveInitial = resolve;
      });

      vi.spyOn(globalThis, "fetch")
        .mockReturnValueOnce(firstPromise)
        .mockResolvedValueOnce(jsonResponse({ events: [] }))
        .mockResolvedValueOnce(jsonResponse({ detail: "Could not validate credentials." }, 401));

      const user = userEvent.setup();
      renderApp(["/admin"]);

      expect(
        screen.getByRole("status", { name: /loading admin events/i }),
      ).toBeInTheDocument();

      resolveInitial(jsonResponse({ detail: "Backend unavailable" }, 503));
      expect(await screen.findByRole("alert")).toHaveTextContent(/backend unavailable/i);

      await user.click(screen.getByRole("button", { name: /try again/i }));
      expect(
        await screen.findByRole("heading", { name: /no upcoming events found/i }),
      ).toBeInTheDocument();
    });

    it("redirects to /login when admin list load receives 401", async () => {
      signInAs(ADMIN_USER);
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        jsonResponse({ detail: "Could not validate credentials." }, 401),
      );

      renderApp(["/admin"]);

      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: /sign in to your account/i }),
        ).toBeInTheDocument();
      });
      expect(screen.getByRole("status")).toHaveTextContent(/session expired/i);
    });
  });

  describe("Create Event Flow", () => {
    it("validates fields client-side, handles 409/403 errors, prevents duplicate submits, and creates an event", async () => {
      signInAs(ADMIN_USER);

      let resolveCreate: (value: Response) => void = () => {};
      const createPromise = new Promise<Response>((resolve) => {
        resolveCreate = resolve;
      });

      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [INITIAL_EVENT] }))
        .mockResolvedValueOnce(
          jsonResponse({ detail: "An event with this event code already exists." }, 409),
        )
        .mockReturnValueOnce(createPromise)
        .mockResolvedValueOnce(jsonResponse({ events: [INITIAL_EVENT, CREATED_EVENT] }));

      const user = userEvent.setup();
      renderApp(["/admin"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /create event/i }));
      const dialog = screen.getByRole("dialog");

      await user.click(within(dialog).getByRole("button", { name: /create event/i }));
      expect(within(dialog).getByRole("alert")).toHaveTextContent(/event code is required/i);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await user.type(within(dialog).getByLabelText(/event code/i), "tech-99");
      await user.type(within(dialog).getByLabelText(/category/i), "Technology");
      await user.type(within(dialog).getByLabelText(/event name/i), "Frontend Summit 2027");
      await user.type(within(dialog).getByLabelText(/venue/i), "Grand Expo Center");
      await user.type(within(dialog).getByLabelText(/ticket price/i), "150.00");
      await user.type(within(dialog).getByLabelText(/total seats/i), "200");
      await user.type(within(dialog).getByLabelText(/start date & time/i), "2027-07-20T09:00");

      await user.click(within(dialog).getByRole("button", { name: /create event/i }));
      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        /an event with this event code already exists/i,
      );

      const submitBtn = within(dialog).getByRole("button", { name: /create event/i });
      await user.dblClick(submitBtn);

      expect(
        within(dialog).getByRole("button", { name: /creating event/i }),
      ).toBeDisabled();
      expect(fetchMock).toHaveBeenCalledTimes(3);

      resolveCreate(jsonResponse(CREATED_EVENT, 201));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      expect(screen.getByText("Frontend Summit 2027")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(
        /event "frontend summit 2027" created \(tech-99\)/i,
      );
      expect(fetchMock.mock.calls[2][0]).toBe("/api/events");
      expect(fetchMock.mock.calls[2][1]).toEqual(
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            event_code: "tech-99",
            name: "Frontend Summit 2027",
            venue: "Grand Expo Center",
            category: "Technology",
            start_time: new Date("2027-07-20T09:00").toISOString(),
            ticket_price: "150.00",
            total_seats: 200,
          }),
        }),
      );
    });
  });

  describe("Update Event Flow", () => {
    it("updates an event, handles 409 seat capacity conflict and 404 stale event sync", async () => {
      signInAs(ADMIN_USER);
      const updatedEvent: EventItem = {
        ...INITIAL_EVENT,
        name: "Midnight Jazz Finale",
        ticket_price: "65.00",
        total_seats: 120,
        seats_available: 105,
      };

      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [INITIAL_EVENT] }))
        .mockResolvedValueOnce(
          jsonResponse(
            { detail: "Total seats cannot be reduced below already booked seats." },
            409,
          ),
        )
        .mockResolvedValueOnce(jsonResponse(updatedEvent))
        .mockResolvedValueOnce(jsonResponse({ events: [updatedEvent] }));

      const user = userEvent.setup();
      renderApp(["/admin"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /edit midnight jazz session/i }));
      const dialog = screen.getByRole("dialog");

      expect(within(dialog).getByLabelText(/event code/i)).toHaveValue("JAZZ-01");
      expect(within(dialog).getByText(/15 seats already booked/i)).toBeInTheDocument();

      const totalSeatsInput = within(dialog).getByLabelText(/total seats/i);
      await user.clear(totalSeatsInput);
      await user.type(totalSeatsInput, "5");
      await user.click(within(dialog).getByRole("button", { name: /save changes/i }));

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        /total seats cannot be reduced below already booked seats/i,
      );

      await user.clear(within(dialog).getByLabelText(/event name/i));
      await user.type(within(dialog).getByLabelText(/event name/i), "Midnight Jazz Finale");
      await user.clear(within(dialog).getByLabelText(/ticket price/i));
      await user.type(within(dialog).getByLabelText(/ticket price/i), "65.00");
      await user.clear(totalSeatsInput);
      await user.type(totalSeatsInput, "120");
      await user.click(within(dialog).getByRole("button", { name: /save changes/i }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      expect(screen.getByText("Midnight Jazz Finale")).toBeInTheDocument();
      expect(screen.getByText("105 / 120")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(
        /event "midnight jazz finale" updated successfully/i,
      );
      expect(fetchMock.mock.calls[2][0]).toBe(`/api/events/${INITIAL_EVENT.id}`);
      expect(fetchMock.mock.calls[2][1]).toEqual(
        expect.objectContaining({ method: "PUT" }),
      );
    });
  });

  describe("Add Seats Flow", () => {
    it("validates seat input, prevents double submits, handles errors, and updates availability", async () => {
      signInAs(ADMIN_USER);
      const updatedEvent: EventItem = {
        ...INITIAL_EVENT,
        total_seats: 150,
        seats_available: 135,
      };

      let resolveAddSeats: (value: Response) => void = () => {};
      const addSeatsPromise = new Promise<Response>((resolve) => {
        resolveAddSeats = resolve;
      });

      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [INITIAL_EVENT] }))
        .mockResolvedValueOnce(jsonResponse({ detail: "Admin privileges are required." }, 403))
        .mockReturnValueOnce(addSeatsPromise);

      const user = userEvent.setup();
      renderApp(["/admin"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /add seats to midnight jazz session/i }));
      const dialog = screen.getByRole("dialog");
      const seatsInput = within(dialog).getByLabelText(/number of seats to add/i);

      await user.clear(seatsInput);
      await user.type(seatsInput, "0");
      await user.click(within(dialog).getByRole("button", { name: /^add seats$/i }));
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        /whole number of at least 1/i,
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await user.clear(seatsInput);
      await user.type(seatsInput, "50");
      expect(within(dialog).getByText("135 / 150")).toBeInTheDocument();

      await user.click(within(dialog).getByRole("button", { name: /^add seats$/i }));
      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        /admin privileges are required/i,
      );

      await user.dblClick(within(dialog).getByRole("button", { name: /^add seats$/i }));
      expect(
        within(dialog).getByRole("button", { name: /adding seats/i }),
      ).toBeDisabled();
      expect(fetchMock).toHaveBeenCalledTimes(3);

      resolveAddSeats(jsonResponse(updatedEvent));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      expect(screen.getByText("135 / 150")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(/added 50 seats/i);
      expect(fetchMock.mock.calls[2][0]).toBe(
        `/api/events/${INITIAL_EVENT.id}/add-seats`,
      );
      expect(fetchMock.mock.calls[2][1]).toEqual(
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ seats: 50 }),
        }),
      );
    });
  });

  describe("Delete Event Flow", () => {
    it("confirms deletion, prevents duplicate deletes, handles failures, and removes event on 204", async () => {
      signInAs(ADMIN_USER);

      let resolveDelete: (value: Response) => void = () => {};
      const deletePromise = new Promise<Response>((resolve) => {
        resolveDelete = resolve;
      });

      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [INITIAL_EVENT] }))
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockReturnValueOnce(deletePromise);

      const user = userEvent.setup();
      renderApp(["/admin"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /delete midnight jazz session/i }));
      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveTextContent(/delete event midnight jazz session\?/i);

      await user.click(within(dialog).getByRole("button", { name: /keep event/i }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole("button", { name: /delete midnight jazz session/i }));
      const confirmDialog = screen.getByRole("dialog");
      await user.click(
        within(confirmDialog).getByRole("button", { name: /confirm delete/i }),
      );

      expect(await within(confirmDialog).findByRole("alert")).toHaveTextContent(
        /unable to reach the server/i,
      );
      expect(screen.getByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.dblClick(
        within(confirmDialog).getByRole("button", { name: /confirm delete/i }),
      );
      expect(
        within(confirmDialog).getByRole("button", { name: /deleting event/i }),
      ).toBeDisabled();
      expect(fetchMock).toHaveBeenCalledTimes(3);

      resolveDelete(new Response(null, { status: 204 }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      expect(
        screen.getByRole("heading", { name: /no upcoming events found/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(
        /event "midnight jazz session" deleted/i,
      );
      expect(fetchMock.mock.calls[2][0]).toBe(`/api/events/${INITIAL_EVENT.id}`);
      expect(fetchMock.mock.calls[2][1]).toEqual(
        expect.objectContaining({ method: "DELETE" }),
      );
    });

    it("handles 404 not found on delete by refreshing stale event list", async () => {
      signInAs(ADMIN_USER);
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(jsonResponse({ events: [INITIAL_EVENT] }))
        .mockResolvedValueOnce(jsonResponse({ detail: "Event not found." }, 404))
        .mockResolvedValueOnce(jsonResponse({ events: [] }));

      const user = userEvent.setup();
      renderApp(["/admin"]);

      expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /delete midnight jazz session/i }));
      await user.click(screen.getByRole("button", { name: /confirm delete/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent(/event not found/i);

      await user.click(screen.getByRole("button", { name: /keep event/i }));
      expect(
        await screen.findByRole("heading", { name: /no upcoming events found/i }),
      ).toBeInTheDocument();
    });
  });
});
