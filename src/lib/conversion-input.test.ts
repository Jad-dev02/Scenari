import { describe, expect, it } from "vitest";
import { parseConversionInput } from "./conversion-input";
import { TARGET_FORMATS } from "./scenari";

describe("conversion request safeguards", () => {
  it("accepts 12,000 input characters and rejects 12,001 with status 400", () => {
    expect(parseConversionInput({ input: "a".repeat(12000), format: "playwright" }).input.length).toBe(12000);
    expect(() => parseConversionInput({ input: "a".repeat(12001), format: "playwright" })).toThrow(expect.objectContaining({ statusCode: 400 }));
  });
  it("accepts 4,000 DOM characters and rejects 4,001 with status 400", () => {
    expect(parseConversionInput({ input: "A story", format: "gherkin", domContext: "a".repeat(4000) }).domContext?.length).toBe(4000);
    expect(() => parseConversionInput({ input: "A story", format: "gherkin", domContext: "a".repeat(4001) })).toThrow(expect.objectContaining({ statusCode: 400 }));
  });
  it("allows exactly the seven supported formats", () => {
    for (const format of TARGET_FORMATS) expect(parseConversionInput({ input: "A story", format }).format).toBe(format);
    expect(() => parseConversionInput({ input: "A story", format: "shell" })).toThrow();
  });
  it("rejects injected user identities and privileged fields", () => {
    expect(() => parseConversionInput({ input: "A story", format: "gherkin", plan_tier: "team", userId: "another-user" })).toThrow();
  });
  it("rejects blank stories and unsafe base URLs", () => {
    expect(() => parseConversionInput({ input: " \n", format: "gherkin" })).toThrow();
    expect(() => parseConversionInput({ input: "A story", format: "gherkin", baseUrl: "javascript:alert(1)" })).toThrow();
    expect(() => parseConversionInput({ input: "A story", format: "gherkin", baseUrl: "https://user:password@example.com" })).toThrow();
  });
});