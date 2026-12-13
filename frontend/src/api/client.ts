const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");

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

function formatValidationError(item: FastApiValidationErrorItem): string | null {
  if (typeof item.msg !== "string" || !item.msg.trim()) {
    return null;
  }
  const cleanMessage = item.msg.replace(/^Value error,\s*/i, "");
  if (Array.isArray(item.loc) && item.loc.length > 0) {
    const field = String(item.loc[item.loc.length - 1]).replace(/_/g, " ");
    if (field !== "body") {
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
        return messages[0];
      }
    }
  }

  return `Request failed with status ${status}.`;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  accessToken?: string | null;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { method = "GET", body, accessToken, signal } = options;
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "include",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(
      0,
      "Unable to reach the server. Please check your connection and try again.",
      error,
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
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
