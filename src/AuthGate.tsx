import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "./supabase";
import bgImage from "./assets/background.webp";
import { Landing } from "./Landing";
import { RECOVERY_STORAGE_KEY, isPasswordRecoveryUrl, passwordRecoveryError } from "./lib/passwordRecovery";

// Login gate: Twigora beta is per-user, so nobody enters without an account.
// System labels stay English; user-created names are never translated.
// Synchronous hint from Supabase's stored session so a cold load paints
// the right first screen: no stored session -> landing immediately (no
// Loading flash); stored session -> brief loading, never a landing flash.
export function hasStoredSupabaseSession(storage: Pick<Storage, "length" | "key" | "getItem">): boolean {
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith("sb-") && k.endsWith("-auth-token") && storage.getItem(k)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function AuthGate({ children }: { children: (session: Session) => ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabaseConfigured);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  // Signed-out visitors see the landing page first; the login card opens
  // from its CTA. A reset link (recovery) skips the landing entirely.
  const [showAuth, setShowAuth] = useState(false);
  // A reset link creates a recovery session; it must land on the
  // set-new-password form, never straight inside the account. The flag is
  // kept in sessionStorage so a reload mid-reset cannot skip the form.
  const [recovery, setRecovery] = useState(
    () =>
      isPasswordRecoveryUrl(window.location.hash, window.location.search) ||
      sessionStorage.getItem(RECOVERY_STORAGE_KEY) === "1",
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (recovery) document.title = "Set a new password — Twigora";
    else if (!session && showAuth) document.title = "Sign in — Twigora";
  }, [recovery, session, showAuth]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    if (isPasswordRecoveryUrl(window.location.hash, window.location.search)) {
      sessionStorage.setItem(RECOVERY_STORAGE_KEY, "1");
      setRecovery(true);
    }
    const linkError = passwordRecoveryError(window.location.hash, window.location.search);
    if (linkError) setMsg(`${linkError}. Request a new reset link below.`);
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") {
        sessionStorage.setItem(RECOVERY_STORAGE_KEY, "1");
        setRecovery(true);
      }
      setSession(s);
    });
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
  if (!ready) {
    // Cold load: signed-out visitors get the landing page immediately;
    // only a stored session (or recovery / auth click) waits on Loading.
    if (!recovery && !showAuth && !hasStoredSupabaseSession(window.localStorage)) {
      return <Landing onGoogle={google} onSignIn={() => setShowAuth(true)} busy={busy} msg={msg} />;
    }
    return (
      <Shell>
        <p>Loading…</p>
      </Shell>
    );
  }
  if (recovery) {
    return (
      <Shell>
        <h1>🌿 twigora</h1>
        <p>Set a new password for your account.</p>
        {session ? (
          <>
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && saveNewPassword()}
              />
            </label>
            {msg && <p role="status">{msg}</p>}
            <button disabled={busy || newPassword.length < 6} onClick={saveNewPassword}>
              {busy ? "Please wait…" : "Save new password"}
            </button>
          </>
        ) : (
          <p role="status">{msg || "This reset link is invalid or has expired. Go back and request a new one."}</p>
        )}
        <button className="ghost" disabled={busy} onClick={cancelRecovery}>
          Back to sign in
        </button>
      </Shell>
    );
  }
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
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/?password-reset=1`,
    });
    setMsg(error ? error.message : "Password reset link sent — check your email inbox.");
    setBusy(false);
  }

  async function saveNewPassword() {
    if (!supabase) return;
    if (newPassword.length < 6) {
      setMsg("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg("Both passwords do not match. Type the same password twice.");
      return;
    }
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setMsg(error.message);
      setBusy(false);
      return;
    }
    // Password is saved in Supabase. Sign the recovery session out so the
    // user proves the new password by signing in with it.
    sessionStorage.removeItem(RECOVERY_STORAGE_KEY);
    await supabase.auth.signOut();
    setSession(null);
    setRecovery(false);
    setNewPassword("");
    setConfirmPassword("");
    setMode("in");
    setMsg("Password updated. Sign in with your new password.");
    setBusy(false);
  }

  async function cancelRecovery() {
    if (!supabase) return;
    setBusy(true);
    sessionStorage.removeItem(RECOVERY_STORAGE_KEY);
    await supabase.auth.signOut();
    setSession(null);
    setRecovery(false);
    setMsg("");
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

  if (!showAuth) {
    return <Landing onGoogle={google} onSignIn={() => setShowAuth(true)} busy={busy} msg={msg} />;
  }

  return (
    <Shell>
      <button className="ghost" onClick={() => setShowAuth(false)} style={{ justifySelf: "start", padding: 0 }}>
        ← Back
      </button>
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
