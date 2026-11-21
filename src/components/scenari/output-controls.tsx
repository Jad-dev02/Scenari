import { Maximize2, Minimize2, WrapText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export function OutputControls({ wrap, expanded, onWrap, onExpand }: {
  wrap: boolean; expanded: boolean; onWrap: () => void; onExpand: () => void;
}) {
  return <TooltipProvider delayDuration={200}>
    <Tooltip><TooltipTrigger asChild>
      <Button variant="ghost" size="icon" className="output-control h-7 w-7 text-muted-foreground" aria-label="Toggle word wrap" aria-pressed={wrap} onClick={onWrap}>
        <WrapText size={15} />
      </Button>
    </TooltipTrigger><TooltipContent>Toggle word wrap</TooltipContent></Tooltip>
    <Tooltip><TooltipTrigger asChild>
      <Button variant="ghost" size="icon" className="output-control h-7 w-7 text-muted-foreground" aria-label={expanded ? "Collapse output" : "Expand output"} aria-pressed={expanded} onClick={onExpand}>
        {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
      </Button>
    </TooltipTrigger><TooltipContent>{expanded ? "Collapse output" : "Expand output"}</TooltipContent></Tooltip>
  </TooltipProvider>;
}