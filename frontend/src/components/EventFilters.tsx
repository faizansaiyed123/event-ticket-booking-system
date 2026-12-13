import { useId, useState, type FormEvent } from "react";

import type { EventSearchFilters } from "../types/event";
import { isValidPriceInput, parseLocalDateTimeToIso } from "../utils/format";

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
      className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Search & Filter Events
          </h2>
          {hasActiveSearch ? (
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              Filters active
            </span>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <label
              htmlFor="filter-name"
              className="block text-xs font-medium text-slate-700"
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
              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="filter-venue"
              className="block text-xs font-medium text-slate-700"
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
              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="filter-category"
              className="block text-xs font-medium text-slate-700"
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
              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <datalist id={categoryListId}>
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-2">
            <div className="min-w-0">
              <label
                htmlFor="filter-min-price"
                className="block text-xs font-medium text-slate-700"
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
                className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="filter-max-price"
                className="block text-xs font-medium text-slate-700"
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
                className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="min-w-0 sm:col-span-1 lg:col-span-2">
            <label
              htmlFor="filter-start-from"
              className="block text-xs font-medium text-slate-700"
            >
              From date & time
            </label>
            <input
              id="filter-start-from"
              type="datetime-local"
              value={values.startFrom}
              onChange={(e) => updateField("startFrom", e.target.value)}
              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="min-w-0 sm:col-span-1 lg:col-span-2">
            <label
              htmlFor="filter-start-to"
              className="block text-xs font-medium text-slate-700"
            >
              To date & time
            </label>
            <input
              id="filter-start-to"
              type="datetime-local"
              value={values.startTo}
              onChange={(e) => updateField("startTo", e.target.value)}
              className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        {validationError ? (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            {validationError}
          </div>
        ) : null}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSearching || (!hasAnyInput && !hasActiveSearch && !validationError)}
            className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear Filters
          </button>
          <button
            type="submit"
            disabled={isSearching}
            className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSearching ? "Searching..." : "Search Events"}
          </button>
        </div>
      </form>
    </section>
  );
}
