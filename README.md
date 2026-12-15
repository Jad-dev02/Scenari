# Scenari

**Turn user stories and acceptance criteria into runnable end-to-end test scripts in seconds.**

**Live App:** [pixel-perfect-replay-35098.lovable.app](https://pixel-perfect-replay-35098.lovable.app)

---

## Overview

Scenari is a web application built for QA engineers, SDETs, and developers to convert plain-text user stories and acceptance criteria into clean, production-ready automated test suites—grounded in real DOM context when provided, with optional edge-case generation and batch CSV processing.

## Key Features.

- **7 Target Frameworks & Languages:**
  - **Playwright:** Python (`pytest`), TypeScript, C# (`NUnit`), and Java (`JUnit 5`)
  - **Cypress:** TypeScript
  - **Selenium:** Java (`JUnit 5`)
  - **BDD:** Gherkin (`.feature`)
- **DOM Selector Grounding (`Page Context`):** Paste a target URL and raw HTML/DOM snippet so generated tests use real selectors instead of guessed placeholders.
- **One-Click Edge Cases:** Automatically expand happy-path acceptance criteria into negative, boundary, and validation test cases.
- **Batch CSV Conversion:** Import multiple user stories at once via CSV and export structured test suites.
- **Split-Pane Workspace:** Responsive side-by-side editor with Dark/Light themes, word-wrap toggle, full-width output expansion, conversion history, and single-click copy/download.
- **Account Tiers & Billing:** Guest and Free tiers with quota tracking, plus Pro and Team plans powered by Stripe subscriptions and Supabase Row-Level Security (RLS).

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui
- **Backend & Database:** Supabase (PostgreSQL, Row-Level Security, Edge Functions)
- **Payments:** Stripe Checkout & Customer Portal

## Local Development

Requires [Node.js](https://nodejs.org/) (v18+) and `npm`:

```sh
git clone [https://github.com/Jad-dev02/pixel-perfect-replay-35098.git](https://github.com/Jad-dev02/pixel-perfect-replay-35098.git)
cd pixel-perfect-replay-35098
npm install
npm run dev
