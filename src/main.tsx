import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { App, QuizAccountContext } from "./App";
import { AuthGate } from "./AuthGate";
import "./theme.css";

// Keep private cached responses inside the current authenticated account.
function AccountWorkspace({ accountId }: { accountId: string }) {
  const [queryClient] = useState(() => new QueryClient());
  return <QueryClientProvider client={queryClient}>
    <QuizAccountContext.Provider value={accountId}><App /></QuizAccountContext.Provider>
  </QueryClientProvider>;
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthGate>
      {(session) => <AccountWorkspace key={session.user.id} accountId={session.user.id} />}
    </AuthGate>
  </StrictMode>,
);
