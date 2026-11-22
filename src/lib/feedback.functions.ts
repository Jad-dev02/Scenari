import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { feedbackSchema, type FeedbackInput } from "./feedback-input";

export const submitFeedback = createServerFn({ method: "POST" })
  .inputValidator((input: FeedbackInput) => input)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const parsed = feedbackSchema.safeParse(data);
    if (!parsed.success) {
      setResponseStatus(400);
      return { ok: false as const, status: 400, error: parsed.error.issues[0]?.message ?? "Check your feedback and try again." };
    }
    const { receiveFeedback } = await import("./feedback.server");
    const result = await receiveFeedback(parsed.data);
    setResponseStatus(result.status);
    if (result.status === 429) setResponseHeader("Retry-After", "86400");
    return result;
  });