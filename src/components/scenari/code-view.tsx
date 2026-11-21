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
}: {
  code: string;
  format: TargetFormat;
  loading: boolean;
}) {
  const highlighted = useMemo(() => {
    const language = FORMAT_INFO[format].language;
    const grammar = Prism.languages[language];
    return grammar
      ? Prism.highlight(code, grammar, language)
      : code.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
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
    <div className="code-scroll" aria-busy={loading}>
      <div className="code-content">
        <div className="line-gutter" aria-hidden="true">
          {code.split("\n").map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <pre className="code-view">
          <code data-testid="generated-code" dangerouslySetInnerHTML={{ __html: highlighted }} />
        </pre>
      </div>
    </div>
  );
}
