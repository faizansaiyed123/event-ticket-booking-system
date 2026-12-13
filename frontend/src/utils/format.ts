import type { EventItem } from "../types/event";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  const normalized = email.trim();
  if (!normalized) {
    return "Email is required.";
  }
  if (!EMAIL_PATTERN.test(normalized)) {
    return "Please enter a valid email address.";
  }
  return null;
}

export function validateRegistrationPassword(
  password: string,
  confirmPassword: string,
): string | null {
  if (!password.trim()) {
    return "Password is required.";
  }
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (password.length > 128) {
    return "Password must be 128 characters or fewer.";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must include at least one letter and one number.";
  }
  if (password !== confirmPassword) {
    return "Passwords do not match.";
  }
  return null;
}

export function formatEventDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatTicketPrice(price: string | number): string {
  const numeric = typeof price === "number" ? price : Number(price);
  if (!Number.isFinite(numeric)) {
    return String(price);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

export interface EventAvailability {
  label: string;
  tone: "available" | "low" | "sold_out";
}

export function getEventAvailability(event: EventItem): EventAvailability {
  if (event.seats_available <= 0) {
    return { label: "Sold Out", tone: "sold_out" };
  }
  if (event.seats_available <= 10) {
    return { label: "Limited Seats", tone: "low" };
  }
  return { label: "Available", tone: "available" };
}
