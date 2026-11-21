import Papa from "papaparse";

export const TARGET_FORMATS = [
  "playwright",
  "playwright_ts",
  "cypress",
  "gherkin",
  "playwright_csharp",
  "playwright_java",
  "selenium_java",
] as const;
export const PRIMARY_FORMATS = ["playwright", "playwright_ts", "cypress", "gherkin"] as const;
export const MORE_FORMATS = ["playwright_csharp", "playwright_java", "selenium_java"] as const;
export type TargetFormat = (typeof TARGET_FORMATS)[number];
export function isTargetFormat(value: unknown): value is TargetFormat {
  return typeof value === "string" && (TARGET_FORMATS as readonly string[]).includes(value);
}
export const FORMAT_INFO: Record<
  TargetFormat,
  {
    label: string;
    sub?: string;
    short: string;
    filename: string;
    language: string;
    prompt: string;
    accent: "sky" | "indigo" | "emerald" | "amber" | "violet" | "orange" | "teal";
  }
> = {
  playwright: { label: "Playwright", sub: "(Python)", short: "Python · Playwright", filename: "test_scenarios.py", language: "python", prompt: "Python Playwright", accent: "sky" },
  playwright_ts: { label: "Playwright", sub: "(TS)", short: "TypeScript · Playwright", filename: "test_scenarios.spec.ts", language: "typescript", prompt: "TypeScript Playwright Test", accent: "indigo" },
  cypress: { label: "Cypress", sub: "(TS)", short: "TypeScript · Cypress", filename: "test_scenarios.cy.ts", language: "typescript", prompt: "TypeScript Cypress", accent: "emerald" },
  playwright_csharp: { label: "Playwright", sub: "(C#)", short: "C# · Playwright", filename: "TestScenarios.cs", language: "csharp", prompt: "C# Playwright", accent: "violet" },
  playwright_java: { label: "Playwright", sub: "(Java)", short: "Java · Playwright", filename: "TestScenarios.java", language: "java", prompt: "Java Playwright", accent: "orange" },
  selenium_java: { label: "Selenium", sub: "(Java)", short: "Java · Selenium", filename: "TestScenarios.java", language: "java", prompt: "Java Selenium WebDriver", accent: "teal" },
  gherkin: { label: "Gherkin", short: "Gherkin · .feature", filename: "scenarios.feature", language: "gherkin", prompt: "Gherkin", accent: "amber" },
};
export const MAX_INPUT_LENGTH = 12_000;
export const GUEST_LIMIT = 3;
export const FREE_MONTHLY_LIMIT = 5;

export function validateInput(input: string): string | null {
  if (!input.trim()) return "Add acceptance criteria to convert.";
  if (input.length > MAX_INPUT_LENGTH) return "Keep your input to 12,000 characters or fewer.";
  return null;
}

export function remainingConversions(used: number, signedIn: boolean): number {
  return Math.max(0, (signedIn ? FREE_MONTHLY_LIMIT : GUEST_LIMIT) - used);
}

export function currentMonthlyUsage(used: number, month: string, now = new Date()): number {
  return month.slice(0, 7) === now.toISOString().slice(0, 7) ? used : 0;
}

export function parseCsv(text: string): string {
  const result = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
  if (result.errors.length)
    throw new Error("This CSV could not be read. Check its rows and quotes.");
  if (result.data.length < 2) throw new Error("The CSV needs a header and at least one test row.");
  const headers = result.data[0];
  if (!headers) throw new Error("The CSV is empty.");
  if (result.data.some((row) => row.length !== headers.length))
    throw new Error("Each CSV row must match the header columns.");
  return result.data
    .slice(1)
    .map(
      (row, index) =>
        `Test case ${index + 1}\n${headers.map((header, column) => `${header.trim() || `Column ${column + 1}`}: ${row[column] ?? ""}`).join("\n")}`,
    )
    .join("\n\n");
}

export function filenameFor(format: TargetFormat): string {
  return FORMAT_INFO[format].filename;
}

export const EXAMPLE_INPUT = `User authentication

As a user, I want to sign in to my account
so that I can access my workspace.

Acceptance criteria

1. A user can sign in with a valid email and password.
2. Successful sign-in opens the workspace.
3. Invalid credentials show an error message.
4. Email and password are required.
5. The password is hidden by default.
6. A user can sign out from their account menu.`;

export const BATCH_NOTE = "Batch conversion of multiple stories is available on the Team plan.";

/** Counts distinct user stories: "As a/an ..." lines, CSV "Test case N" rows, or "---" separated blocks. */
export function countStories(input: string): number {
  const asA = (input.match(/^\s*(?:[-*]\s*)?as an? \S/gim) ?? []).length;
  const rows = (input.match(/^Test case \d+$/gm) ?? []).length;
  const blocks = input.split(/^\s*-{3,}\s*$/m).filter((part) => part.trim()).length;
  return Math.max(asA, rows, blocks);
}
