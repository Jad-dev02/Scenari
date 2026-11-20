import { describe, expect, it } from "vitest";
import { validateGeneratedCode } from "./validate-code";

describe("Executable scaffold validation", () => {
  it("accepts Python tests and rejects invalid Python syntax", () => {
    expect(
      validateGeneratedCode(
        'from playwright.sync_api import Page, expect\n\ndef test_sign_in(page: Page):\n    page.goto("/login")\n',
        "playwright",
      ),
    ).toBe(true);
    expect(
      validateGeneratedCode(
        "from playwright.sync_api import Page\ndef test_broken(\n    if :\n",
        "playwright",
      ),
    ).toBe(false);
  });
  it("accepts Gherkin scenarios and rejects missing features", () => {
    expect(
      validateGeneratedCode(
        "Feature: Login\n  Scenario: Valid login\n    Given I open the login page\n    When I sign in\n    Then I see the workspace\n",
        "gherkin",
      ),
    ).toBe(true);
    expect(validateGeneratedCode("Scenario: Missing feature\n  Given I sign in", "gherkin")).toBe(
      false,
    );
  });
  it("rejects prose wrappers rather than exporting them", () => {
    expect(validateGeneratedCode("```gherkin\nFeature: Login\n```", "gherkin")).toBe(false);
  });
});
