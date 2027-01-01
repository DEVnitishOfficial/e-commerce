const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";
/** One broken page can fail many times. The first few errors tell the story. */
const MAX_REPORTS = 5;

type Report = { message: string; stack?: string };

/** What is worth reporting. Undefined for errors that are not ours. */
export function toReport(error: unknown): Report | undefined {
  const { message, stack } = error instanceof Error ? error : { message: String(error), stack: "" };
  // Browsers say only this about code from another website.
  if (!message || message === "Script error.") return undefined;
  if (/(chrome|moz|safari-web)-extension:/.test(stack ?? "")) return undefined;
  // The API said no, or could not be reached. The page already explains that to the customer.
  if (error instanceof Error && error.name === "ApiError") return undefined;
  return { message: message.slice(0, 500), ...(stack && { stack: stack.slice(0, 4000) }) };
}

/** Sends errors in the customer's browser to the API, which writes them into its log. */
export function watchErrors() {
  const seen = new Set<string>();
  const send = (error: unknown) => {
    const report = toReport(error);
    if (!report || seen.has(report.message) || seen.size >= MAX_REPORTS) return;
    seen.add(report.message);
    fetch(new URL("/api/client-errors", API_URL), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...report, page: location.pathname.slice(0, 300) }),
      // Also arrives when the customer leaves the page now.
      keepalive: true,
    }).catch(() => undefined);
  };
  addEventListener("error", ({ error, message }) => send(error ?? message));
  addEventListener("unhandledrejection", ({ reason }) => send(reason));
}
