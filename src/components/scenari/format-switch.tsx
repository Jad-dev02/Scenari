import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FORMAT_INFO, MORE_FORMATS, PRIMARY_FORMATS, TARGET_FORMATS, type TargetFormat } from "@/lib/scenari";

export function FormatSwitch({
  format,
  disabled,
  onChange,
}: {
  format: TargetFormat;
  disabled: boolean;
  onChange: (format: TargetFormat) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const measurement = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(true);
  useEffect(() => {
    const pane = container.current?.closest(".output-pane");
    if (!pane) return;
    const header = pane.querySelector(".pane-header");
    const label = header?.querySelector(".pane-label");
    const actions = header?.querySelector(":scope > .flex");
    const update = () => {
      if (!(header instanceof HTMLElement) || !measurement.current) return;
      const style = getComputedStyle(header);
      const needed = measurement.current.getBoundingClientRect().width + (label?.getBoundingClientRect().width ?? 0)
        + (actions?.getBoundingClientRect().width ?? 0)
        + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + parseFloat(style.columnGap) * 2 + 16;
      setCompact(pane.getBoundingClientRect().width < needed);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(pane);
    if (measurement.current) observer.observe(measurement.current);
    return () => observer.disconnect();
  }, [format]);
  const extra = (MORE_FORMATS as readonly TargetFormat[]).includes(format) ? FORMAT_INFO[format] : null;
  return (
    <div ref={container} className={`format-switch ${compact ? "format-switch-compact" : ""}`} role="group" aria-label="Target format">
      <div ref={measurement} className="format-switch format-measurement" aria-hidden="true" inert>
        {PRIMARY_FORMATS.map((value) => <Button variant="ghost" key={value} tabIndex={-1}>
          <span className="format-dot" />{FORMAT_INFO[value].label}
          {FORMAT_INFO[value].sub && <span>{FORMAT_INFO[value].sub}</span>}
        </Button>)}
        <Button variant="ghost" tabIndex={-1}>{extra ? <><span className="format-dot" />{extra.label}<span>{extra.sub}</span></> : "More"}<ChevronDown size={12} /></Button>
      </div>
      {!compact && PRIMARY_FORMATS.map((value) => (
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
            aria-pressed={compact || Boolean(extra)}
            disabled={disabled}
            data-accent={compact ? FORMAT_INFO[format].accent : extra?.accent ?? "indigo"}
            aria-label={compact ? `Target format: ${FORMAT_INFO[format].label}${FORMAT_INFO[format].sub ? ` ${FORMAT_INFO[format].sub}` : ""}` : "More formats"}
          >
            {compact ? (
              <>
                <span className="format-dot" aria-hidden="true" />
                <span className="min-w-0 truncate">{FORMAT_INFO[format].label} {FORMAT_INFO[format].sub}</span>
              </>
            ) : extra ? (
              <>
                <span className="format-dot" aria-hidden="true" />
                {extra.label}
                <span className="text-muted-foreground">{extra.sub}</span>
              </>
            ) : (
              "More"
            )}
            <ChevronDown size={12} className="shrink-0 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {(compact ? TARGET_FORMATS : MORE_FORMATS).map((value, index) => [
            compact && index === PRIMARY_FORMATS.length && <DropdownMenuSeparator key="divider" />,
            <DropdownMenuItem
              key={value}
              className="format-switch-item gap-2 text-xs"
              onSelect={() => onChange(value)}
            >
              <span data-accent={FORMAT_INFO[value].accent} className="format-item-accent">
                <span className="format-more-dot" />
              </span>
              {FORMAT_INFO[value].label} <span className="text-muted-foreground">{FORMAT_INFO[value].sub}</span>
              {format === value && <Check size={13} className="ml-auto shrink-0 text-foreground" aria-label="Selected" />}
            </DropdownMenuItem>,
          ])}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
