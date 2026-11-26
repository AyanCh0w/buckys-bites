/** Bound requests without retrying writes, while honoring caller cancellation. */
export async function timedFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  fetcher: typeof fetch = fetch,
  timeoutMs = 15000,
): Promise<Response> {
  const controller = new AbortController();
  const original =
    init?.signal ??
    (typeof Request !== "undefined" && input instanceof Request
      ? input.signal
      : undefined);
  const abort = () => controller.abort();
  if (original?.aborted) abort();
  else original?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, timeoutMs);
  try {
    return await fetcher(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    original?.removeEventListener("abort", abort);
  }
}
