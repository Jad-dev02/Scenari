import { parser as pythonParser } from "@lezer/python";
import { parser as jsParser } from "@lezer/javascript";
import { AstBuilder, GherkinClassicTokenMatcher, Parser } from "@cucumber/gherkin";
import { IdGenerator } from "@cucumber/messages";
import type { TargetFormat } from "./scenari";

export function validateGeneratedCode(code: string, format: TargetFormat): boolean {
  if (!code.trim() || code.includes("```")) return false;
  if (format === "playwright_csharp" || format === "playwright_java" || format === "selenium_java") {
    if (!balancedBraces(code) || !/\bclass\s+\w+/.test(code)) return false;
    if (format === "playwright_csharp")
      return /using\s+Microsoft\.Playwright/.test(code) && /\[(Test|TestMethod)\]/.test(code);
    if (!/@Test\b/.test(code) || !/import\s+org\.junit\.jupiter/.test(code)) return false;
    return format === "playwright_java"
      ? /import\s+com\.microsoft\.playwright/.test(code)
      : /import\s+org\.openqa\.selenium/.test(code);
  }
  if (format === "playwright") {
    let invalid = false;
    pythonParser.parse(code).iterate({
      enter(node) {
        if (node.type.isError) invalid = true;
      },
    });
    return (
      !invalid &&
      /def test_[a-zA-Z0-9_]+\(/.test(code) &&
      /from playwright\.sync_api import/.test(code)
    );
  }
  if (format === "playwright_ts" || format === "cypress") {
    let invalid = false;
    jsParser
      .configure({ dialect: "ts" })
      .parse(code)
      .iterate({
        enter(node) {
          if (node.type.isError) invalid = true;
        },
      });
    if (invalid) return false;
    return format === "playwright_ts"
      ? /from ["']@playwright\/test["']/.test(code) && /\btest\(/.test(code)
      : /\bdescribe\(/.test(code) && /\bit\(/.test(code) && /\bcy\./.test(code);
  }
  try {
    const document = new Parser(
      new AstBuilder(IdGenerator.incrementing()),
      new GherkinClassicTokenMatcher(),
    ).parse(code);
    return Boolean(
      document.feature &&
      document.feature.children.length > 0 &&
      /\bScenario(?: Outline)?:/.test(code),
    );
  } catch {
    return false;
  }
}

/** Checks braces, brackets and parens balance outside strings and comments (C-family languages). */
function balancedBraces(code: string): boolean {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  for (let i = 0; i < code.length; i++) {
    const ch = code[i]!;
    const next = code[i + 1];
    if (ch === "/" && next === "/") { while (i < code.length && code[i] !== "\n") i++; continue; }
    if (ch === "/" && next === "*") { const end = code.indexOf("*/", i + 2); if (end < 0) return false; i = end + 1; continue; }
    if (ch === '"' && code.startsWith('"""', i)) { const end = code.indexOf('"""', i + 3); if (end < 0) return false; i = end + 2; continue; }
    if (ch === '"' || ch === "'") {
      const verbatim = ch === '"' && code[i - 1] === "@";
      i++;
      while (i < code.length && code[i] !== ch) { if (code[i] === "\\" && !verbatim) i++; i++; }
      if (i >= code.length) return false;
      continue;
    }
    if (ch === "(" || ch === "[" || ch === "{") stack.push(ch);
    else if (ch in pairs) { if (stack.pop() !== pairs[ch]) return false; }
  }
  return stack.length === 0;
}
