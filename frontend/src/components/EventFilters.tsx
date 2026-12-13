import { useId, useState, type FormEvent } from "react";

import type { EventSearchFilters } from "../types/event";
import { isValidPriceInput, parseLocalDateTimeToIso } from "../utils/format";
import { AlertBanner } from "./ui/AlertBanner";
import {
  DATETIME_INPUT_FIELD_CLASS,
  INPUT_FIELD_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  SURFACE_CARD_CLASS,
} from "./ui/uiClasses";

export interface EventFilterFormValues {
  name: string;
  venue: string;
  category: string;
  startFrom: string;
  startTo: string;
  minPrice: string;
  maxPrice: string;
}

export const EMPTY_EVENT_FILTER_VALUES: EventFilterFormValues = {
  name: "",
  venue: "",
  category: "",
  startFrom: "",
  startTo: "",
  minPrice: "",
  maxPrice: "",
};

interface EventFiltersProps {
  values: EventFilterFormValues;
  categories: string[];
  isSearching: boolean;
  hasActiveSearch: boolean;
  onChange: (nextValues: EventFilterFormValues) => void;
  onApply: (filters: EventSearchFilters) => void;
  onReset: () => void;
}

function validateAndBuildFilters(
  values: EventFilterFormValues,
): { filters: EventSearchFilters | null; error: string | null } {
  const minPriceTrimmed = values.minPrice.trim();
  const maxPriceTrimmed = values.maxPrice.trim();

  if (minPriceTrimmed && !isValidPriceInput(minPriceTrimmed)) {
    return {
      filters: null,
      error: "Minimum price must be a non-negative number with up to 2 decimal places.",
    };
  }
  if (maxPriceTrimmed && !isValidPriceInput(maxPriceTrimmed)) {
    return {
      filters: null,
      error: "Maximum price must be a non-negative number with up to 2 decimal places.",
    };
  }
  if (minPriceTrimmed && maxPriceTrimmed) {
    if (Number(minPriceTrimmed) > Number(maxPriceTrimmed)) {
      return {
        filters: null,
        error: "Minimum price cannot exceed maximum price.",
      };
    }
  }

  let startFromIso: string | undefined;
  let startToIso: string | undefined;

  if (values.startFrom.trim()) {
    const parsed = parseLocalDateTimeToIso(values.startFrom);
    if (!parsed) {
      return {
        filters: null,
        error: "Start date/time filter is not a valid date and time.",
      };
    }
    startFromIso = parsed;
  }

  if (values.startTo.trim()) {
    const parsed = parseLocalDateTimeToIso(values.startTo);
    if (!parsed) {
      return {
        filters: null,
        error: "End date/time filter is not a valid date and time.",
      };
    }
    startToIso = parsed;
  }

  if (startFromIso && startToIso && Date.parse(startFromIso) > Date.parse(startToIso)) {
    return {
      filters: null,
      error: "Start date/time cannot be later than end date/time.",
    };
  }

  const filters: EventSearchFilters = {};
  if (values.name.trim()) filters.name = values.name.trim();
  if (values.venue.trim()) filters.venue = values.venue.trim();
  if (values.category.trim()) filters.category = values.category.trim().toLowerCase();
  if (startFromIso) filters.start_from = startFromIso;
  if (startToIso) filters.start_to = startToIso;
  if (minPriceTrimmed) filters.min_price = minPriceTrimmed;
  if (maxPriceTrimmed) filters.max_price = maxPriceTrimmed;

  return { filters, error: null };
}

export function EventFilters({
  values,
  categories,
  isSearching,
  hasActiveSearch,
  onChange,
  onApply,
  onReset,
}: EventFiltersProps) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const categoryListId = useId();

  const hasAnyInput = Object.values(values).some((value) => value.trim().length > 0);

  function updateField<K extends keyof EventFilterFormValues>(
    field: K,
    value: EventFilterFormValues[K],
  ) {
    if (validationError) {
      setValidationError(null);
    }
    onChange({ ...values, [field]: value });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { filters, error } = validateAndBuildFilters(values);
    if (error || !filters) {
      setValidationError(error ?? "Please check your filter values.");
      return;
    }

    setValidationError(null);
    if (Object.keys(filters).length === 0) {
      onReset();
      return;
    }
    onApply(filters);
  }

  function handleReset() {
    setValidationError(null);
    onReset();
  }

  return (
    <section
      aria-label="Search and filter upcoming events"
      className={`${SURFACE_CARD_CLASS} mt-6 overflow-hidden p-4 sm:p-6`}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] pb-3.5">
          <div>
            <h2 className="text-sm font-bold tracking-[-0.01em] text-zinc-900">
              Search & Filter Events
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Narrow upcoming shows by name, venue, category, price, or schedule window.
            </p>
          </div>
          {hasActiveSearch ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF1ED] px-3 py-1 text-xs font-semibold text-[#9E3214] ring-1 ring-inset ring-[#D94E28]/25">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#D94E28]"
              />
              Filters active
            </span>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <label
              htmlFor="filter-name"
              className="block text-xs font-semibold tracking-wide text-zinc-700"
            >
              Event name
            </label>
            <input
              id="filter-name"
              type="text"
              maxLength={255}
              placeholder="e.g. Jazz, Summit"
              value={values.name}
              onChange={(e) => updateField("name", e.target.value)}
              className={INPUT_FIELD_CLASS}
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="filter-venue"
              className="block text-xs font-semibold tracking-wide text-zinc-700"
            >
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              maxLength={255}
              placeholder="e.g. Blue Note Hall"
              value={values.venue}
              onChange={(e) => updateField("venue", e.target.value)}
              className={INPUT_FIELD_CLASS}
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="filter-category"
              className="block text-xs font-semibold tracking-wide text-zinc-700"
            >
              Category
            </label>
            <input
              id="filter-category"
              type="text"
              maxLength={100}
              list={categoryListId}
              placeholder="e.g. music, technology"
              value={values.category}
              onChange={(e) => updateField("category", e.target.value)}
              className={INPUT_FIELD_CLASS}
            />
            <datalist id={categoryListId}>
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label
                htmlFor="filter-min-price"
                className="block text-xs font-semibold tracking-wide text-zinc-700"
              >
                Min price ($)
              </label>
              <input
                id="filter-min-price"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={values.minPrice}
                onChange={(e) => updateField("minPrice", e.target.value)}
                className={`${INPUT_FIELD_CLASS} tabular-nums`}
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="filter-max-price"
                className="block text-xs font-semibold tracking-wide text-zinc-700"
              >
                Max price ($)
              </label>
              <input
                id="filter-max-price"
                type="text"
                inputMode="decimal"
                placeholder="250.00"
                value={values.maxPrice}
                onChange={(e) => updateField("maxPrice", e.target.value)}
                className={`${INPUT_FIELD_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="min-w-0 sm:col-span-1 lg:col-span-2">
            <label
              htmlFor="filter-start-from"
              className="block text-xs font-semibold tracking-wide text-zinc-700"
            >
              From date & time
            </label>
            <input
              id="filter-start-from"
              type="datetime-local"
              value={values.startFrom}
              onChange={(e) => updateField("startFrom", e.target.value)}
              className={DATETIME_INPUT_FIELD_CLASS}
            />
          </div>

          <div className="min-w-0 sm:col-span-1 lg:col-span-2">
            <label
              htmlFor="filter-start-to"
              className="block text-xs font-semibold tracking-wide text-zinc-700"
            >
              To date & time
            </label>
            <input
              id="filter-start-to"
              type="datetime-local"
              value={values.startTo}
              onChange={(e) => updateField("startTo", e.target.value)}
              className={DATETIME_INPUT_FIELD_CLASS}
            />
          </div>
        </div>

        {validationError ? (
          <AlertBanner tone="error" className="mt-4">
            {validationError}
          </AlertBanner>
        ) : null}

        <div className="mt-5 flex flex-col-reverse gap-2.5 border-t border-[#EFECE6] pt-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSearching || (!hasAnyInput && !hasActiveSearch && !validationError)}
            className={SECONDARY_BUTTON_CLASS}
          >
            Clear Filters
          </button>
          <button
            type="submit"
            disabled={isSearching}
            className={PRIMARY_BUTTON_CLASS}
          >
            {isSearching ? "Searching..." : "Search Events"}
          </button>
        </div>
      </form>
    </section>
  );
}
