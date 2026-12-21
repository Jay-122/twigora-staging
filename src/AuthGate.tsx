import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "./supabase";
import bgImage from "./assets/background.webp";

// Login gate: Twigora beta is per-user, so nobody enters without an account.
// System labels stay English; user-created names are never translated.
export function AuthGate({ children }: { children: (session: Session) => ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabaseConfigured);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabaseConfigured) {
    return (
      <Shell>
        <h1>🌿 twigora</h1>
        <p>
          Setup pending: add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel Environment Variables, then
          redeploy. See README.
        </p>
      </Shell>
    );
  }
  if (!ready)
    return (
      <Shell>
        <p>Loading…</p>
      </Shell>
    );
  if (session) return <>{children(session)}</>;

  async function google() {
    if (!supabase) return;
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      setMsg(error.message);
      setBusy(false);
    }
  }

  async function forgot() {
    if (!supabase || !email.trim()) {
      setMsg("Enter your email above first, then tap Forgot password.");
      return;
    }
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    setMsg(error ? error.message : "Password reset link sent — check your email inbox.");
    setBusy(false);
  }

  async function submit() {
    if (!supabase) return;
    setBusy(true);
    setMsg("");
    try {
      const { error } =
        mode === "up"
          ? await supabase.auth.signUp({
              email: email.trim(),
              password,
              options: { data: { display_name: name.trim(), full_name: name.trim() } },
            })
          : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMsg(error.message);
      else if (mode === "up") setMsg("Account created. If email confirmation is on, check your inbox, then sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <h1>🌿 twigora</h1>
      <p>Sub-chat branches, projects your AI remembers, and roadmap learning.</p>
      <button className="google" disabled={busy} onClick={google}>
        <span aria-hidden="true" style={{ fontWeight: 800 }}>
          G
        </span>{" "}
        Continue with Google
      </button>
      <div
        aria-hidden="true"
        style={{ display: "flex", alignItems: "center", gap: 12, color: "#aba698", fontSize: 12 }}
      >
        <span style={{ flex: 1, height: 1, background: "rgba(255,244,214,.14)" }} />
        or
        <span style={{ flex: 1, height: 1, background: "rgba(255,244,214,.14)" }} />
      </div>
      {mode === "up" && (
        <label>
          Your name
          <input
            type="text"
            autoComplete="name"
            placeholder="e.g. Priya Sharma"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      )}
      <label>
        Email
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Password
        <input
          type="password"
          autoComplete={mode === "up" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
      </label>
      {msg && <p role="status">{msg}</p>}
      <button
        disabled={busy || !email || password.length < 6 || (mode === "up" && name.trim().length < 2)}
        onClick={submit}
      >
        {busy ? "Please wait…" : mode === "up" ? "Create account" : "Sign in"}
      </button>
      {mode === "in" && (
        <button className="ghost" disabled={busy} onClick={forgot}>
          Forgot password?
        </button>
      )}
      <button className="ghost" onClick={() => setMode(mode === "up" ? "in" : "up")}>
        {mode === "up" ? "Already have an account? Sign in" : "New here? Create account"}
      </button>
      <nav aria-label="Policy pages" style={{ display: "flex", justifyContent: "center", gap: 16, fontSize: 13 }}>
        <a href="/privacy" style={{ color: "#aba698" }}>
          Privacy
        </a>
        <a href="/terms" style={{ color: "#aba698" }}>
          Terms
        </a>
        <a href="/refund" style={{ color: "#aba698" }}>
          Refunds
        </a>
        <a href="/help" style={{ color: "#aba698" }}>
          Help
        </a>
      </nav>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 20,
        background: `linear-gradient(rgba(10,9,6,.55),rgba(10,9,6,.82)), url(${bgImage}) center/cover`,
        color: "#fafafa",
        fontFamily: "Sora, system-ui, sans-serif",
      }}
    >
      <style>{`
        .tw-auth{display:grid;gap:14px;width:min(400px,100%);background:rgba(25,23,18,.88);
          border:1px solid rgba(255,244,214,.14);border-radius:20px;padding:28px;backdrop-filter:blur(10px)}
        .tw-auth h1{font-size:32px;margin:0}.tw-auth p{color:#aba698;margin:0;line-height:1.5}
        .tw-auth label{display:grid;gap:6px;font-size:13px;color:#aba698}
        .tw-auth input{background:#23211a;border:1px solid rgba(255,244,214,.14);border-radius:12px;
          padding:12px;color:#fafafa;font:inherit}
        .tw-auth button{background:#c6f135;color:#0a1403;border:0;border-radius:12px;padding:12px;
          font:inherit;font-weight:700;cursor:pointer}
        .tw-auth button:disabled{opacity:.5}.tw-auth button.ghost{background:transparent;color:#d8f78a;font-weight:600}
        .tw-auth button.google{background:#fafafa;color:#171717;display:flex;align-items:center;justify-content:center;gap:10px}
      `}</style>
      <div className="tw-auth">{children}</div>
    </div>
  );
}
