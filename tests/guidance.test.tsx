import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Landing } from "../src/Landing";
import { LegalPageView, type LegalPage } from "../src/LegalPages";
import { CONTACT_EMAIL } from "../src/contact";
import { FREE_BETA_LINE, FREE_QUESTIONS_PER_DAY } from "../src/beta";
import { hasStoredSupabaseSession } from "../src/AuthGate";

describe("guidance batch 24 Dec", () => {
  afterEach(cleanup);
  it("contact email spelling exact, one constant", () => {
    expect(CONTACT_EMAIL).toBe("twigaroox@gmail.com");
  });
  it("landing: beta badge, Google-or-email clarity, honest scarcity line", () => {
    const { container } = render(<Landing onGoogle={vi.fn()} onSignIn={vi.fn()} busy={false} msg="" />);
    expect(screen.getAllByText("Beta").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole("button", { name: /Continue with email/ }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Continue with Google or email/).length).toBeGreaterThanOrEqual(1);
    expect(container.textContent).toContain(FREE_BETA_LINE);
    expect(FREE_BETA_LINE).toContain(`up to ${FREE_QUESTIONS_PER_DAY} questions/day per user while capacity lasts`);
    expect(container.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
    expect(container.textContent).not.toMatch(/being set up|support@twigora|reply within/i);
  });
  it.each(["privacy", "terms", "refund", "help"] as LegalPage[])("%s page shows contact mailto", (page) => {
    const { container } = render(<LegalPageView page={page} />);
    expect(container.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
    expect(container.textContent).toContain(CONTACT_EMAIL);
    expect(container.textContent).not.toMatch(/being set up|will be published|support@twigora/i);
  });
  it("privacy names Groq only, file limits, immediate delete", () => {
    const { container } = render(<LegalPageView page="privacy" />);
    const text = container.textContent ?? "";
    expect(text).toMatch(/AI provider is Groq\./);
    expect(text).not.toMatch(/Gemini/);
    expect(text).toMatch(/up to 3 files at a time: TXT, Markdown, CSV, JSON or a text-based PDF, each under 10 MB/);
    expect(text).toMatch(/60,000 characters per file, 90,000 characters across attachments/);
    expect(text).toMatch(/project you can upload one TXT, Markdown, CSV or JSON file at a time/);
    expect(text).toMatch(/deletes your sign-in account right away/);
    expect(text).toMatch(/school, college, exam preparation and coding/);
  });

  it("copy-fix: file truth, help limits, deletion right away, Google-or-email", () => {
    const landing = render(<Landing onGoogle={vi.fn()} onSignIn={vi.fn()} busy={false} msg="" />);
    const lt = landing.container.textContent ?? "";
    expect(screen.getAllByRole("button", { name: /Continue with email/ })).toHaveLength(2);
    expect(lt).toMatch(/up to 3 files at a time, each under 10 MB: TXT, Markdown, CSV, JSON or a text-based PDF/);
    expect(lt).toMatch(/Word documents and images cannot be attached/);
    expect(lt).not.toMatch(/PDF, Word|Word, text and images/);
    cleanup();
    const help = render(<LegalPageView page="help" />);
    const ht = help.container.textContent ?? "";
    expect(ht).toMatch(/up to 3 files at a time, each under 10 MB/);
    expect(ht).toMatch(/60,000 characters per file, 90,000 across attachments/);
    expect(ht).toMatch(/deletes your account and your data in Twigora's live database right away/);
    expect(ht).toMatch(/Continue with Google or email/);
    expect(ht).not.toMatch(/Google sign-in is the easiest/);
  });
  it("refund page labelled for future paid plans", () => {
    render(<LegalPageView page="refund" />);
    expect(screen.getByRole("heading", { name: /Refund Policy \(for future paid plans\)/ })).toBeInTheDocument();
    expect(screen.getByText(/free during beta and paid plans are not live yet/)).toBeInTheDocument();
  });
  it("cold-load session hint: stored sb token detected, empty storage not", () => {
    const fake = (entries: Record<string, string>) => ({
      length: Object.keys(entries).length,
      key: (i: number) => Object.keys(entries)[i] ?? null,
      getItem: (k: string) => entries[k] ?? null,
    });
    expect(hasStoredSupabaseSession(fake({ "sb-abc-auth-token": "{}" }))).toBe(true);
    expect(hasStoredSupabaseSession(fake({}))).toBe(false);
    expect(hasStoredSupabaseSession(fake({ other: "x" }))).toBe(false);
  });
});
