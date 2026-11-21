import { useMemo } from "react";
import Prism from "prismjs";
import "prismjs/components/prism-python";
import "prismjs/components/prism-gherkin";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-csharp";
import "prismjs/components/prism-java";
import { Code2, Loader2 } from "lucide-react";
import { FORMAT_INFO, type TargetFormat } from "@/lib/scenari";

export function CodeView({
  code,
  format,
  loading,
  wrap = false,
}: {
  code: string;
  format: TargetFormat;
  loading: boolean;
  wrap?: boolean;
}) {
  const lines = useMemo(() => {
    const language = FORMAT_INFO[format].language;
    const grammar = Prism.languages[language];
    const rows: { text: string; classes: string }[][] = [[]];
    function append(value: string | Prism.Token | (string | Prism.Token)[], classes = "") {
      if (Array.isArray(value)) { value.forEach((part) => append(part, classes)); return; }
      if (typeof value !== "string") {
        append(value.content, `${classes} token ${value.type}`);
        return;
      }
      value.split("\n").forEach((text, index) => {
        if (index) rows.push([]);
        rows.at(-1)?.push({ text, classes });
      });
    }
    append(grammar ? Prism.tokenize(code, grammar) : code);
    return rows;
  }, [code, format]);
  if (!code)
    return (
      <div className="output-empty" role="status">
        <div className="empty-code-mark">
          {loading ? (
            <Loader2 size={22} className="animate-spin" />
          ) : (
            <Code2 size={24} strokeWidth={1.3} />
          )}
        </div>
        <p>{loading ? "Converting…" : "Awaiting conversion"}</p>
      </div>
    );
  return (
    <div className={`code-scroll ${wrap ? "code-wrapped" : ""}`} aria-busy={loading}>
      <div className="code-content">
        <pre className="code-view">
          <code data-testid="generated-code">{lines.map((parts, index) => (
            <span className="code-line" data-line={index + 1} key={index}>
              <span className="code-line-text">{parts.map((part, i) => <span key={i} className={part.classes}>{part.text}</span>)}{index < lines.length - 1 ? "\n" : ""}</span>
            </span>
          ))}</code>
        </pre>
      </div>
    </div>
  );
}
