import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";
import type { User } from "../types/auth";
import type { EventItem } from "../types/event";

function renderApp(initialEntries: string[] = ["/"]) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SAMPLE_USER: User = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "alice@example.com",
  role: "user",
  is_active: true,
  created_at: "2026-12-12T10:00:00Z",
};

const SAMPLE_EVENTS: EventItem[] = [
  {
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
  },
  {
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
  },
];

describe("Step 9 User Auth & Upcoming Events SPA", () => {
  it("renders the public homepage at / with slider, capabilities, mobile menu, and footer without auth links", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = userEvent.setup();
    renderApp(["/"]);

    expect(
      screen.getByRole("heading", { name: /discover live events\. reserve your seats with confidence\./i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Discover upcoming events")).toBeInTheDocument();
    expect(screen.getByText("Reserve seats accurately")).toBeInTheDocument();
    expect(screen.getByText("Manage your passes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in to book tickets/i })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /create an account/i })).toHaveAttribute("href", "/register");
    expect(fetchSpy).not.toHaveBeenCalled();

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).queryByRole("link", { name: /sign in/i })).not.toBeInTheDocument();
    expect(within(footer).queryByRole("link", { name: /register/i })).not.toBeInTheDocument();

    const menuButton = screen.getByRole("button", { name: /open menu/i });
    await user.click(menuButton);
    expect(screen.getByRole("button", { name: /close menu/i })).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("button", { name: /next slide/i }));
    expect(screen.getByText(/conferences, workshops, and keynote halls/i)).toBeInTheDocument();
  });

  it("toggles password visibility with the monkey-eye control on login and register", async () => {
    const user = userEvent.setup();
    renderApp(["/login"]);

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe("password");
    const toggleBtn = screen.getByRole("button", { name: /show input text/i });
    expect(toggleBtn.querySelector("[data-monkey-state]")?.getAttribute("data-monkey-state")).toBe("hidden");

    await user.click(toggleBtn);
    expect(passwordInput.type).toBe("text");
    expect(
      screen.getByRole("button", { name: /hide input text/i })
        .querySelector("[data-monkey-state]")
        ?.getAttribute("data-monkey-state"),
    ).toBe("visible");
  });

  it("validates registration fields client-side before sending requests", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = userEvent.setup();
    renderApp(["/register"]);

    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "StrongPass1");
    await user.type(screen.getByLabelText(/confirm password/i), "MismatchPass1");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/passwords do not match/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("registers a user, navigates to /login, and displays backend errors on conflict", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ detail: "An account with this email already exists." }, 409))
      .mockResolvedValueOnce(jsonResponse({ user: SAMPLE_USER }, 201));

    const user = userEvent.setup();
    renderApp(["/register"]);

    await user.type(screen.getByLabelText(/email address/i), "  Alice@Example.COM ");
    await user.type(screen.getByLabelText(/^password$/i), "StrongPass1");
    await user.type(screen.getByLabelText(/confirm password/i), "StrongPass1");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /an account with this email already exists/i,
    );

    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      /account created successfully\. please sign in\./i,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "alice@example.com",
          password: "StrongPass1",
          confirm_password: "StrongPass1",
        }),
      }),
    );
  });

  it("shows generic invalid credentials error on failed login", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ detail: "Invalid email or password." }, 401),
    );
    const user = userEvent.setup();
    renderApp(["/login"]);

    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "WrongPass1");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/invalid email or password/i);
    expect(screen.getByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
  });

  it("logs in, loads upcoming events on /, and clears auth state on logout", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: "jwt-access-token",
          token_type: "bearer",
          expires_in: 900,
          session_id: "44444444-4444-4444-4444-444444444444",
          user: SAMPLE_USER,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ events: SAMPLE_EVENTS }));

    const user = userEvent.setup();
    renderApp(["/login"]);

    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "StrongPass1");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("heading", { name: /upcoming events/i })).toBeInTheDocument();
    expect(await screen.findByText("Midnight Jazz Session")).toBeInTheDocument();
    expect(screen.getByText("Blue Note Hall")).toBeInTheDocument();
    expect(screen.getByText("$49.99")).toBeInTheDocument();
    expect(screen.getByText("42 / 100")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText("TypeScript Conf")).toBeInTheDocument();
    expect(screen.getByText("Sold Out")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/events",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-access-token",
        }),
      }),
    );

    await user.click(screen.getByRole("button", { name: /log out/i }));

    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
    expect(window.sessionStorage.getItem("event_ticket_booking_auth")).toBeNull();
  });

  it("shows loading, error retry, and empty states on Home", async () => {
    window.sessionStorage.setItem(
      "event_ticket_booking_auth",
      JSON.stringify({ accessToken: "jwt-access-token", user: SAMPLE_USER }),
    );

    let resolveFirstFetch: (value: Response) => void = () => {};
    const firstFetchPromise = new Promise<Response>((resolve) => {
      resolveFirstFetch = resolve;
    });

    vi.spyOn(globalThis, "fetch")
      .mockReturnValueOnce(firstFetchPromise)
      .mockResolvedValueOnce(jsonResponse({ events: [] }));

    const user = userEvent.setup();
    renderApp(["/"]);

    expect(screen.getByRole("status", { name: /loading upcoming events/i })).toBeInTheDocument();

    resolveFirstFetch(jsonResponse({ detail: "Temporary service error" }, 500));

    expect(await screen.findByRole("alert")).toHaveTextContent(/temporary service error/i);

    await user.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByRole("heading", { name: /no upcoming events/i })).toBeInTheDocument();
  });

  it("clears auth and redirects to /login when Home receives 401", async () => {
    window.sessionStorage.setItem(
      "event_ticket_booking_auth",
      JSON.stringify({ accessToken: "expired-token", user: SAMPLE_USER }),
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ detail: "Could not validate credentials." }, 401),
    );

    renderApp(["/"]);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("status")).toHaveTextContent(/session expired/i);
    expect(window.sessionStorage.getItem("event_ticket_booking_auth")).toBeNull();
  });

  it("surfaces network failure cleanly on Home when fetch rejects", async () => {
    window.sessionStorage.setItem(
      "event_ticket_booking_auth",
      JSON.stringify({ accessToken: "jwt-access-token", user: SAMPLE_USER }),
    );
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("Failed to fetch"));

    renderApp(["/"]);

    expect(await screen.findByRole("alert")).toHaveTextContent(/unable to reach the server/i);
  });

  it("toggles the authenticated mobile navigation menu and exposes navigation links", async () => {
    window.sessionStorage.setItem(
      "event_ticket_booking_auth",
      JSON.stringify({ accessToken: "jwt-access-token", user: SAMPLE_USER }),
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(jsonResponse({ events: [] }));

    const user = userEvent.setup();
    renderApp(["/"]);

    expect(await screen.findByRole("heading", { name: /no upcoming events/i })).toBeInTheDocument();

    const openMenuBtn = screen.getByRole("button", { name: /open navigation menu/i });
    await user.click(openMenuBtn);

    const mobileDrawer = document.getElementById("authenticated-mobile-menu");
    expect(mobileDrawer).not.toBeNull();
    expect(within(mobileDrawer!).getByRole("link", { name: /upcoming events/i })).toBeInTheDocument();
    expect(within(mobileDrawer!).getByRole("link", { name: /my bookings/i })).toBeInTheDocument();
    expect(within(mobileDrawer!).getByRole("button", { name: /log out/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /close navigation menu/i }));
    expect(document.getElementById("authenticated-mobile-menu")).toBeNull();
  });
});
