import { z } from "zod";
import { TARGET_FORMATS } from "./scenari";

export const FEEDBACK_CATEGORIES = ["Bug report", "Feature request", "Test quality", "Other"] as const;
export const FEEDBACK_LIMIT_MESSAGE = "Feedback limit reached — try again tomorrow";
export function feedbackWords(message: string): number {
  return message.trim() ? message.trim().split(/\s+/u).length : 0;
}
export function cleanFeedback(message: string): string {
  return message.replace(/<[^>]*>/g, "").trim();
}
export const feedbackSchema = z.object({
  category: z.enum(FEEDBACK_CATEGORIES),
  message: z.string().max(1000, "Keep feedback to 1,000 characters or fewer.")
    .refine((text) => feedbackWords(text) <= 150, "Keep feedback to 150 words or fewer.")
    .transform(cleanFeedback)
    .refine((text) => Array.from(text).length >= 10, "Add at least 10 characters of feedback."),
  outputFormat: z.enum(TARGET_FORMATS),
  website: z.string().max(0, "Feedback could not be accepted."),
}).strict();
export type FeedbackInput = z.input<typeof feedbackSchema>;