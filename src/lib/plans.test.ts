import { describe, expect, it } from "vitest";
import { isPaidPlan } from "./plans";
describe("paid plans", () => {
  it("pro is unlimited", () => expect(isPaidPlan("pro")).toBe(true));
  it("team is unlimited", () => expect(isPaidPlan("team")).toBe(true));
  it("free is limited", () => expect(isPaidPlan("free")).toBe(false));
});
