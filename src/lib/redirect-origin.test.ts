import { describe, expect, it } from "vitest";
import { FALLBACK_ORIGIN, safeOrigin } from "./redirect-origin";
describe("safeOrigin", () => {
  it("accepts the published app", () => expect(safeOrigin("https://pixel-perfect-replay-35098.lovable.app")).toBe("https://pixel-perfect-replay-35098.lovable.app"));
  it("accepts this project's preview", () => expect(safeOrigin("https://id-preview--39862737-5dc9-4953-adf7-4a085955af5e.lovable.app")).toBe("https://id-preview--39862737-5dc9-4953-adf7-4a085955af5e.lovable.app"));
  it("preserves the project's legacy preview", () => expect(safeOrigin("https://project--39862737-5dc9-4953-adf7-4a085955af5e-dev.lovable.app")).toBe("https://project--39862737-5dc9-4953-adf7-4a085955af5e-dev.lovable.app"));
  it.each([
    "https://attacker.lovable.app",
    "https://scenari.lovable.app",
    "https://id-preview--another-project.lovable.app",
    "https://pixel-perfect-replay-35098.lovable.app.attacker.com",
    "https://attacker.pixel-perfect-replay-35098.lovable.app",
    "https://pixel-perfect-replay-35098.lovable.app:444",
    "https://attacker@pixel-perfect-replay-35098.lovable.app",
    "https://pixel-perfect-replay-35098.lovable.app/path",
    "https://pixel-perfect-replay-35098.lovable.app?redirect=attacker",
    "https://pixel-perfect-replay-35098.lovable.app#attacker",
    "http://pixel-perfect-replay-35098.lovable.app",
  ])("does not trust caller-supplied billing destination %s", (origin) => {
    expect(safeOrigin(origin)).toBe(FALLBACK_ORIGIN);
  });
  it("rejects localhost", () => expect(safeOrigin("http://localhost:8080")).toBe(FALLBACK_ORIGIN));
  it("rejects lookalike", () => expect(safeOrigin("https://evil.com/.lovable.app")).toBe(FALLBACK_ORIGIN));
  it("rejects lookalike host", () => expect(safeOrigin("https://lovable.app.evil.com")).toBe(FALLBACK_ORIGIN));
  it("accepts listed custom domain", () => expect(safeOrigin("https://scenari.dev", ["scenari.dev"])).toBe("https://scenari.dev"));
  it("rejects unlisted custom domain", () => expect(safeOrigin("https://scenari.dev")).toBe(FALLBACK_ORIGIN));
  it("rejects alternate custom domain port", () => expect(safeOrigin("https://scenari.dev:444", ["scenari.dev"])).toBe(FALLBACK_ORIGIN));
  it("accepts a trailing slash on a trusted origin", () => expect(safeOrigin(`${FALLBACK_ORIGIN}/`)).toBe(FALLBACK_ORIGIN));
  it("falls back on missing", () => expect(safeOrigin(undefined)).toBe(FALLBACK_ORIGIN));
});
