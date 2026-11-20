import { openExternal } from "@/lib/open-external";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { createCheckout } from "@/lib/billing.functions";

export function UpgradeDialog({
  open,
  onOpenChange,
  signedIn,
  onSignIn,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  signedIn: boolean;
  onSignIn: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const checkout = useServerFn(createCheckout);

  async function start() {
    if (!signedIn) {
      onOpenChange(false);
      onSignIn();
      return;
    }
    setBusy(true);
    try {
      const result = await checkout({ data: { origin: window.location.origin } });
      if (!result.url) throw new Error("error" in result ? result.error : undefined);
      openExternal(result.url);
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "Checkout could not start.");
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs rounded-lg border-border bg-card">
        <DialogTitle className="text-sm font-medium">Scenari Pro</DialogTitle>
        <DialogDescription className="sr-only">Upgrade to Scenari Pro.</DialogDescription>
        <div className="flex flex-col gap-6 pt-2">
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-medium tracking-tight">$19</span>
            <span className="text-xs text-muted-foreground">/mo</span>
          </div>
          <p className="border-y border-border py-4 text-xs text-muted-foreground">
            Unlimited conversions and saved conversion history.
          </p>
          <Button disabled={busy} onClick={start}>
            {busy && <Loader2 className="animate-spin" />}
            Continue to Checkout
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
