import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  normalizeWaitlistEmail,
  sanitizeUtmValue,
  waitlistEntry,
  waitlistLimits,
  waitlistSource,
  waitlistUtm,
} from "../api/waitlist";
import { utmFromSearch, WaitlistForm, WAITLIST_ALREADY, WAITLIST_CONFIRMATION } from "../src/WaitlistForm";

describe("waitlist validation", () => {
  it("normalizes valid email, rejects junk", () => {
    expect(normalizeWaitlistEmail("  Student@Example.COM ")).toBe("student@example.com");
    for (const bad of ["", "nope", "a@b", "a b@c.com", ".a@c.com", "a..b@c.com", "a@c..com", 42, null])
      expect(normalizeWaitlistEmail(bad)).toBeNull();
  });
  it("UTM tags: slug kept/lowercased, junk or over-length dropped, never an error", () => {
    expect(sanitizeUtmValue("  Reddit ")).toBe("reddit");
    expect(sanitizeUtmValue("launch-week_1")).toBe("launch-week_1");
    for (const bad of ["", "a/b", "x".repeat(101), "<script>", 42, null]) expect(sanitizeUtmValue(bad)).toBeNull();
    expect(waitlistUtm({ utm_source: "X", utm_medium: "post", utm_campaign: "a/b" })).toEqual({
      utm_source: "x",
      utm_medium: "post",
      utm_campaign: null,
    });
  });
  it("entry stores source + UTM + timestamp, no queue position", () => {
    const entry = waitlistEntry(
      { source: "quota", utm_source: "twigora", utm_medium: "quota_message", utm_campaign: "beta_capacity" },
      "a@example.com",
      "hash",
      new Date("2026-12-25T00:00:00Z"),
    );
    expect(entry).toEqual({
      email: "a@example.com",
      source: "quota",
      utm_source: "twigora",
      utm_medium: "quota_message",
      utm_campaign: "beta_capacity",
      ip_hash: "hash",
      created_at: "2026-12-25T00:00:00.000Z",
    });
    expect(entry).not.toHaveProperty("position");
  });
  it("source whitelist + limits defaults/env", () => {
    expect(waitlistSource("landing")).toBe("landing");
    expect(waitlistSource("evil")).toBe("direct");
    expect(waitlistLimits({})).toEqual({ perIpPerHour: 5, globalPerHour: 200 });
    expect(waitlistLimits({ WAITLIST_PER_IP_PER_HOUR: "2" }).perIpPerHour).toBe(2);
  });
});

describe("WaitlistForm", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  it("invalid email shows error, no request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<WaitlistForm source="landing" />);
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: "Join waitlist" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid email/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("valid email posts joinWaitlist and confirms", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, alreadyOnList: false }) }));
    vi.stubGlobal("fetch", fetchMock);
    render(<WaitlistForm source="landing" />);
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: "Student@Example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Join waitlist" }));
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(WAITLIST_CONFIRMATION);
    expect(status.textContent).not.toMatch(/email you|notify|#\d|position/i);
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body).toEqual({
      action: "joinWaitlist",
      args: { email: "student@example.com", source: "landing", website: "" },
    });
  });
  it("duplicate email gets friendly already-on-list", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, alreadyOnList: true }) })),
    );
    render(<WaitlistForm source="direct" />);
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: "a@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Join waitlist" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(WAITLIST_ALREADY));
  });
  it("purpose line under email + honest no-reserve note, delete via contact email", () => {
    render(<WaitlistForm source="landing" />);
    expect(screen.getByText("Only for Twigora capacity updates. No spam.")).toBeInTheDocument();
    expect(screen.getByText(/does not reserve a spot/)).toBeInTheDocument();
    expect(screen.getByText(/[Nn]ever sold/)).toBeInTheDocument();
  });
  it("UTM params from URL are sent with the sign-up", async () => {
    window.history.pushState({}, "", "/?utm_source=reddit&utm_medium=post&utm_campaign=launch-week&junk=1");
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, alreadyOnList: false }) }));
    vi.stubGlobal("fetch", fetchMock);
    render(<WaitlistForm source="landing" />);
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: "a@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Join waitlist" }));
    await screen.findByRole("status");
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body.args).toEqual({
      email: "a@example.com",
      source: "landing",
      website: "",
      utm_source: "reddit",
      utm_medium: "post",
      utm_campaign: "launch-week",
    });
    window.history.pushState({}, "", "/");
  });
  it("utmFromSearch keeps only utm keys, trims and caps length", () => {
    expect(utmFromSearch("?utm_source=%20x%20&utm_campaign=" + "y".repeat(150))).toEqual({
      utm_source: "x",
      utm_campaign: "y".repeat(100),
    });
    expect(utmFromSearch("")).toEqual({});
  });
});
