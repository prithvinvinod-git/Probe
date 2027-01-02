# Probe — UI/UX Prototype Prompt (Reference)

Use this file to generate a **parallel design prototype** (Figma AI, v0, Lovable, Galileo, Stitch, etc.) while the core product is being built. This is a reference artifact, not a locked spec.

## How to use

1. Copy the **Master prompt** section below into your design/prototyping tool.
2. Generate the **PWA dashboard** first (dark mode), then the **TUI** as a secondary frame.
3. Keep the prototype aligned with `docs/UX_PLAN.md` and `docs/DECISIONS.md`.
4. Treat the prototype as visual direction; implementation may simplify for Phase 2–7.

---

## Master prompt

Design a **local-first developer workbench** called **Probe** — an AI Playwright testing tool for QA/SDET engineers. The product combines a Claude-Code-like terminal workflow with a modern web dashboard. Create a high-fidelity, dark-first desktop prototype (1440px width) with clean, technical, trustworthy visual style.

### Product context

- Probe turns a web app URL + optional source repo into real Playwright `.spec.ts` tests.
- Core loop: **scan → plan → generate → run → report**.
- Users can watch the browser run live, approve an AI test plan, review a code diff, and see JUnit/HTML-style results.
- Two first-class interfaces share the same backend: a **Next.js PWA dashboard** and a **terminal TUI**.
- Tone: evidence over claims, calm/quiet UI, strong status colors only for meaning (pass/fail/flaky/warn).

### Visual direction

- Dark-first developer aesthetic (neutral slate/graphite surfaces, subtle borders, one accent color: electric cyan or blue).
- Semantic colors: green=pass, red=fail/error, amber=flaky/warn, cyan=running/active.
- Typography: clean sans for UI (Inter/Geist style), monospace for code, locators, timestamps, IDs, URLs.
- Dense but readable; no decorative gradients/noise; high contrast (WCAG AA).
- Components: left rail nav, top bar, cards, tables, code/diff panels, timeline, live frame canvas, badges, toasts, empty states.

### Screens to prototype (PWA)

#### 1) Overview / Home
- Left rail: Overview, Projects, Runs, Studio, App Map, Packs, Settings.
- Top bar: project switcher, environment selector (`dev/staging/ci`), AI model badge (`gpt-4o`), `Run URL` primary button, connection status pill.
- Hero row: “Run a URL” input + `Scan & Generate` button.
- Stats cards: Pass rate, Last run status, Flaky tests, Open findings.
- Recent runs table: run id, project, status, duration, tests passed/failed, time.
- “Needs attention” panel: failing specs, flaky top 3, app bug suspects.

#### 2) Run Detail + Live Browser (signature screen)
- Two-column layout.
- Left: **Live Browser** panel showing a streamed frame/screenshot of the app under test, with mode toggle (`Stream`, `Snapshots`, `Headed`, `noVNC`), fps badge, URL bar, and “Open in browser” action.
- Right: run header (Run #482, RUNNING, elapsed time, cancel button).
- Right: **Step timeline** with icons and status (passed/running/failed), step title, locator/action, duration.
- Bottom tabs: Console, Network, Errors, Trace, Video, Artifacts.
- Show a failed step example with error message and “AI diagnosis: test bug / product bug / flaky” chip.

#### 3) Script Studio (prompt → code)
- Left: goal prompt box (“Test checkout with invalid promo code”), context chips (AppMap, CodeGraph, auth profile), `Generate plan` button.
- Middle: editable test plan list with P0/P1/P2 priorities and approve/edit controls.
- Right: generated Playwright `.spec.ts` editor (monospace) with inline AI review annotations (warning: brittle locator, missing assertion).
- Footer actions: `Review diff`, `Save spec`, `Run`.

#### 4) Diff Approval
- Split diff viewer for generated/changed `.spec.ts`.
- Per-hunk accept/reject.
- Right-side review panel: quality score, warnings (no secrets, no waitForTimeout, locator stability), approval checklist.
- Primary action: `Approve & Run`. Secondary: `Request changes`, `Cancel`.

#### 5) App Map
- Graph/canvas of crawled pages as nodes with small thumbnails.
- Edges show navigation/actions.
- Side panel: selected page details (URL, interactive elements, forms, a11y findings, linked code routes/components).
- Action: `Generate test for this flow`.

#### 6) Projects & Environments
- Project cards/list with repo path, base URL, last indexed time.
- Environment table: name, base URL, auth profile, secret refs (masked).
- Config preview panel for `probe.config.ts` (read-only snippet).

#### 7) Settings
- Sections: AI Provider (BYO key), Model, Limits/Budgets, Auth Profiles, Integrations (Slack/Discord/GitHub PR), Artifact retention, Docker/Doctor status.
- Secrets shown as masked references only (`OPENAI_API_KEY=••••••`), never raw values.

#### 8) Empty / Preflight Error state
- “Probe Doctor” checklist UI with pass/warn/fail rows and fix commands.
- Example failures: Docker daemon not running, Postgres unavailable, Playwright browsers missing.
- Clear CTA: `Run doctor`, `Copy fix command`.

### TUI frame (secondary)

Design one terminal window frame (dark) showing:
- Header: `probe • my-app • https://app.local • gpt-4o`
- Pipeline steps: SCAN ✓, PLAN ✓, GENERATE waiting approval, RUN pending, REPORT pending
- Test plan list with P0/P1/P2
- Command bar: `[a] Approve  [e] Edit  [x] Cancel  [?] Help`
- Live run variant: step list + small ASCII/frame placeholder + errors panel + status bar.

### Interaction notes

- Approval gates are explicit: plan approval and diff approval.
- Live view updates in real time; timeline and frame stay in sync.
- Every failure links to evidence (screenshot/trace/console/network).
- Keyboard friendly: command palette (`⌘K`), `j/k` navigation, `a` approve, `r` run.

### Deliverable

Produce a clickable prototype with the 8 PWA screens + 1 TUI frame, consistent components, and realistic sample data for an e-commerce demo app (`https://shop.demo.local`). Include empty/loading/error/success states where relevant.
