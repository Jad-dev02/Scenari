import { useState } from "react";
import { ChevronRight, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export const CONTEXT_LIMIT = 4000;

export function PageContext({
  pro,
  disabled,
  baseUrl,
  domContext,
  onChange,
  onLocked,
}: {
  pro: boolean;
  disabled: boolean;
  baseUrl: string;
  domContext: string;
  onChange: (next: { baseUrl: string; domContext: string }) => void;
  onLocked: () => void;
}) {
  const [open, setOpen] = useState(false);
  const attached = pro && Boolean(baseUrl.trim() || domContext.trim());
  return (
    <div className="page-context" data-open={open}>
      <button type="button" className="page-context-bar" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronRight size={12} className="page-context-chevron" />
        <span>Page Context (URL &amp; HTML)</span>
        <TooltipProvider delayDuration={250}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                role="button"
                tabIndex={0}
                className="page-context-info"
                aria-label="About page context"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.stopPropagation();
                }}
              >
                <Info size={12} />
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-[280px] text-xs leading-relaxed">
              Ground generated tests in your real app. Paste your target URL and HTML/DOM snippet so Scenari outputs exact selectors instead of guessed placeholders.
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        {attached && <span className="page-context-dot" aria-label="Context attached" />}
        {!pro && <span className="page-context-pro">Pro</span>}
        {attached && (
          <span
            role="button"
            tabIndex={0}
            className="page-context-clear"
            onClick={(event) => {
              event.stopPropagation();
              onChange({ baseUrl: "", domContext: "" });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.stopPropagation();
                onChange({ baseUrl: "", domContext: "" });
              }
            }}
          >
            Clear
          </span>
        )}
      </button>
      {open && (
        <div className="page-context-body">
          <label className="page-context-field">
            <span>Base URL (optional)</span>
            <input
              type="url"
              value={baseUrl}
              disabled={disabled}
              readOnly={!pro}
              spellCheck={false}
              placeholder="https://app.example.com/login"
              onKeyDown={() => !pro && onLocked()}
              onPaste={(event) => {
                if (!pro) { event.preventDefault(); onLocked(); }
              }}
              onChange={(event) => onChange({ baseUrl: event.target.value.slice(0, 500), domContext })}
            />
          </label>
          <label className="page-context-field">
            <span>DOM / JSX Snippet (optional)</span>
            <textarea
              rows={4}
              value={domContext}
              disabled={disabled}
              readOnly={!pro}
              spellCheck={false}
              placeholder="Paste form HTML, JSX, or data-testid attributes so locators match your real app..."
              onKeyDown={() => !pro && onLocked()}
              onPaste={(event) => {
                if (!pro) { event.preventDefault(); onLocked(); }
              }}
              onChange={(event) => onChange({ baseUrl, domContext: event.target.value.slice(0, CONTEXT_LIMIT) })}
            />
          </label>
          <div className="page-context-actions">
            <span>{domContext.length.toLocaleString()} / {CONTEXT_LIMIT.toLocaleString()}</span>
            <button type="button" disabled={disabled} onClick={() => (pro ? setOpen(false) : onLocked())}>
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
