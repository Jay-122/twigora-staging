import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CONTACT_EMAIL, Landing } from "../src/Landing";

describe("Landing v2", () => {
  afterEach(cleanup);
  it("hero is a real app screenshot with honest alt + caption", () => {
    render(<Landing onGoogle={vi.fn()} onSignIn={vi.fn()} busy={false} msg="" />);
    const img = screen.getByAltText(/Screenshot of the Twigora app/);
    expect(img).toHaveAttribute("src", "/landing/app-sub-chat.webp");
    expect(img).toHaveAttribute("width", "1600");
    expect(img).toHaveAttribute("height", "1000");
    expect(screen.getByText(/The real Twigora app/)).toBeInTheDocument();
    expect(screen.getByAltText(/Screenshot of Twigora Roadmap mode/)).toBeInTheDocument();
  });

  it("free limit number in hero microcopy and FAQ, no unlimited promise", () => {
    const { container } = render(<Landing onGoogle={vi.fn()} onSignIn={vi.fn()} busy={false} msg="" />);
    expect(screen.getByText(/Free plan: up to 50 questions a day/)).toBeInTheDocument();
    expect(screen.getByText(/free plan includes up to 50 questions a day per account/)).toBeInTheDocument();
    expect(screen.getByText(/shared daily AI capacity/)).toBeInTheDocument();
    expect(container.textContent?.toLowerCase()).not.toContain("unlimited");
  });

  it("founder line, first name only, no invented proof", () => {
    const { container } = render(<Landing onGoogle={vi.fn()} onSignIn={vi.fn()} busy={false} msg="" />);
    expect(screen.getByText(/Built by Jay, a developer in Bengaluru, after his own study chats/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\d[\d,]*\+?\s*(users|students|downloads)/i);
  });

  it("contact section exists; no fake mailto while email undecided", () => {
    const { container } = render(<Landing onGoogle={vi.fn()} onSignIn={vi.fn()} busy={false} msg="" />);
    expect(screen.getByRole("heading", { name: "Contact" })).toBeInTheDocument();
    if (!CONTACT_EMAIL) {
      expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
      expect(screen.getByText(/public contact email is being set up/)).toBeInTheDocument();
    } else {
      expect(container.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
    }
  });

  it("sets landing browser title", () => {
    render(<Landing onGoogle={vi.fn()} onSignIn={vi.fn()} busy={false} msg="" />);
    expect(document.title).toBe("Twigora — Free AI study app for students");
  });
});
