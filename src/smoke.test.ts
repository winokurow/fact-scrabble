import { describe, expect, it } from "vitest";
import { App } from "./ui/App";

describe("scaffold", () => {
  it("exposes the application component", () => {
    expect(typeof App).toBe("function");
  });
});
