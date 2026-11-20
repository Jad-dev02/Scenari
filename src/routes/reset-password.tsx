import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password · Scenari" },
      { name: "description", content: "Set a new password for your Scenari account." },
      { property: "og:title", content: "Reset password · Scenari" },
      { property: "og:description", content: "Set a new password for your Scenari account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    // Recovery-only forms never accept an ordinary account session as authorization.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const search = new URLSearchParams(window.location.search);
    const recovery = hash.get("type") === "recovery" || search.get("type") === "recovery";
    const pendingRecovery = window.sessionStorage.getItem("scenari-recovery") === "true";
    if (recovery) window.sessionStorage.setItem("scenari-recovery", "true");
    let mounted = true;
    function checkRecovery() {
      if (window.sessionStorage.getItem("scenari-recovery") !== "true") return;
      void supabase.auth.getUser().then(({ data }) => {
        if (mounted) setReady(Boolean(data.user));
      });
    }
    if (recovery || pendingRecovery) checkRecovery();
    window.addEventListener("scenari-recovery", checkRecovery);
    return () => {
      mounted = false;
      window.removeEventListener("scenari-recovery", checkRecovery);
    };
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      window.sessionStorage.removeItem("scenari-recovery");
      setDone(true);
    }
  }
  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <div className="w-full max-w-xs">
        <h1 className="mb-8 text-xl font-semibold">
          {done ? "Password updated" : "Reset password"}
        </h1>
        {done ? (
          <Button asChild className="w-full">
            <Link to="/">Open Scenari</Link>
          </Button>
        ) : ready ? (
          <form onSubmit={submit} className="account-form">
            <label className="flex flex-col gap-2 text-xs">
              New password
              <input
                className="account-input"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-2 text-xs">
              Confirm password
              <input
                className="account-input"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save password"}
            </Button>
          </form>
        ) : (
          <div className="flex flex-col gap-6">
            <p className="text-sm text-muted-foreground">
              Open the password reset link from your email.
            </p>
            <Button asChild variant="outline">
              <Link to="/">Back to Scenari</Link>
            </Button>
          </div>
        )}
      </div>
      <Toaster />
    </main>
  );
}
