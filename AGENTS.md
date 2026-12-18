<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Scenari architecture

- Feedback uses a public server function with optional verified bearer identity and trusted edge IP hashing; service-only PostgreSQL submission locks both identity scopes atomically before inserting, so clients cannot forge metadata, read messages, or race the rolling quota.

- Keep the working canvas at `/`; account and history are overlays so conversion context is preserved.
- Run AI through TanStack server functions returning a ReadableStream of typed events from a server-only generation module, not Edge Functions; streaming shows code instantly and keeps one deployment with protected gateway credentials.
- Reserve quota atomically in PostgreSQL through service-only functions after JWT, payload, entitlement and rolling user/IP burst checks; clients cannot invoke reservation RPCs or edit plans/usage because that bypasses server safeguards.
- Encode user story, base URL and DOM as XML-delimited data under server-owned system instructions; why: pasted text must not escape data boundaries or override conversion rules.
- Keep guest UI history in session state, with server-enforced guest reservations; authenticated history is owner-scoped in Cloud.
- Validate Python and Gherkin with pure JavaScript parsers before saving or exporting; the production Worker cannot run a Python subprocess.
- Keep UI identity transitions subscribed only at the root and query identity with getUser; ordinary token refreshes must not invalidate private data.
- Keep workspace height bounded by the viewport with nonshrinking action bars; each editor owns its scrolling and output numbers share the code scroll surface to prevent drift.
- Observe the Input pane and a hidden full format-bar measurement with ResizeObserver, collapsing whenever the header lacks comfortable space; use pane container queries for footer wrapping because dragging changes pane width independently of the viewport.
- Render code as tokenized logical rows with row-owned number gutters so soft wrapping preserves syntax highlighting and number alignment; remember wrapping locally and expand Output through collapsible panels without losing editor state.
- Billing uses the user's own Stripe account: checkout/portal are authenticated server functions and `/api/public/stripe-webhook` (signature-verified) is the only writer of `plan_tier` (free | pro | team, tier read from Checkout metadata); every non-free tier is unlimited; why: plan changes must come from Stripe, never the client.
- Accept only live, signed, paid subscription Checkout events with matching owner metadata and explicit paid tiers; return 500 for failed entitlement writes so Stripe retries instead of silently losing updates.
- Keep privileged billing helpers in server-only modules and owner reads on the authenticated client; why: exported server-function modules also enter the browser graph.
- Billing return URLs accept only exact project-owned origins or server-configured custom domains, falling back to the published app; why: other sites on the same hosting suffix are not trusted.
