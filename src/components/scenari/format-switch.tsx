import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FORMAT_INFO, MORE_FORMATS, PRIMARY_FORMATS, type TargetFormat } from "@/lib/scenari";

export function FormatSwitch({
  format,
  disabled,
  onChange,
}: {
  format: TargetFormat;
  disabled: boolean;
  onChange: (format: TargetFormat) => void;
}) {
  const extra = (MORE_FORMATS as readonly TargetFormat[]).includes(format) ? FORMAT_INFO[format] : null;
  return (
    <div className="format-switch" role="group" aria-label="Target format">
      {PRIMARY_FORMATS.map((value) => (
        <Button
          key={value}
          variant="ghost"
          aria-pressed={format === value}
          disabled={disabled}
          data-accent={FORMAT_INFO[value].accent}
          onClick={() => onChange(value)}
        >
          <span className="format-dot" aria-hidden="true" />
          {FORMAT_INFO[value].label}
          {FORMAT_INFO[value].sub && <span className="text-muted-foreground">{FORMAT_INFO[value].sub}</span>}
        </Button>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            aria-pressed={Boolean(extra)}
            disabled={disabled}
            data-accent={extra?.accent ?? "indigo"}
            aria-label="More formats"
          >
            {extra ? (
              <>
                <span className="format-dot" aria-hidden="true" />
                {extra.label}
                <span className="text-muted-foreground">{extra.sub}</span>
              </>
            ) : (
              "More"
            )}
            <ChevronDown size={12} className="opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {MORE_FORMATS.map((value) => (
            <DropdownMenuItem
              key={value}
              className="format-switch-item gap-2 text-xs"
              onSelect={() => onChange(value)}
            >
              <span data-accent={FORMAT_INFO[value].accent} className="format-item-accent">
                <span className="format-more-dot" />
              </span>
              {FORMAT_INFO[value].label} <span className="text-muted-foreground">{FORMAT_INFO[value].sub}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
