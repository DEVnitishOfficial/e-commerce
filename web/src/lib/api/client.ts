const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";
const TIMEOUT_MS = 10_000;
// Only our server has this, and it stays undefined in the browser. The API then allows it more requests,
// because it asks for all visitors.
const WEBSITE_KEY = process.env.WEBSITE_KEY;

type FieldError = { field: string; message: string };
type ApiBody<T> =
  | { success: true; message: string; data: T }
  | { success: false; message: string; errors?: FieldError[] };

/** Every failed request becomes this error. Status 0 means that the API could not be reached. */
export class ApiError extends Error {
  readonly status: number;
  readonly fields: FieldError[];

  constructor(status: number, message: string, fields: FieldError[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

/** What the customer reads about any error. */
export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Please try again.";

type Query = Record<string, string | number | undefined>;
export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Query;
  body?: unknown;
  /** Proves who the customer is. */
  token?: string;
  /** Sends and accepts the login cookie. Only the login routes need it. */
  withCookie?: boolean;
  /** The answer is a file, such as a PDF, and is given back as a Blob. */
  asFile?: boolean;
};

export type ApiOptions = Omit<RequestOptions, "token">;

/** Calls the API and returns the "data" part of its answer. */
export async function api<T>(
  path: string,
  { method = "GET", query = {}, body, token, withCookie, asFile }: RequestOptions = {},
): Promise<T> {
  const url = new URL(path, API_URL);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const unreachable = () =>
    new ApiError(0, "We could not reach the shop. Check your connection and try again.");
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(WEBSITE_KEY && { "X-Website-Key": WEBSITE_KEY }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      ...(withCookie && { credentials: "include" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw unreachable();
  }
  // A refusal is always JSON. The connection can also break while the file arrives.
  if (asFile && response.ok) {
    return (await response.blob().catch(() => Promise.reject(unreachable()))) as T;
  }

  const result = (await response.json().catch(() => null)) as ApiBody<T> | null;
  if (!result) throw new ApiError(response.status, "The shop sent an answer we could not read.");
  if (!result.success) throw new ApiError(response.status, result.message, result.errors);
  return result.data;
}
