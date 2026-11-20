import { FileCode2, Clock3, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import type { TargetFormat } from "@/lib/scenari";

export type Conversion = {
  id: string;
  input_text: string;
  output_code: string;
  target_format: TargetFormat;
  created_at: string;
};
export function HistoryDrawer({
  open,
  onOpenChange,
  conversions,
  loading,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversions: Conversion[];
  loading: boolean;
  onSelect: (conversion: Conversion) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="bg-card">
        <SheetTitle className="flex items-center gap-2 text-sm">
          <Clock3 size={15} />
          History
        </SheetTitle>
        <SheetDescription className="sr-only">Previous Scenari conversions.</SheetDescription>
        <div className="mt-7 flex max-h-[85dvh] flex-col overflow-y-auto">
          {loading ? (
            <Loader2 size={18} className="mx-auto mt-16 animate-spin text-muted-foreground" />
          ) : conversions.length === 0 ? (
            <p className="mt-16 text-center text-xs text-muted-foreground">No conversions yet</p>
          ) : (
            conversions.map((conversion) => (
              <Button
                key={conversion.id}
                variant="ghost"
                className="history-item"
                onClick={() => {
                  onSelect(conversion);
                  onOpenChange(false);
                }}
              >
                <FileCode2 className="mr-1 text-muted-foreground" />
                <div className="flex min-w-0 flex-col gap-2">
                  <span className="history-title">{conversion.input_text.split("\n")[0]}</span>
                  <span className="text-[10px] font-normal text-muted-foreground">
                    {conversion.target_format === "playwright" ? "Python" : "Gherkin"} ·{" "}
                    {new Date(conversion.created_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              </Button>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
