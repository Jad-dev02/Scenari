import { openExternal } from "@/lib/open-external";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { createCheckout } from "@/lib/billing.functions";
import { MONTHLY_PLAN_CENTS, type PaidPlan } from "@/lib/plans";

const PLANS: { id: PaidPlan; name: string; price: string; capability: string }[] = [
  { id: "pro", name: "Pro", price: `$${MONTHLY_PLAN_CENTS.pro / 100}`, capability: "Unlimited conversions + saved conversion history" },
  {
    id: "team",
    name: "Team",
    price: `$${MONTHLY_PLAN_CENTS.team / 100}`,
    capability: "Everything in Pro + batch multi-row CSV export & commercial license for up to 10 team members",
  },
];

export function UpgradeDialog({
  open,
  onOpenChange,
  signedIn,
  onSignIn,
  note,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  signedIn: boolean;
  onSignIn: () => void;
  note?: string | null;
}) {
  const [busy, setBusy] = useState<PaidPlan | null>(null);
  const checkout = useServerFn(createCheckout);

  async function start(plan: PaidPlan) {
    if (!signedIn) {
      onOpenChange(false);
      onSignIn();
      return;
    }
    setBusy(plan);
    try {
      const result = await checkout({ data: { origin: window.location.origin, plan } });
      if (!result.url) throw new Error("error" in result ? result.error : undefined);
      openExternal(result.url);
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "Checkout could not start.");
      setBusy(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl rounded-lg border-border bg-card">
        <DialogTitle className="text-sm font-medium">Upgrade Scenari</DialogTitle>
        <DialogDescription className="sr-only">Choose Scenari Pro or Team.</DialogDescription>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          {PLANS.map((plan) => (
            <div key={plan.id} className="flex flex-col gap-5 rounded-md border border-border p-4">
              <div className="flex flex-col gap-2">
                <span className="text-xs text-muted-foreground">{plan.name}</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-medium tracking-tight">{plan.price}</span>
                  <span className="text-xs text-muted-foreground">/mo</span>
                </div>
              </div>
              <p className="flex-1 border-t border-border pt-4 text-xs text-muted-foreground">{plan.capability}</p>
              <Button
                variant={plan.id === "pro" ? "default" : "outline"}
                disabled={busy !== null}
                onClick={() => start(plan.id)}
              >
                {busy === plan.id && <Loader2 className="animate-spin" />}
                Continue to Checkout
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
