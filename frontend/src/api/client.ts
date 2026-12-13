const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

interface FastApiValidationErrorItem {
  msg?: unknown;
  loc?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function formatValidationField(loc: unknown[]): string | null {
  const meaningful = loc
    .map((part) => String(part))
    .filter((part) => !["body", "query", "path", "header"].includes(part));

  if (meaningful.length === 0) {
    return null;
  }

  return meaningful[meaningful.length - 1].replace(/_/g, " ");
}

function formatValidationError(item: FastApiValidationErrorItem): string | null {
  if (typeof item.msg !== "string" || !item.msg.trim()) {
    return null;
  }
  const cleanMessage = item.msg.replace(/^Value error,\s*/i, "").trim();
  if (Array.isArray(item.loc) && item.loc.length > 0) {
    const field = formatValidationField(item.loc);
    if (field) {
      return `${field}: ${cleanMessage}`;
    }
  }
  return cleanMessage;
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === "object" && "detail" in payload) {
    const detail = (payload as { detail: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail)) {
      const messages = detail
        .map((entry) =>
          entry && typeof entry === "object"
            ? formatValidationError(entry as FastApiValidationErrorItem)
            : null,
        )
        .filter((msg): msg is string => msg !== null);
      if (messages.length > 0) {
        return Array.from(new Set(messages)).join(" ");
      }
    }
  }

  return `Request failed with status ${status}.`;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  accessToken?: string | null;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    method = "GET",
    body,
    accessToken,
    headers: extraHeaders,
    signal,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
  } = options;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...extraHeaders,
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const controller = new AbortController();
  let didTimeout = false;

  const handleExternalAbort = () => {
    controller.abort(signal?.reason);
  };

  if (signal) {
    if (signal.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    signal.addEventListener("abort", handleExternalAbort, { once: true });
  }

  const timeoutId =
    timeoutMs > 0
      ? window.setTimeout(() => {
          didTimeout = true;
          controller.abort();
        }, timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "include",
      signal: controller.signal,
    });
  } catch (error) {
    if (didTimeout) {
      throw new ApiError(
        0,
        "The request timed out. Please check your connection and try again.",
        error,
      );
    }
    if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError")) {
      throw error instanceof DOMException ? error : new DOMException("Aborted", "AbortError");
    }
    throw new ApiError(
      0,
      "Unable to reach the server. Please check your connection and try again.",
      error,
    );
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
    if (signal) {
      signal.removeEventListener("abort", handleExternalAbort);
    }
  }

  const contentType = response.headers?.get?.("content-type") ?? "";
  let parsedBody: unknown = null;

  if (response.status !== 204 && contentType.includes("application/json")) {
    try {
      parsedBody = await response.json();
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      extractErrorMessage(parsedBody, response.status),
      parsedBody,
    );
  }

  return parsedBody as T;
}
