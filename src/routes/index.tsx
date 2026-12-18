import { isPaidPlan } from "@/lib/plans";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Braces,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  Download,
  FileCode2,
  FileText,
  Loader2,
  MessageSquare,
  Moon,
  Plus,
  ShieldAlert,
  Sparkles,
  Sun,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { AuthDialog } from "@/components/scenari/auth-dialog";
import { FeedbackDialog } from "@/components/scenari/feedback-dialog";
import { UpgradeDialog } from "@/components/scenari/upgrade-dialog";
import { FormatSwitch } from "@/components/scenari/format-switch";
import { PageContext } from "@/components/scenari/page-context";
import { CodeView } from "@/components/scenari/code-view";
import { OutputControls } from "@/components/scenari/output-controls";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { useGroupRef, type Layout } from "react-resizable-panels";
import { HistoryDrawer, type Conversion } from "@/components/scenari/history-drawer";
import { convertAuthenticated, convertGuest, getAccountData, warmConversion } from "@/lib/conversions.functions";
import { loadOutputCache, saveOutputCache } from "@/lib/output-cache";
import {
  EXAMPLE_INPUT,
  FREE_MONTHLY_LIMIT,
  GUEST_LIMIT,
  MAX_INPUT_LENGTH,
  filenameFor,
  FORMAT_INFO,
  TARGET_FORMATS,
  isTargetFormat,
  parseCsv,
  countStories,
  BATCH_NOTE,
  remainingConversions,
  validateInput,
  type TargetFormat,
} from "@/lib/scenari";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Scenari · Test workspace" },
      {
        name: "description",
        content:
          "Convert acceptance criteria, user stories, and CSV matrices into Python Playwright tests or Gherkin feature files.",
      },
      { property: "og:title", content: "Scenari · Test workspace" },
      {
        property: "og:description",
        content: "Acceptance criteria in. Clean Python Playwright tests and Gherkin scenarios out.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workspace,
});

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m9 4-6 8 6 8M15 4l6 8-6 8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="m13 8-2 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const SPLIT_KEY = "scenari-split";

function readSplit(): Layout | undefined {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(SPLIT_KEY) ?? "null");
    if (value && typeof value === "object") {
      const { input, output } = value as Record<string, unknown>;
      if (typeof input === "number" && typeof output === "number") return { input, output };
    }
  } catch {
    // Ignore malformed saved layouts.
  }
  return undefined;
}

function Workspace() {
  const splitRef = useGroupRef();
  const [desktop, setDesktop] = useState(false);
  const [savedSplit, setSavedSplit] = useState<Layout | undefined>(undefined);
  const [outputExpanded, setOutputExpanded] = useState(false);
  const [wordWrap, setWordWrap] = useState(false);
  useEffect(() => {
    try { setWordWrap(window.localStorage.getItem("scenari-word-wrap") === "true"); } catch { /* Storage may be unavailable. */ }
  }, []);
  useEffect(() => {
    if (desktop && outputExpanded) splitRef.current?.setLayout({ input: 0, output: 100 });
  }, [desktop, outputExpanded, splitRef]);
  function toggleOutput() {
    const next = !outputExpanded;
    setOutputExpanded(next);
    if (desktop) splitRef.current?.setLayout(next ? { input: 0, output: 100 } : { input: 50, output: 50 });
  }
  function toggleWrap() {
    setWordWrap((value) => {
      try { window.localStorage.setItem("scenari-word-wrap", String(!value)); } catch { /* Keep the current-session setting. */ }
      return !value;
    });
  }
  useEffect(() => {
    setSavedSplit(readSplit());
    const query = window.matchMedia("(min-width: 641px)");
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const [input, setInput] = useState(EXAMPLE_INPUT);
  const [format, setFormat] = useState<TargetFormat>("playwright");
  const [output, setOutput] = useState("");
  const [outputFormat, setOutputFormat] = useState<TargetFormat>("playwright");
  const [filename, setFilename] = useState("acceptance-criteria.txt");
  const [loading, setLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [guestHistory, setGuestHistory] = useState<Conversion[]>([]);
  const [guestUsed, setGuestUsed] = useState(0);
  const [light, setLight] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastConverted, setLastConverted] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const converting = useRef(false);
  // In-memory output cache keyed by trimmed input and target format.
  const cache = useRef(new Map<string, string>());
  const [, setCacheReady] = useState(false);
  useEffect(() => {
    for (const [k, v] of loadOutputCache()) if (!cache.current.has(k)) cache.current.set(k, v);
    setCacheReady(true);
  }, []);
  const warm = useServerFn(warmConversion);
  const warmed = useRef(false);
  const warmTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const prewarm = () => {
    if (warmed.current) return;
    clearTimeout(warmTimer.current);
    warmTimer.current = setTimeout(() => {
      warmed.current = true;
      void warm().catch(() => undefined);
    }, 300);
  };
  const [edgeCases, setEdgeCases] = useState(false);
  const [pageCtx, setPageCtx] = useState({ baseUrl: "", domContext: "" });
  const [upgradeNote, setUpgradeNote] = useState<string | null>(null);
  const ctxKey = (c: { baseUrl: string; domContext: string }) => `${c.baseUrl.trim()}\u0000${c.domContext.trim()}`;
  const cacheKey = (text: string, target: TargetFormat, edges: boolean = edgeCases, ctx = pageCtx) =>
    `${target}\u0000${edges ? 1 : 0}\u0000${ctxKey(ctx)}\u0000${text.trim()}`;
  // Key of the exact input, format, edge-case and page-context values that produced the code on screen.
  const [renderedKey, setRenderedKey] = useState<string | null>(null);
  const upToDate = !loading && Boolean(output.trim()) && renderedKey === cacheKey(input, format);
  const queryClient = useQueryClient();
  const convertUser = useServerFn(convertAuthenticated);
  const convertTrial = useServerFn(convertGuest);
  const fetchAccount = useServerFn(getAccountData);

  const identity = useQuery({
    queryKey: ["identity"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data.user;
    },
    staleTime: Infinity,
  });
  const user = identity.data ?? null;
  const account = useQuery({
    queryKey: ["account", user?.id],
    queryFn: () => fetchAccount(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  const used = user ? (account.data?.used ?? 0) : guestUsed;
  const isPro = isPaidPlan(account.data?.plan);
  const remaining = isPro ? Infinity : remainingConversions(used, Boolean(user));
  const history: Conversion[] = user
    ? (account.data?.history ?? []).flatMap((row) =>
        isTargetFormat(row.target_format)
          ? [{ ...row, target_format: row.target_format }]
          : [],
      )
    : guestHistory;

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("scenari-theme");
    if (savedTheme === "light") {
      setLight(true);
      document.documentElement.dataset["theme"] = "light";
    }
    const stored = window.sessionStorage.getItem("scenari-trial");
    if (stored) {
      try {
        const parsed: unknown = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const rows = parsed.filter(
            (row): row is Conversion =>
              row &&
              typeof row === "object" &&
              typeof row.id === "string" &&
              typeof row.input_text === "string" &&
              typeof row.output_code === "string" &&
              typeof row.created_at === "string" &&
              (isTargetFormat(row.target_format)),
          );
          setGuestHistory(rows);
          setGuestUsed(rows.length);
        }
      } catch {
        window.sessionStorage.removeItem("scenari-trial");
      }
    }
  }, []);

  function toggleTheme() {
    const next = !light;
    setLight(next);
    document.documentElement.dataset["theme"] = next ? "light" : "dark";
    window.localStorage.setItem("scenari-theme", next ? "light" : "dark");
  }

  async function convert() {
    if (converting.current) return;
    if (countStories(input) > 1 && account.data?.plan !== "team") {
      setUpgradeNote(BATCH_NOTE);
      setUpgradeOpen(true);
      return;
    }
    const cached = cache.current.get(cacheKey(input, format));
    if (cached !== undefined) {
      setOutput(cached);
      setRenderedKey(cacheKey(input, format));
      setOutputFormat(format);
      setLastConverted(true);
      return;
    }
    const invalid = validateInput(input);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    if (!user && remaining === 0) {
      setAuthOpen(true);
      return;
    }
    if (user && remaining === 0) {
      setUpgradeOpen(true);
      return;
    }
    const submittedInput = input;
    const submittedFormat = format;
    const submittedEdges = edgeCases;
    const submittedCtx = pageCtx;
    converting.current = true;
    setLoading(true);
    setLastConverted(false);
    try {
      const stream = await (user ? convertUser : convertTrial)({
        data: { input: submittedInput, format: submittedFormat, includeEdgeCases: submittedEdges, ...(isPro ? { baseUrl: submittedCtx.baseUrl.trim(), domContext: submittedCtx.domContext.trim().slice(0, 4000) } : {}) },
      });
      let result: { id: string; code: string; createdAt: string } | null = null;
      let streamed = "";
      setOutputFormat(submittedFormat);
      for await (const event of stream) {
        if (event.type === "delta") {
          streamed += event.text;
          setOutput(streamed.replace(/^\s*```[a-z]*\n/i, ""));
        } else if (event.type === "done") result = event;
        else {
          if (streamed) setOutput("");
          if (event.limit === "guest") {
            setGuestUsed(GUEST_LIMIT);
            setAuthOpen(true);
          } else if (event.limit === "monthly") setUpgradeOpen(true);
          else if (event.limit === "team") {
            setUpgradeNote(BATCH_NOTE);
            setUpgradeOpen(true);
          }
          else toast.error(event.error);
          return;
        }
      }
      if (!result) throw new Error("INCOMPLETE");
      cache.current.set(cacheKey(submittedInput, submittedFormat, submittedEdges, submittedCtx), result.code);
      saveOutputCache(cache.current);
      setOutput(result.code);
      setRenderedKey(cacheKey(submittedInput, submittedFormat, submittedEdges, submittedCtx));
      setLastConverted(true);
      if (user) await queryClient.invalidateQueries({ queryKey: ["account", user.id] });
      else {
        const conversion: Conversion = {
          id: result.id,
          input_text: submittedInput,
          output_code: result.code,
          target_format: submittedFormat,
          created_at: result.createdAt,
        };
        const nextHistory = [conversion, ...guestHistory];
        setGuestHistory(nextHistory);
        setGuestUsed((value) => value + 1);
        window.sessionStorage.setItem("scenari-trial", JSON.stringify(nextHistory));
      }
    } catch {
      toast.error("Conversion could not finish. Your input is still here; try again.");
    } finally {
      setLoading(false);
      converting.current = false;
    }
  }

  async function upload(file: File) {
    setDragging(false);
    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast.error("Choose a CSV test matrix.");
      return;
    }
    if (file.size > MAX_INPUT_LENGTH * 4) {
      toast.error("This CSV is too large. Use a smaller test matrix.");
      return;
    }
    try {
      const contents = await file.text();
      if (contents.length > MAX_INPUT_LENGTH) {
        toast.error("Keep your input to 12,000 characters or fewer.");
        return;
      }
      const text = parseCsv(contents);
      const invalid = validateInput(text);
      if (invalid) {
        toast.error(invalid);
        return;
      }
      const rows = (text.match(/^Test case \d+$/gm) ?? []).length;
      if (rows > 1 && account.data?.plan !== "team") {
        setUpgradeNote("Batch CSV conversion of multiple stories is available on the Team plan");
        setUpgradeOpen(true);
        return;
      }
      setInput(text);
      setFilename(file.name);
      if (rows > 1) toast(`${rows} stories loaded — Convert builds the full suite in one file.`);
      setLastConverted(false);
      editor.current?.focus();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "This CSV could not be read.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Download the file instead.");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filenameFor(outputFormat);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function newConversion() {
    setInput("");
    setOutput("");
    setRenderedKey(null);
    setFilename("acceptance-criteria.txt");
    setLastConverted(false);
    editor.current?.focus();
  }
  function restore(conversion: Conversion) {
    setInput(conversion.input_text);
    setOutput(conversion.output_code);
    // History rows don't store edge-case or page-context settings; treat them as off.
    setRenderedKey(cacheKey(conversion.input_text, conversion.target_format, false, { baseUrl: "", domContext: "" }));
    setFormat(conversion.target_format);
    setOutputFormat(conversion.target_format);
    setFilename("acceptance-criteria.txt");
    setLastConverted(true);
  }

  return (
    <div
      className="app-shell"
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !authOpen && !feedbackOpen) {
          event.preventDefault();
          void convert();
        }
      }}
    >
      <header className="app-bar">
        <div className="wordmark">
          <span className="brand-badge">
            <BrandMark />
          </span>
          Scenari
          <span className="ml-3 h-4 w-px bg-border" />
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground"
            title="New conversion"
            aria-label="New conversion"
            disabled={loading}
            onClick={newConversion}
          >
            <Plus size={15} />
          </Button>
        </div>
        <nav className="flex items-center gap-2" aria-label="Workspace">
          <Button
            variant="ghost"
            size="sm"
            className="nav-button gap-2 text-xs text-muted-foreground"
            data-accent="indigo"
            onClick={() => setHistoryOpen(true)}
          >
            <Clock3 size={14} />
            <span className="hidden sm:inline">History</span>
          </Button>
          <span className="nav-divider mx-1 h-4 w-px bg-border" />
          {isPro ? (
            <span
              className={`plan-badge ${
                account.data?.plan === "team" ? "plan-badge-team" : "plan-badge-pro"
              }`}
            >
              {account.data?.plan === "team" ? "Team" : "Pro"}
            </span>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="plan-cta text-[11px]"
              onClick={() => setUpgradeOpen(true)}
            >
              Pro
            </Button>
          )}
          <button
            type="button"
            className="theme-toggle"
            data-light={light}
            aria-pressed={light}
            title={light ? "Switch to dark theme" : "Switch to light theme"}
            aria-label={light ? "Switch to dark theme" : "Switch to light theme"}
            onClick={toggleTheme}
          >
            <span className="theme-thumb" aria-hidden="true" />
            <span className="theme-cell" data-active={!light}>
              <Moon size={12} />
              <span>Dark</span>
            </span>
            <span className="theme-cell" data-active={light}>
              <Sun size={12} />
              <span>Light</span>
            </span>
          </button>
          <Button
            variant={user ? "ghost" : "outline"}
            size="sm"
            className="ml-1 h-7 gap-2 text-[11px]"
            aria-label={user ? "Account" : "Sign in"}
            onClick={() => setAuthOpen(true)}
          >
            {user ? (
              <>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-[10px]">
                  {user.email?.slice(0, 1).toUpperCase()}
                </span>
                <ChevronDown size={12} />
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </nav>
      </header>
      {desktop ? (
        <main className={`workspace workspace-split ${outputExpanded ? "output-expanded" : ""}`}>
          <ResizablePanelGroup
            orientation="horizontal"
            groupRef={splitRef}
            defaultLayout={savedSplit}
            onLayoutChanged={(layout) => {
              if (!outputExpanded && (layout['input'] ?? 0) >= 25) {
                try { window.localStorage.setItem(SPLIT_KEY, JSON.stringify(layout)); } catch { /* Keep the current-session split. */ }
              }
            }}
          >
            <ResizablePanel id="input" defaultSize="50%" minSize="25%" collapsible collapsedSize="0%">
        <section
          className={`pane input-pane ${dragging ? "drag-active" : ""}`}
          aria-label="Input"
          onDragOver={(event) => {
            event.preventDefault();
            if (!loading) setDragging(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null))
              setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files[0];
            if (file && !loading) void upload(file);
            else setDragging(false);
          }}
        >
          <div className="pane-header">
            <span className="pane-label">
              <FileText size={14} />
              Input
            </span>
          </div>
          <div className="editor-body">
            <div className="line-gutter" aria-hidden="true">
              <div className="input-line-numbers">
                {input.split("\n").map((_, index) => (
                  <div key={index}>{index + 1}</div>
                ))}
              </div>
            </div>
            <textarea
              ref={editor}
              className="input-editor"
              aria-label="Acceptance criteria"
              wrap="off"
              value={input}
              spellCheck={false}
              disabled={loading}
              placeholder="Acceptance criteria…"
              onChange={(event) => {
                setInput(event.target.value);
                prewarm();
                setLastConverted(false);
              }}
              onScroll={(event) => {
                const gutter = event.currentTarget.previousElementSibling?.firstElementChild;
                if (gutter instanceof HTMLElement)
                  gutter.style.transform = `translateY(-${event.currentTarget.scrollTop}px)`;
              }}
              onKeyDown={(event) => {
                if (event.key === "Tab") {
                  event.preventDefault();
                  const start = event.currentTarget.selectionStart;
                  const end = event.currentTarget.selectionEnd;
                  setInput(input.slice(0, start) + "    " + input.slice(end));
                  requestAnimationFrame(() =>
                    editor.current?.setSelectionRange(start + 4, start + 4),
                  );
                }
              }}
            />
            {dragging && (
              <div className="drop-overlay">
                <span className="flex items-center gap-3">
                  <Upload size={20} />
                  Drop CSV
                </span>
              </div>
            )}
          </div>
          <PageContext
            pro={isPro}
            disabled={loading}
            baseUrl={pageCtx.baseUrl}
            domContext={pageCtx.domContext}
            onChange={setPageCtx}
            onLocked={() => {
              setUpgradeNote("Custom URL & DOM selector grounding is available on Pro and Team plans");
              setUpgradeOpen(true);
            }}
          />
          <div className="editor-footer">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="tool-button gap-2 text-[11px] text-muted-foreground"
                data-accent="sky"
                disabled={loading}
                onClick={() => fileInput.current?.click()}
              >
                <Upload size={13} className="tool-icon" />
                Import CSV
              </Button>
              <span className="h-3 w-px bg-border" />
              <Button
                variant="ghost"
                size="sm"
                className="tool-button gap-2 text-[11px] text-muted-foreground"
                data-accent="amber"
                disabled={loading}
                onClick={() => {
                  setInput(EXAMPLE_INPUT);
                  setFilename("acceptance-criteria.txt");
                  setLastConverted(false);
                }}
              >
                <Sparkles size={13} className="tool-icon" />
                Example
              </Button>
              <span className="h-3 w-px bg-border" />
              <Button
                variant="ghost"
                size="sm"
                className="edge-toggle gap-1.5 text-[11px]"
                aria-pressed={edgeCases}
                disabled={loading}
                onClick={() => setEdgeCases((on) => !on)}
              >
                {edgeCases ? <Check size={12} className="edge-icon" /> : <ShieldAlert size={12} className="edge-icon" />}
                + Edge cases
              </Button>
            </div>
            <Button
              className="convert-button"
              data-current={upToDate || undefined}
              disabled={loading || identity.isPending}
              onClick={() => void convert()}
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Converting...
                </>
              ) : upToDate ? (
                <>
                  Up to date
                  <Check size={14} />
                </>
              ) : (
                <>
                  Convert
                  <ArrowRight size={14} />
                </>
              )}
            </Button>
          </div>
        </section>
            </ResizablePanel>
            <ResizableHandle
              withHandle
              className="pane-divider"
              onDoubleClick={() => splitRef.current?.setLayout({ input: 50, output: 50 })}
            />
            <ResizablePanel id="output" defaultSize="50%" minSize="25%">
        <section className="pane output-pane" aria-label="Output">
          <div className="pane-header">
            <span className="pane-label">
              <FileCode2 size={14} />
              {output ? filenameFor(outputFormat) : "Output"}
            </span>
            <FormatSwitch format={format} disabled={loading} onChange={setFormat} />
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                title={copied ? "Copied" : "Copy code"}
                aria-label="Copy code"
                disabled={!output || loading}
                onClick={() => void copy()}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                title="Download file"
                aria-label="Download file"
                disabled={!output || loading}
                onClick={download}
              >
                <Download size={15} />
              </Button>
              <OutputControls wrap={wordWrap} expanded={outputExpanded} onWrap={toggleWrap} onExpand={toggleOutput} />
            </div>
          </div>
          <div className="editor-body">
            <CodeView code={output} format={outputFormat} loading={loading} wrap={wordWrap} />
          </div>
          <div className="editor-footer">
            <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
              {loading ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  Converting
                </>
              ) : lastConverted ? (
                <>
                  <Check size={12} className="text-success" />
                  Converted
                </>
              ) : (
                <>
                  <Braces size={13} />
                  {FORMAT_INFO[format].short}
                </>
              )}
            </span>
            {output && (
              <span className="line-count">
                {output.split("\n").length} lines
              </span>
            )}
          </div>
        </section>
            </ResizablePanel>
          </ResizablePanelGroup>
        </main>
      ) : (
        <main className={`workspace ${outputExpanded ? "output-expanded" : ""}`}>
        <section
          className={`pane input-pane ${dragging ? "drag-active" : ""}`}
          aria-label="Input"
          onDragOver={(event) => {
            event.preventDefault();
            if (!loading) setDragging(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null))
              setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files[0];
            if (file && !loading) void upload(file);
            else setDragging(false);
          }}
        >
          <div className="pane-header">
            <span className="pane-label">
              <FileText size={14} />
              Input
            </span>
          </div>
          <div className="editor-body">
            <div className="line-gutter" aria-hidden="true">
              <div className="input-line-numbers">
                {input.split("\n").map((_, index) => (
                  <div key={index}>{index + 1}</div>
                ))}
              </div>
            </div>
            <textarea
              ref={editor}
              className="input-editor"
              aria-label="Acceptance criteria"
              wrap="off"
              value={input}
              spellCheck={false}
              disabled={loading}
              placeholder="Acceptance criteria…"
              onChange={(event) => {
                setInput(event.target.value);
                prewarm();
                setLastConverted(false);
              }}
              onScroll={(event) => {
                const gutter = event.currentTarget.previousElementSibling?.firstElementChild;
                if (gutter instanceof HTMLElement)
                  gutter.style.transform = `translateY(-${event.currentTarget.scrollTop}px)`;
              }}
              onKeyDown={(event) => {
                if (event.key === "Tab") {
                  event.preventDefault();
                  const start = event.currentTarget.selectionStart;
                  const end = event.currentTarget.selectionEnd;
                  setInput(input.slice(0, start) + "    " + input.slice(end));
                  requestAnimationFrame(() =>
                    editor.current?.setSelectionRange(start + 4, start + 4),
                  );
                }
              }}
            />
            {dragging && (
              <div className="drop-overlay">
                <span className="flex items-center gap-3">
                  <Upload size={20} />
                  Drop CSV
                </span>
              </div>
            )}
          </div>
          <PageContext
            pro={isPro}
            disabled={loading}
            baseUrl={pageCtx.baseUrl}
            domContext={pageCtx.domContext}
            onChange={setPageCtx}
            onLocked={() => {
              setUpgradeNote("Custom URL & DOM selector grounding is available on Pro and Team plans");
              setUpgradeOpen(true);
            }}
          />
          <div className="editor-footer">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="tool-button gap-2 text-[11px] text-muted-foreground"
                data-accent="sky"
                disabled={loading}
                onClick={() => fileInput.current?.click()}
              >
                <Upload size={13} className="tool-icon" />
                Import CSV
              </Button>
              <span className="h-3 w-px bg-border" />
              <Button
                variant="ghost"
                size="sm"
                className="tool-button gap-2 text-[11px] text-muted-foreground"
                data-accent="amber"
                disabled={loading}
                onClick={() => {
                  setInput(EXAMPLE_INPUT);
                  setFilename("acceptance-criteria.txt");
                  setLastConverted(false);
                }}
              >
                <Sparkles size={13} className="tool-icon" />
                Example
              </Button>
              <span className="h-3 w-px bg-border" />
              <Button
                variant="ghost"
                size="sm"
                className="edge-toggle gap-1.5 text-[11px]"
                aria-pressed={edgeCases}
                disabled={loading}
                onClick={() => setEdgeCases((on) => !on)}
              >
                {edgeCases ? <Check size={12} className="edge-icon" /> : <ShieldAlert size={12} className="edge-icon" />}
                + Edge cases
              </Button>
            </div>
            <Button
              className="convert-button"
              data-current={upToDate || undefined}
              disabled={loading || identity.isPending}
              onClick={() => void convert()}
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Converting...
                </>
              ) : upToDate ? (
                <>
                  Up to date
                  <Check size={14} />
                </>
              ) : (
                <>
                  Convert
                  <ArrowRight size={14} />
                </>
              )}
            </Button>
          </div>
        </section>
        <section className="pane output-pane" aria-label="Output">
          <div className="pane-header">
            <span className="pane-label">
              <FileCode2 size={14} />
              {output ? filenameFor(outputFormat) : "Output"}
            </span>
            <FormatSwitch format={format} disabled={loading} onChange={setFormat} />
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                title={copied ? "Copied" : "Copy code"}
                aria-label="Copy code"
                disabled={!output || loading}
                onClick={() => void copy()}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                title="Download file"
                aria-label="Download file"
                disabled={!output || loading}
                onClick={download}
              >
                <Download size={15} />
              </Button>
              <OutputControls wrap={wordWrap} expanded={outputExpanded} onWrap={toggleWrap} onExpand={toggleOutput} />
            </div>
          </div>
          <div className="editor-body">
            <CodeView code={output} format={outputFormat} loading={loading} wrap={wordWrap} />
          </div>
          <div className="editor-footer">
            <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
              {loading ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  Converting
                </>
              ) : lastConverted ? (
                <>
                  <Check size={12} className="text-success" />
                  Converted
                </>
              ) : (
                <>
                  <Braces size={13} />
                  {FORMAT_INFO[format].short}
                </>
              )}
            </span>
            {output && (
              <span className="line-count">
                {output.split("\n").length} lines
              </span>
            )}
          </div>
        </section>
        </main>
      )}
      <footer className="workspace-footer">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-2">
            <span className="status-dot" />
            {loading ? "Converting" : "Ready"}
          </span>
          <Button variant="ghost" size="sm" className="h-6 gap-1.5 px-1 text-[11px] text-muted-foreground" onClick={() => setFeedbackOpen(true)}>
            <MessageSquare className="size-3" /> Send Feedback
          </Button>
        </div>
        {isPro ? (
          <span className="quota-pill" data-state="unlimited">
            <span className="quota-dot" />
            Unlimited conversions
          </span>
        ) : (
          (() => {
            const total = user ? FREE_MONTHLY_LIMIT : GUEST_LIMIT;
            const state = remaining <= 0 ? "empty" : remaining === 1 ? "low" : "ok";
            const body = (
              <>
                <span className="quota-bar" aria-hidden="true">
                  {Array.from({ length: total }, (_, i) => (
                    <span key={i} data-on={i < remaining} />
                  ))}
                </span>
                <span>
                  <b className="font-semibold tabular-nums">
                    {remaining} / {total}
                  </b>{" "}
                  {user ? "conversions this month" : "guest conversions"}
                </span>
              </>
            );
            return state === "empty" ? (
              <button
                type="button"
                className="quota-pill"
                data-state={state}
                onClick={() => (user ? setUpgradeOpen(true) : setAuthOpen(true))}
              >
                {body}
              </button>
            ) : (
              <span className="quota-pill" data-state={state}>
                {body}
              </span>
            );
          })()
        )}
      </footer>
      <input
        ref={fileInput}
        className="hidden"
        type="file"
        accept=".csv,text/csv"
        aria-label="Import CSV file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
          event.target.value = "";
        }}
      />
      <HistoryDrawer
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        conversions={history}
        loading={Boolean(user) && account.isPending}
        onSelect={restore}
      />
      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        user={user}
        used={used}
        pro={isPro}
        planName={account.data?.plan === "team" ? "Team" : "Pro"}
        onFeedback={() => { setAuthOpen(false); setFeedbackOpen(true); }}
      />
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} format={format} email={user?.email ?? null} />
      <UpgradeDialog
        open={upgradeOpen}
        onOpenChange={(open) => {
          setUpgradeOpen(open);
          if (!open) setUpgradeNote(null);
        }}
        note={upgradeNote}
        signedIn={Boolean(user)}
        onSignIn={() => setAuthOpen(true)}
      />
      <Toaster position="bottom-right" theme={light ? "light" : "dark"} />
    </div>
  );
}
