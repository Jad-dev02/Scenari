import { openExternal } from "@/lib/open-external";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, LogOut, MessageSquare } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useServerFn } from "@tanstack/react-start";
import { createPortal } from "@/lib/billing.functions";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

export function AuthDialog({
  open,
  onOpenChange,
  user,
  used,
  pro = false,
  planName = "Pro",
  onFeedback,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  used: number;
  pro?: boolean;
  planName?: string;
  onFeedback: () => void;
}) {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const queryClient = useQueryClient();
  const portal = useServerFn(createPortal);

  async function openBilling() {
    const result = await portal({ data: { origin: window.location.origin } });
    if (result.url) openExternal(result.url);
    else toast.error("error" in result ? result.error : "Billing could not open.");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent(true);
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.session) {
          await queryClient.invalidateQueries();
          onOpenChange(false);
        } else setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await queryClient.invalidateQueries();
        onOpenChange(false);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function changeMode(next: typeof mode) {
    setMode(next);
    setSent(false);
    setPassword("");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-lg border-border bg-card">
        <DialogTitle>
          {user
            ? "Account"
            : mode === "signup"
              ? "Create account"
              : mode === "forgot"
                ? "Reset password"
                : "Sign in to Scenari"}
        </DialogTitle>
        <DialogDescription className="sr-only">Manage your Scenari account.</DialogDescription>
        {user ? (
          <div className="flex flex-col gap-6 pt-2">
            <span className="break-all text-sm">{user.email}</span>
            <div className="flex justify-between border-y border-border py-4 text-xs">
              <span className="text-muted-foreground">{pro ? `${planName} plan` : "Free plan"}</span>
              <span>{pro ? "Unlimited" : `${used} / 5 this month`}</span>
            </div>
            {planName === "Team" && pro && (
              <div className="-mt-2 flex flex-col gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="plan-badge plan-badge-team-account">Team</span>
                  <span>Team plan — Up to 10 seats &amp; commercial license</span>
                </div>
                <p className="text-muted-foreground">
                  Need additional team seats activated? Contact support with your team&apos;s email addresses.
                </p>
              </div>
            )}
            {pro && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="-mt-3 self-start px-0 text-xs text-muted-foreground"
                onClick={openBilling}
              >
                Manage Subscription
              </Button>
            )}
            <Button variant="ghost" className="justify-start text-xs text-muted-foreground" onClick={onFeedback}>
              <MessageSquare /> Send Feedback
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                const { error } = await supabase.auth.signOut();
                if (error) {
                  toast.error("Could not sign out.");
                  return;
                }
                onOpenChange(false);
              }}
            >
              <LogOut />
              Sign out
            </Button>
          </div>
        ) : sent ? (
          <div className="flex flex-col gap-5 py-2">
            <p className="text-sm text-muted-foreground">
              {mode === "forgot"
                ? "Check your email for a password reset link."
                : "Check your email to confirm your account."}
            </p>
            <Button variant="outline" onClick={() => changeMode("signin")}>
              Back to sign in
            </Button>
          </div>
        ) : (
          <form className="account-form mt-2" onSubmit={submit}>
            <label className="flex flex-col gap-2 text-xs">
              Email
              <input
                className="account-input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            {mode !== "forgot" && (
              <label className="flex flex-col gap-2 text-xs">
                Password
                <input
                  className="account-input"
                  type="password"
                  minLength={8}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
            )}
            {mode === "signin" && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="self-end px-0 text-xs text-muted-foreground"
                onClick={() => changeMode("forgot")}
              >
                Forgot password?
              </Button>
            )}
            <Button disabled={busy} type="submit">
              {busy && <Loader2 className="animate-spin" />}
              {mode === "signup"
                ? "Create account"
                : mode === "forgot"
                  ? "Send reset link"
                  : "Sign in"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-xs text-muted-foreground"
              onClick={() => changeMode(mode === "signin" ? "signup" : "signin")}
            >
              {mode === "signin" ? "Create account" : "Back to sign in"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
