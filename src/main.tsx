import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { AccountEmailContext, App, DisplayNameContext, QuizAccountContext } from "./App";
import { AuthGate } from "./AuthGate";
import { LegalPageView, legalPageFromPath } from "./LegalPages";
import { WaitlistPage } from "./WaitlistForm";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { initObservability } from "./lib/observability";
import "./theme.css";

initObservability();

// Keep private cached responses inside the current authenticated account.
function AccountWorkspace({
  accountId,
  displayName,
  email,
}: {
  accountId: string;
  displayName: string;
  email: string;
}) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <QuizAccountContext.Provider value={accountId}>
        <DisplayNameContext.Provider value={displayName}>
          <AccountEmailContext.Provider value={email}>
            <App />
          </AccountEmailContext.Provider>
        </DisplayNameContext.Provider>
      </QuizAccountContext.Provider>
    </QueryClientProvider>
  );
}
// /privacy, /terms and /refund are public: they render before the login
// gate so anyone (including payment reviewers) can read them signed out.
const legalPage = legalPageFromPath(window.location.pathname);
const isWaitlist = window.location.pathname.replace(/\/+$/, "") === "/waitlist";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary label="app">
      {isWaitlist ? (
        <WaitlistPage />
      ) : legalPage ? (
        <LegalPageView page={legalPage} />
      ) : (
        <AuthGate>
          {(session) => {
            const meta = session.user.user_metadata ?? {};
            const displayName =
              String(meta.display_name || meta.full_name || meta.name || "").trim() ||
              (session.user.email ? session.user.email.split("@")[0] : "");
            return (
              <AccountWorkspace
                key={session.user.id}
                accountId={session.user.id}
                displayName={displayName}
                email={session.user.email ?? ""}
              />
            );
          }}
        </AuthGate>
      )}
    </ErrorBoundary>
  </StrictMode>,
);
