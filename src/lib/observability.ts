// Sentry-ready observability. No DSN = no network, no bundle cost beyond
// this file: @sentry/react is dynamically imported (code-split) only when
// VITE_SENTRY_DSN is set in Vercel env. Never put a real DSN in git.
type SentryModule = typeof import("@sentry/react");

let sentry: SentryModule | null = null;
let started = false;

export function initObservability(): void {
  if (started) return;
  started = true;
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  window.addEventListener("error", (e) => captureError(e.error ?? e.message, { source: "window.onerror" }));
  window.addEventListener("unhandledrejection", (e) => captureError(e.reason, { source: "unhandledrejection" }));
  if (!dsn) return;
  void import("@sentry/react")
    .then((mod) => {
      sentry = mod;
      mod.init({
        dsn,
        environment: import.meta.env.MODE,
        tracesSampleRate: 0.1,
        // Privacy: strip request bodies so chat/file text never leaves.
        beforeSend(event) {
          if (event.request) delete event.request.data;
          return event;
        },
      });
    })
    .catch(() => {
      /* observability must never break the app */
    });
}

export function captureError(error: unknown, context: Record<string, unknown> = {}): void {
  // Always visible in the browser console / Vercel client logs.
  console.error("[twigora]", error, context);
  try {
    sentry?.captureException(error, { extra: context });
  } catch {
    /* ignore */
  }
}
