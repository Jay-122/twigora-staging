import { Component, type ErrorInfo, type ReactNode } from "react";
import { captureError } from "../lib/observability";

type Props = { children: ReactNode; label?: string };
type State = { failed: boolean };

/**
 * One crashed component must never white-screen the whole app.
 * Retry re-renders in place; Reload is the escape hatch. No spinner icon.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    captureError(error, { boundary: this.props.label ?? "app", componentStack: info.componentStack });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#0d0f0a] px-5 text-zinc-100">
        <section
          role="alert"
          className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-center"
        >
          <p aria-hidden="true" className="text-3xl">
            🌿
          </p>
          <h1 className="mt-3 text-xl font-extrabold">Kuch galat ho gaya</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Tumhara data safe hai. Ek baar phir try karo — phir bhi na chale toh page reload karo.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => this.setState({ failed: false })}
              className="rounded-full bg-lime-300 px-5 py-2.5 text-sm font-extrabold text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-300"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-bold text-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-300"
            >
              Reload page
            </button>
          </div>
        </section>
      </main>
    );
  }
}
