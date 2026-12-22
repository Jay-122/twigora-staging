import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "../src/components/ErrorBoundary";

function Boom(): never {
  throw new Error("boom");
}

describe("ErrorBoundary", () => {
  it("crash shows retry screen, not white screen; retry recovers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let crash = true;
    const { rerender } = render(<ErrorBoundary>{crash ? <Boom /> : <p>App wapas aa gaya</p>}</ErrorBoundary>);
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload page" })).toBeInTheDocument();
    crash = false;
    rerender(<ErrorBoundary>{crash ? <Boom /> : <p>App wapas aa gaya</p>}</ErrorBoundary>);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("App wapas aa gaya")).toBeInTheDocument();
  });

  it("fallback screen has no axe violations", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
