import { describe, it, expect } from "vitest";

describe("infrastructure", () => {
  it("vitest is running", () => {
    expect(1 + 1).toBe(2);
  });

  it("jsdom environment is available", () => {
    expect(document).toBeDefined();
    expect(window).toBeDefined();
  });
});
