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

describe("TypeScript validation", () => {
  it("accepts Playwright TS and rejects broken syntax", () => {
    expect(validateGeneratedCode('import { test, expect } from "@playwright/test";\ntest("a", async ({ page }) => {\n  await page.goto("/");\n});\n', "playwright_ts")).toBe(true);
    expect(validateGeneratedCode('import { test } from "@playwright/test";\ntest("a", async ({ page }) => {\n', "playwright_ts")).toBe(false);
  });
  it("accepts Cypress TS", () => {
    expect(validateGeneratedCode('describe("x", () => {\n  it("y", () => {\n    cy.visit("/");\n  });\n});\n', "cypress")).toBe(true);
  });
});

describe("enterprise formats", () => {
  it("accepts NUnit Playwright C#", () =>
    expect(validateGeneratedCode('using Microsoft.Playwright;\nusing NUnit.Framework;\npublic class TestScenarios : PageTest {\n  [Test]\n  public async Task Opens() { await Page.GotoAsync("/"); }\n}\n', "playwright_csharp")).toBe(true));
  it("rejects unbalanced Java", () =>
    expect(validateGeneratedCode("import org.junit.jupiter.api.*;\nimport org.openqa.selenium.*;\npublic class TestScenarios {\n  @Test void a() {\n}\n", "selenium_java")).toBe(false));
});
