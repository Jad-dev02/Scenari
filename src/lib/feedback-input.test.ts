import { describe, it, expect } from "vitest";
import { feedbackSchema, feedbackWords, FEEDBACK_CATEGORIES } from "./feedback-input";
import { TARGET_FORMATS } from "./scenari";

const input = { category: "Bug report", message: "A valid feedback message", outputFormat: "playwright", website: "" };
describe("feedback safeguards", () => {
  it("requires at least 10 nonblank characters after stripping HTML", () => {
    expect(feedbackSchema.safeParse({ ...input, message: "1234567890" }).success).toBe(true);
    for (const message of ["123456789", " \n\t ", "<b>short</b>"]) expect(feedbackSchema.safeParse({ ...input, message }).success).toBe(false);
  });
  it("accepts 1,000 characters but rejects 1,001", () => {
    expect(feedbackSchema.safeParse({ ...input, message: "x".repeat(1000) }).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...input, message: "x".repeat(1001) }).success).toBe(false);
  });
  it("accepts 150 words but rejects 151", () => {
    expect(feedbackSchema.safeParse({ ...input, message: Array(150).fill("word").join(" ") }).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...input, message: Array(151).fill("word").join(" ") }).success).toBe(false);
    expect(feedbackWords("  one\n two\tthree  ")).toBe(3);
  });
  it("strips HTML before storing", () => {
    expect(feedbackSchema.parse({ ...input, message: "<b>Feedback about tests</b>" }).message).toBe("Feedback about tests");
  });
  it("rejects populated honeypots", () => {
    expect(feedbackSchema.safeParse({ ...input, website: "https://spam.example" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...input, website: " " }).success).toBe(false);
  });
  it("allows exactly the four categories and seven selected formats", () => {
    for (const category of FEEDBACK_CATEGORIES) expect(feedbackSchema.safeParse({ ...input, category }).success).toBe(true);
    for (const outputFormat of TARGET_FORMATS) expect(feedbackSchema.safeParse({ ...input, outputFormat }).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...input, category: "spam" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...input, outputFormat: "shell" }).success).toBe(false);
  });
  it("rejects client-supplied identity and IP metadata", () => {
    for (const field of ["user_id", "user_email", "ip_hash"]) expect(feedbackSchema.safeParse({ ...input, [field]: "forged" }).success).toBe(false);
  });
});