import { z } from "zod";
import { MAX_INPUT_LENGTH, TARGET_FORMATS } from "@/lib/scenari";

export const conversionInput = z.object({
  input: z.string().max(MAX_INPUT_LENGTH).refine((value) => value.trim().length > 0, "Add acceptance criteria to convert."),
  format: z.enum(TARGET_FORMATS),
  includeEdgeCases: z.boolean().optional(),
  baseUrl: z.string().max(500).refine((value) => {
    if (!value.trim()) return true;
    try {
      const url = new URL(value.trim());
      return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Use an HTTP or HTTPS base URL without credentials.").optional(),
  domContext: z.string().max(4000).optional(),
}).strict();

export type ConversionInput = z.infer<typeof conversionInput>;

export function parseConversionInput(input: unknown): ConversionInput {
  const result = conversionInput.safeParse(input);
  if (!result.success) {
    // A serializable error carries no supplied data, only a safe validation message.
    throw Object.assign(new Error("Invalid conversion payload. Use at most 12,000 story characters, 4,000 DOM characters, and a supported format."), { statusCode: 400 });
  }
  return result.data;
}