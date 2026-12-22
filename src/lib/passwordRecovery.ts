// Supabase password-reset links land back on the app with a recovery
// session in the URL fragment (#access_token=…&type=recovery). That session
// must NOT open the account directly: it only authorizes setting a new
// password via supabase.auth.updateUser({ password }).
export const RECOVERY_STORAGE_KEY = "twigora-password-recovery";

function paramsFrom(hash: string, search: string): URLSearchParams {
  const merged = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const fragment = hash.startsWith("#") ? hash.slice(1) : hash;
  // Hash-routed paths (#/chat/1) are not auth fragments; only key=value pairs count.
  if (fragment.includes("=")) {
    for (const [key, value] of new URLSearchParams(fragment)) merged.set(key, value);
  }
  return merged;
}

export function isPasswordRecoveryUrl(hash: string, search: string): boolean {
  return paramsFrom(hash, search).get("type") === "recovery";
}

export function passwordRecoveryError(hash: string, search: string): string {
  const params = paramsFrom(hash, search);
  const description = params.get("error_description") || params.get("error") || "";
  return description.replace(/\+/g, " ").trim();
}
