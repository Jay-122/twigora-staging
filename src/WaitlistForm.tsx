import { useEffect, useState } from "react";
import { CONTACT_EMAIL } from "./contact";

// One-tap waitlist capture. Posts to the public joinWaitlist server action;
// the list itself is never readable from the browser. No spinner/stop icon:
// button text changes while sending, per Twigora UI rules.
// Honest framing: there is no automatic email sending, so the confirmation
// promises no email and no queue position — capacity resets at midnight IST
// and spots are first-come.
export const WAITLIST_CONFIRMATION =
  "You're on the list. Today's free beta capacity is full and resets at midnight IST. Please try again after the reset — spots are limited and first-come.";
export const WAITLIST_ALREADY =
  "You're already on the list. Today's free beta capacity is full and resets at midnight IST. Please try again after the reset — spots are limited and first-come.";

/** UTM campaign tags from the page URL, so we know which post/link brought
 * the sign-up. Server re-validates length/characters before storing. */
export function utmFromSearch(search: string): Record<string, string> {
  const params = new URLSearchParams(search);
  const utm: Record<string, string> = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
    const value = params.get(key)?.trim().slice(0, 100);
    if (value) utm[key] = value;
  }
  return utm;
}
export function WaitlistForm({ source = "landing" }: { source?: "landing" | "quota" | "direct" }) {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot, humans never see/fill it
  const [state, setState] = useState<"idle" | "sending" | "done" | "already" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setState("error");
      setMsg("Enter a valid email address.");
      return;
    }
    setState("sending");
    setMsg("");
    try {
      const res = await fetch("/api/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "joinWaitlist",
          args: { email: value, source, website, ...utmFromSearch(window.location.search) },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not join the waitlist. Please try again.");
      if (data?.alreadyOnList) {
        setState("already");
        setMsg(WAITLIST_ALREADY);
      } else {
        setState("done");
        setMsg(WAITLIST_CONFIRMATION);
      }
    } catch (err) {
      setState("error");
      setMsg(err instanceof Error ? err.message : "Could not join the waitlist. Please try again.");
    }
  }

  if (state === "done" || state === "already") {
    return (
      <p role="status" className="tw-waitlist-done">
        ✓ {msg}
      </p>
    );
  }
  return (
    <form className="tw-waitlist-form" onSubmit={submit} noValidate>
      <label className="tw-waitlist-label" htmlFor={`waitlist-email-${source}`}>
        Email address
      </label>
      <div className="tw-waitlist-row">
        <input
          id={`waitlist-email-${source}`}
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={state === "sending"}
        />
        <button type="submit" disabled={state === "sending"}>
          {state === "sending" ? "Joining…" : "Join waitlist"}
        </button>
      </div>
      <p className="tw-waitlist-purpose">Only for Twigora capacity updates. No spam.</p>
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
      />
      {msg && (
        <p role="alert" className="tw-waitlist-error">
          {msg}
        </p>
      )}
      <p className="tw-waitlist-note">
        Joining does not reserve a spot — capacity resets at midnight IST and spots are first-come. Never sold. To
        remove your email, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </form>
  );
}

// Standalone public page (/waitlist) so the quota message inside the signed-in
// app can link to a working form too.
export function WaitlistPage() {
  useEffect(() => {
    document.title = "Join the waitlist — Twigora";
  }, []);
  return (
    <div className="tw-landing">
      <style>{WAITLIST_CSS}</style>
      <main className="tw-waitlist-page">
        <p className="tw-eyebrow">Free beta · limited daily capacity</p>
        <h1>Join the Twigora waitlist</h1>
        <p className="tw-sub">
          Today's free beta capacity is limited and resets at midnight IST. Leave your email for capacity updates —
          spots are first-come and joining does not reserve one, so please try again after the reset.
        </p>
        <WaitlistForm source="direct" />
        <p className="tw-note">
          <a href="/">← Back to Twigora</a>
        </p>
      </main>
    </div>
  );
}

export const WAITLIST_CSS = `
.tw-waitlist-form{position:relative;max-width:560px}
.tw-waitlist-label{display:block;font-weight:700;font-size:14px;margin:0 0 8px;color:#eef7c8}
.tw-waitlist-row{display:flex;gap:10px;flex-wrap:wrap}
.tw-waitlist-row input[type=email]{flex:1;min-width:min(260px,100%);background:rgba(255,251,235,.06);border:1px solid rgba(255,244,214,.28);border-radius:999px;padding:14px 20px;color:#fafafa;font:inherit;font-size:16px}
.tw-waitlist-row input[type=email]:focus{outline:2px solid #c6f135;outline-offset:2px}
.tw-waitlist-row button{background:#c6f135;color:#141a05;border:0;border-radius:999px;padding:14px 26px;font:inherit;font-size:16px;font-weight:800;cursor:pointer}
.tw-waitlist-row button:disabled{opacity:.55;cursor:wait}
.tw-waitlist-purpose{color:#c9c6b8;font-size:13.5px;line-height:1.6;margin:10px 0 0}
.tw-waitlist-note{color:#8a877d;font-size:13.5px;line-height:1.6;margin:8px 0 0}
.tw-waitlist-error{color:#fca5a5;margin:12px 0 0}
.tw-waitlist-done{color:#d8f78a;font-weight:700;font-size:16px;line-height:1.6}
.tw-waitlist-page{max-width:760px;margin:0 auto;padding:clamp(40px,8vw,90px) clamp(16px,4vw,44px)}
.tw-waitlist-page h1{font-size:clamp(32px,5vw,52px);line-height:1.08;letter-spacing:-.03em;margin:0 0 16px}
.tw-waitlist-page .tw-sub{margin:0 0 28px}
`;
