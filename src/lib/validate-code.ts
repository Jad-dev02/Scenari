import { parser as pythonParser } from "@lezer/python";
import { AstBuilder, GherkinClassicTokenMatcher, Parser } from "@cucumber/gherkin";
import { IdGenerator } from "@cucumber/messages";
import type { TargetFormat } from "./scenari";

export function validateGeneratedCode(code: string, format: TargetFormat): boolean {
  if (!code.trim() || code.includes("```")) return false;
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
