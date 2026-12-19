import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

describe("RTL infrastructure", () => {
  it("mounts a simple React component", () => {
    const TestComponent = () => <div data-testid="hello">Hello World</div>;
    render(<TestComponent />);
    expect(screen.getByTestId("hello")).toBeInTheDocument();
    expect(screen.getByText("Hello World")).toBeInTheDocument();
  });

  it("simulates DOM interaction", () => {
    let clicked = false;
    const Button = ({ onClick }: { onClick: () => void }) => (
      <button data-testid="test-btn" onClick={onClick}>
        Click me
      </button>
    );
    render(<Button onClick={() => (clicked = true)} />);
    const btn = screen.getByTestId("test-btn");
    btn.click();
    expect(clicked).toBe(true);
  });
});
