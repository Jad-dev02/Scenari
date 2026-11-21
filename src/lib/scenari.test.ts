import { describe, expect, it } from "vitest";
import {
  currentMonthlyUsage,
  filenameFor,
  parseCsv,
  remainingConversions,
  validateInput,
} from "./scenari";

describe("Scenari conversion rules", () => {
  it("allows three guest conversions and blocks the fourth", () => {
    expect(remainingConversions(0, false)).toBe(3);
    expect(remainingConversions(2, false)).toBe(1);
    expect(remainingConversions(3, false)).toBe(0);
  });
  it("allows five free account conversions per month", () => {
    expect(remainingConversions(0, true)).toBe(5);
    expect(remainingConversions(4, true)).toBe(1);
    expect(remainingConversions(5, true)).toBe(0);
  });
  it("resets displayed account usage at the UTC month boundary", () => {
    expect(currentMonthlyUsage(5, "2026-11-01", new Date("2026-12-01T00:00:00Z"))).toBe(0);
    expect(currentMonthlyUsage(5, "2026-11-01", new Date("2026-11-30T23:59:59Z"))).toBe(5);
  });
  it("rejects empty and whitespace-only input", () => {
    expect(validateInput("")).not.toBeNull();
    expect(validateInput(" \n\t")).not.toBeNull();
  });
  it("accepts exactly 12000 characters and rejects 12001", () => {
    expect(validateInput("a".repeat(12000))).toBeNull();
    expect(validateInput("a".repeat(12001))).not.toBeNull();
  });
  it("parses CSV matrices including quoted commas and multiline cells", () => {
    expect(parseCsv('Scenario,Expected\n"Sign in, valid","Workspace\nopens"')).toBe(
      "Test case 1\nScenario: Sign in, valid\nExpected: Workspace\nopens",
    );
  });
  it("rejects mismatched CSV rows", () => {
    expect(() => parseCsv("Scenario,Expected\nOnly one")).toThrow();
  });
  it("downloads the requested scaffold format", () => {
    expect(filenameFor("playwright")).toBe("test_scenarios.py");
    expect(filenameFor("gherkin")).toBe("scenarios.feature");
  });
});

describe("TypeScript format filenames", () => {
  it("uses spec and cy extensions", () => {
    expect(filenameFor("playwright_ts")).toBe("test_scenarios.spec.ts");
    expect(filenameFor("cypress")).toBe("test_scenarios.cy.ts");
  });
});

import { countStories as count } from "@/lib/scenari";
describe("countStories", () => {
  it("treats one story as one", () => expect(count("As a user, I want to sign in\n1. Works")).toBe(1));
  it("counts two As a blocks", () => expect(count("As a user, I want A\n\nAs an admin, I want B")).toBe(2));
  it("counts --- separated stories", () => expect(count("Story one\n---\nStory two")).toBe(2));
});
