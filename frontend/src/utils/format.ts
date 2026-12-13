import type { BookingItem } from "../types/booking";
import type { EventItem } from "../types/event";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DECIMAL_PRICE_PATTERN = /^\d+(?:\.\d{1,2})?$/;
export const MAX_BOOKING_TICKETS = 2_147_483_647;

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

export interface EventCalendarStamp {
  month: string;
  day: string;
  time: string;
}

export function getEventCalendarStamp(isoString: string): EventCalendarStamp | null {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return {
    month: new Intl.DateTimeFormat("en-US", { month: "short" })
      .format(date)
      .toUpperCase(),
    day: new Intl.DateTimeFormat("en-US", { day: "2-digit" }).format(date),
    time: new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(date),
  };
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

export function calculateExpectedTotal(
  unitPrice: string | number,
  quantity: number,
): string {
  const priceNumber = typeof unitPrice === "number" ? unitPrice : Number(unitPrice);
  if (!Number.isFinite(priceNumber) || !Number.isInteger(quantity) || quantity < 0) {
    return formatTicketPrice(0);
  }
  const cents = Math.round(priceNumber * 100);
  return formatTicketPrice((cents * quantity) / 100);
}

export function hasEventStarted(startTimeIso: string, nowMs = Date.now()): boolean {
  const startMs = Date.parse(startTimeIso);
  if (Number.isNaN(startMs)) {
    return false;
  }
  return startMs <= nowMs;
}

export function isEventBookable(event: EventItem, nowMs = Date.now()): boolean {
  return event.seats_available > 0 && !hasEventStarted(event.start_time, nowMs);
}

export function isBookingCancellable(booking: BookingItem, nowMs = Date.now()): boolean {
  return (
    booking.status === "confirmed" &&
    !hasEventStarted(booking.event.start_time, nowMs)
  );
}

export interface EventAvailability {
  label: string;
  tone: "available" | "low" | "sold_out" | "started";
}

export function getEventAvailability(
  event: EventItem,
  nowMs = Date.now(),
): EventAvailability {
  if (hasEventStarted(event.start_time, nowMs)) {
    return { label: "Event Started", tone: "started" };
  }
  if (event.seats_available <= 0) {
    return { label: "Sold Out", tone: "sold_out" };
  }
  if (event.seats_available <= 10) {
    return { label: "Limited Seats", tone: "low" };
  }
  return { label: "Available", tone: "available" };
}

export function validateTicketQuantity(
  rawValue: string,
  seatsAvailable: number,
): { quantity: number | null; error: string | null } {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { quantity: null, error: "Please enter the number of tickets." };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      quantity: null,
      error: "Ticket quantity must be a whole number of at least 1.",
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return {
      quantity: null,
      error: "Ticket quantity must be a whole number of at least 1.",
    };
  }
  if (parsed > MAX_BOOKING_TICKETS) {
    return {
      quantity: null,
      error: "Ticket quantity exceeds the maximum allowed limit.",
    };
  }
  if (seatsAvailable <= 0) {
    return {
      quantity: null,
      error: "This event is sold out.",
    };
  }
  if (parsed > seatsAvailable) {
    return {
      quantity: null,
      error: `Only ${seatsAvailable} ${seatsAvailable === 1 ? "seat is" : "seats are"} available.`,
    };
  }
  return { quantity: parsed, error: null };
}

export function isValidPriceInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  return DECIMAL_PRICE_PATTERN.test(trimmed);
}

export function parseLocalDateTimeToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}

export function formatIsoToLocalDateTimeInput(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function validatePositiveWholeNumber(
  rawValue: string,
  fieldLabel: string,
): { value: number | null; error: string | null } {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { value: null, error: `${fieldLabel} is required.` };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      value: null,
      error: `${fieldLabel} must be a whole number of at least 1.`,
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return {
      value: null,
      error: `${fieldLabel} must be a whole number of at least 1.`,
    };
  }
  if (parsed > MAX_BOOKING_TICKETS) {
    return {
      value: null,
      error: `${fieldLabel} exceeds the maximum allowed limit.`,
    };
  }
  return { value: parsed, error: null };
}
