import { describe, expect, it } from "vitest";
import { isPasswordRecoveryUrl, passwordRecoveryError } from "../src/lib/passwordRecovery";

describe("password recovery link detection", () => {
  it("detects a Supabase recovery fragment", () => {
    expect(isPasswordRecoveryUrl("#access_token=abc&refresh_token=def&type=recovery", "")).toBe(true);
  });

  it("does not treat normal hash routes or OAuth returns as recovery", () => {
    expect(isPasswordRecoveryUrl("#/chat/41", "")).toBe(false);
    expect(isPasswordRecoveryUrl("#access_token=abc&token_type=bearer&type=signup", "")).toBe(false);
    expect(isPasswordRecoveryUrl("", "?password-reset=1")).toBe(false);
  });

  it("reads expired-link errors from the fragment", () => {
    expect(
      passwordRecoveryError("#error=access_denied&error_description=Email+link+is+invalid+or+has+expired", ""),
    ).toBe("Email link is invalid or has expired");
    expect(passwordRecoveryError("#/chat/41", "")).toBe("");
  });
});
