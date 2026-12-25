// Pure waitlist validation helpers. DB writes + rate-limit counts live in
// api/actions.ts (service role only); nothing here exposes the list.
export const WAITLIST_SOURCES = ["landing", "quota", "direct"] as const;
export type WaitlistSource = (typeof WAITLIST_SOURCES)[number];

export function normalizeWaitlistEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length < 5 || email.length > 254) return null;
  // Pragmatic RFC-ish check: one @, dotted domain, no spaces/controls.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  const [local, domain] = email.split("@");
  if (!local || local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return null;
  if (!domain || domain.startsWith("-") || domain.endsWith("-") || domain.includes("..")) return null;
  return email;
}

export function waitlistSource(raw: unknown): WaitlistSource {
  return WAITLIST_SOURCES.includes(raw as WaitlistSource) ? (raw as WaitlistSource) : "direct";
}

/** UTM campaign tags: short slugs only. Anything else is dropped (null),
 * never an error — a bad tag must not block a waitlist sign-up. */
export const WAITLIST_UTM_MAX_LENGTH = 100;
export function sanitizeUtmValue(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  if (!value || value.length > WAITLIST_UTM_MAX_LENGTH) return null;
  if (!/^[\p{L}\p{N}._~%+\- ]+$/u.test(value)) return null;
  return value;
}

export type WaitlistUtm = { utm_source: string | null; utm_medium: string | null; utm_campaign: string | null };
export function waitlistUtm(args: Record<string, unknown>): WaitlistUtm {
  return {
    utm_source: sanitizeUtmValue(args.utm_source),
    utm_medium: sanitizeUtmValue(args.utm_medium),
    utm_campaign: sanitizeUtmValue(args.utm_campaign),
  };
}

/** Row inserted for a new waitlist entry: email, where it came from
 * (source + UTM tags), hashed IP for abuse limits, and the sign-up
 * timestamp. No queue position is stored or shown. */
export function waitlistEntry(args: Record<string, unknown>, email: string, ipHash: string | null, now = new Date()) {
  return {
    email,
    source: waitlistSource(args.source),
    ...waitlistUtm(args),
    ip_hash: ipHash,
    created_at: now.toISOString(),
  };
}

/** Basic abuse limits (env-tunable in actions.ts). */
export function waitlistLimits(env: Record<string, string | undefined> = process.env) {
  const num = (v: string | undefined, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  };
  return {
    perIpPerHour: num(env.WAITLIST_PER_IP_PER_HOUR, 5),
    globalPerHour: num(env.WAITLIST_GLOBAL_PER_HOUR, 200),
  };
}
