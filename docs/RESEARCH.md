# Probe — Market & Add-on Research

Research snapshot: January 2027. Used to position Probe and choose its differentiators.

## 1. Existing tools

| Tool | Strengths | Gaps Probe can own |
|---|---|---|
| **Playwright + Test Agents** (planner, generator, healer, MCP) | Best runner, auto-wait, tracing, codegen; 100k+ GitHub stars; real code you own. | Dev-oriented; no turnkey product dashboard, history, or app memory out of the box. |
| **Cypress / Checkly** | Cypress DX/debugging; Checkly Playwright checks as monitors + AI failure analysis. | Cypress is a different runtime; Checkly is cloud/monitoring-first, not a local script factory. |
| **Momentic** | Strong AI UX; natural-language steps → YAML in repo, self-healing, PR checks, web/mobile, MCP. | Paid SaaS/usage; YAML abstraction instead of Playwright code as primary artifact; narrower browser matrix. |
| **QA Wolf** | Managed agents + humans; exportable Playwright/Appium; CI selection, bug filing, MCP. | Managed service + per-run cost; overkill for local-first QA ownership. |
| **mabl / Testim / Applitools** | Enterprise self-heal, visual AI, reporting, integrations. | Vendor lock-in, proprietary platforms, cost. |
| **Assrt** | `npx @m13v/assrt discover <url>`; a11y-tree + vision crawl; NL → Playwright; self-hosted MIT; MCP. | Narrow CLI/discovery focus; limited dashboard/reporting depth. |
| **Raiken** | Local-first CLI + dashboard; code graph indexing; live DOM capture; streaming generation. | Early-stage; limited framework graph depth, CI/reporting ecosystem. |
| **Specwright** | Local, Playwright-BDD (Gherkin + steps), self-healing, MCP, Claude-session based. | BDD artifact format, not plain `.spec.ts`; single-agent dependency. |
| **AegisRunner** | URL crawl → specs + a11y/SEO/security/perf audits; web + native. | SaaS scan flow; broad but shallow per-pack depth. |
| **Plaintest** | URL → flow graph (screen thumbnails + navigation arrows) → tests; console/JS/request capture. | Hosted, capped screens/tests, limited code ownership. |
| **Sorify** (Rakuten, Apache 2.0) | NL → agent → Playwright runs; dashboard, schedules, screenshots, healing, Teams/email, auth reuse, coverage. | Test artifact abstraction, lighter repo awareness and TUI. |
| **GoTest / wrighttest / aidlc-testagent** | Step-by-step generation, no-code recorder, MCP-driven agent loop with plan confirmation and self-heal. | Fragmented UX; not a unified CLI-TUI + live browser + dashboard workbench. |

## 2. What the category is missing (Probe's wedge)

1. **Unified CLI TUI + web dashboard parity** — most tools pick one.
2. **Live browser operation streaming** with step timeline in both terminal and dashboard.
3. **Repo + URL dual grounding** with a real multi-framework code graph, not just DOM snapshots.
4. **Code-first ownership** (real `.spec.ts`) *plus* AI code review and bug triage inside the same loop.
5. **Local-first, BYO model, no lock-in**, with serious QA/CI outputs (JUnit, HTML, Slack/Discord, PR comments).
6. **Transparent approval gates** and a heal-review queue instead of silent auto-mutation.

## 3. Add-on packs alongside Playwright

| Pack | Value | Phase |
|---|---|---|
| Playwright trace / video / screenshot / network | Core evidence for debugging & AI triage | MVP (must) |
| `@axe-core/playwright` | Automated WCAG accessibility checks per page/flow | MVP |
| Link health / dead-link crawl | Fast site-health signal | MVP |
| Console errors + failed requests collector | Catches runtime JS/network breakage | MVP |
| `@faker-js/faker` | Deterministic, realistic test data | MVP |
| `dotenv` + OS keychain | Safe env/credential handling | MVP |
| Lighthouse (`playwright-lighthouse` / CLI) | Perf, SEO, best practices | V1 |
| Visual regression (Playwright snapshots / Argos / Lost Pixel) | Catch unintended UI drift | V1/V2 |
| MSW / Playwright `route` | Mock unstable third parties, simulate edge cases | V1 |
| Zod / AJV | API/response schema assertions | V1 |
| Mailpit / MailHog (or Mailosaur adapter) | Email OTP / magic-link flows | V1 |
| Allure Report | Rich historical test reporting | V1 (optional) |
| OWASP ZAP baseline (passive, opt-in) | Basic security smoke on authorized targets | V2 (careful scope) |
| Playwright MCP server / Probe MCP server | Let external coding agents drive Probe | V1/V2 |

**Pack design principle:** core stays lean; everything above is implemented behind the typed `ProbePack` interface so users enable only what they need.
