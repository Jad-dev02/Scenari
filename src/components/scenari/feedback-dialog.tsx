import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_CATEGORIES, feedbackSchema, feedbackWords } from "@/lib/feedback-input";
import { submitFeedback } from "@/lib/feedback.functions";
import { FORMAT_INFO, type TargetFormat } from "@/lib/scenari";

export function FeedbackDialog({ open, onOpenChange, format, email }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  format: TargetFormat;
  email: string | null;
}) {
  const [category, setCategory] = useState<(typeof FEEDBACK_CATEGORIES)[number]>("Bug report");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = useServerFn(submitFeedback);
  const payload = { category, message, website, outputFormat: format };
  const valid = feedbackSchema.safeParse(payload).success;

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = feedbackSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your feedback.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await submit({ data: payload });
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      onOpenChange(false);
      setMessage("");
      setWebsite("");
      toast.success("Thanks! Your feedback was received.");
    } catch {
      setError("Feedback could not be received. Try again later.");
      toast.error("Feedback could not be received. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open={open} onOpenChange={(next) => { if (!busy) { setError(null); onOpenChange(next); } }}>
    <DialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <DialogTitle>Send Feedback</DialogTitle>
      <DialogDescription className="sr-only">Send feedback to Scenari.</DialogDescription>
      <form onSubmit={send} className="flex min-w-0 flex-col gap-4">
        <div role="group" aria-label="Feedback category" className="flex flex-wrap gap-2">
          {FEEDBACK_CATEGORIES.map((item) => <Button key={item} type="button" size="sm" variant={category === item ? "secondary" : "outline"}
            aria-pressed={category === item} disabled={busy} onClick={() => setCategory(item)}
            className={`h-7 rounded-full px-3 text-xs ${category === item ? "border border-primary text-foreground" : "text-muted-foreground"}`}>
            {item}
          </Button>)}
        </div>
        <label className="flex flex-col gap-2 text-xs" htmlFor="feedback-message">Message
          <Textarea id="feedback-message" value={message} rows={6} maxLength={1000} disabled={busy}
            aria-describedby="feedback-counter feedback-error" className="resize-none text-sm"
            onChange={(event) => {
              const next = event.target.value;
              if (feedbackWords(next) > 150) { setError("Keep feedback to 150 words or fewer."); return; }
              setMessage(next);
              setError(null);
            }} />
        </label>
        <div id="feedback-counter" className="-mt-2 flex flex-wrap justify-between gap-1 text-xs tabular-nums text-muted-foreground">
          <span>{feedbackWords(message)} / 150 words</span><span>{message.length} / 1,000 characters</span>
        </div>
        <div hidden aria-hidden="true">
          <label htmlFor="feedback-website">Website</label>
          <input id="feedback-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </div>
        <div className="flex min-w-0 flex-col gap-1 border-t border-border pt-3 text-xs text-muted-foreground">
          {email && <span className="break-all">{email}</span>}
          <span>{FORMAT_INFO[format].label} {FORMAT_INFO[format].sub}</span>
        </div>
        <p id="feedback-error" role="alert" className={error ? "text-xs text-destructive" : "hidden"}>{error}</p>
        <Button type="submit" disabled={busy || !valid} className="self-end text-xs">
          {busy ? <Loader2 className="animate-spin" /> : <Send />} {busy ? "Sending…" : "Send Feedback"}
        </Button>
      </form>
    </DialogContent>
  </Dialog>;
}