import Papa from "papaparse";

export type TargetFormat = "playwright" | "gherkin";
export const MAX_INPUT_LENGTH = 15_000;
export const GUEST_LIMIT = 3;
export const FREE_MONTHLY_LIMIT = 5;

export function validateInput(input: string): string | null {
  if (!input.trim()) return "Add acceptance criteria to convert.";
  if (input.length > MAX_INPUT_LENGTH) return "Keep your input under 15,001 characters.";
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
  return format === "playwright" ? "test_scenarios.py" : "scenarios.feature";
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
