import { describe, expect, it } from "vitest";
import { FALLBACK_ORIGIN, safeOrigin } from "./redirect-origin";
describe("safeOrigin", () => {
  it("accepts lovable.app", () => expect(safeOrigin("https://scenari.lovable.app")).toBe("https://scenari.lovable.app"));
  it("rejects localhost", () => expect(safeOrigin("http://localhost:8080")).toBe(FALLBACK_ORIGIN));
  it("rejects lookalike", () => expect(safeOrigin("https://evil.com/.lovable.app")).toBe(FALLBACK_ORIGIN));
  it("rejects lookalike host", () => expect(safeOrigin("https://lovable.app.evil.com")).toBe(FALLBACK_ORIGIN));
  it("accepts listed custom domain", () => expect(safeOrigin("https://scenari.dev", ["scenari.dev"])).toBe("https://scenari.dev"));
  it("falls back on missing", () => expect(safeOrigin(undefined)).toBe(FALLBACK_ORIGIN));
});
