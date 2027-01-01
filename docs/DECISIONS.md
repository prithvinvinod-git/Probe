# Probe — Locked Decisions (Q&A Sessions 1 & 2)

Status: **LOCKED v1** — use this as the source of truth when writing `architecture.md`, planning files, and when instructing the OpenCode build agent. Any change here must be recorded as an ADR (see `architecture.md`).

## 1. Product identity

| Decision | Choice |
|---|---|
| Product shape | **Local-first CLI + local dashboard**. No cloud account required; BYO AI key / local model. |
| Primary user | **QA / SDET engineer** (not the solo indie dev). Expects code ownership, CI integration, assertions, artifacts, reporting. |
| Test artifact | **Real Playwright `.spec.ts` files** — editable, committable, runnable with `npx playwright test`. No proprietary DSL as primary truth. |
| Core value prop | AI-backed script generation **+ code review** from URL, repo, or both; live browser execution you can watch; full TUI parity with the dashboard. |
| Positioning | Local-first, script-owning AI Playwright workbench. Playwright + test agents + dashboard + repo memory + CI reporting in one tool. |
| Distribution | **Open-source npm CLI + local UI**, MIT license. |
| Platform roadmap | **Next.js PWA first** → Electron wraps the same build → React Native Android only if needed. |

## 2. AI & context

| Decision | Choice |
|---|---|
| AI providers | **BYO key, multi-provider + local model**: OpenAI, Anthropic, Google, OpenRouter, Ollama / OpenAI-compatible local endpoints. |
| App context | **URL + repo (both)**. Repo access: **local folder + Git URL/PAT first**, then **GitHub App OAuth** in a later phase. |
| Repo extraction | **Mixed**: routes, components, forms, `data-testid`, API calls, configs **+ full multi-framework code graph / dependency analysis from day one**, with strict resource budgets and incremental caching. |
| AI review focus | **Generated-test quality + app bug triage** (flakiness, brittle locators, missing assertions, isolation, secrets AND real product bugs surfaced by runs). |
| Approval gates | **Approve plan + review diff before run**; `--yes` / config policy for CI auto mode. |

## 3. Execution & UX

| Decision | Choice |
|---|---|
| `probe run <webappurl>` | **Full loop**: `scan → plan → generate → run → report` (saves specs + artifacts). |
| Runner | **Spawn `@playwright/test` + custom reporter over SSE/WS**. Real `playwright.config`, not a reimplemented driver. |
| Live browser view | **WebRTC / custom WebSocket frame stream**; **all three modes configurable**: (1) WS/WebRTC stream, (2) step snapshots + video, (3) headed host browser. |
| Terminal UI | **Full TUI parity** with the dashboard (Claude Code / OpenCode CLI style), plus non-interactive CI flags (JSON / JUnit / quiet). |
| Workspace layout | **User picks per project in `probe.config.ts`** (spec dir, `.probe/` artifacts/cache, reports). |
| First add-on packs | **a11y (axe) + link health + console/network errors**, built-in with a **plugin registry interface** for external packs. |
| Auth & secrets | **Guided interactive login capture** (`storageState`) **+ env vars / OS keychain** for CI. Never write secrets into specs. |
| First integrations | **JUnit XML + HTML report + Slack/Discord + GitHub PR comment**. |

## 4. Infrastructure, packaging & safety

| Decision | Choice |
|---|---|
| Stack | **Node.js + TypeScript, Next.js dashboard, Postgres**. |
| Local Postgres | **Require Docker everywhere** (Docker Compose Postgres + optional external `DATABASE_URL`). |
| Cross-arch install | **npm global + npx + multi-arch Docker image + `probe doctor`** for Windows / macOS / Linux on x64 & arm64. |
| Resource target | **Lean local defaults** (<= 8 GB RAM laptop; bounded crawl depth/pages, bounded workers, incremental index cache). |
| Naming | CLI binary `probe`, config `probe.config.ts`, metadata dir `.probe/`, MIT. **npm name `probe` is taken** → publish as **`@probe/cli`** with `bin: probe`. |
| Security (non-negotiable) | No secrets in specs, SSRF guard on crawl targets, never auto-run repo install/build scripts, redacted traces/screenshots/logs, no telemetry by default. |
| Build handoff | User will run the **OpenCode build agent** from these docs; install/setup must be planned for **all processor architectures**. |

## 5. Resolved tensions (locked in Q&A Session 3)

1. **Code graph vs. lean defaults → Interface-first + deep core adapters.**
   - Build the full multi-framework `RepoIndexer` architecture, incremental content-hash cache, and `IndexBudget` caps from day one. Ship **deep AST/graph adapters for Next.js and React/Vite first**, with heuristic fallbacks for other frameworks; add deeper per-framework adapters incrementally via the `FrameworkAdapter` interface without rework.
2. **Docker required vs. all architectures → Keep Docker required + multi-arch images.**
   - One Postgres dialect everywhere; multi-arch `postgres:16-alpine` and Playwright runner images (`linux/amd64,linux/arm64` via buildx); `docker-compose.yml` with healthcheck; `probe doctor` checks Docker daemon, platform/arch, migrations, and browser compatibility. No SQLite/PGlite branch. Windows requires Docker Desktop + WSL2 backend.
3. **WebRTC/WS live stream vs. lean implementation → WS frame stream baseline + WebRTC upgrade.**
   - Baseline: throttled CDP/screenshot frames + typed step events over WebSocket. WebRTC is an opt-in low-latency upgrade. Headed-host and Docker/noVNC modes remain configurable so all three live-view modes work.
4. **npm name collision → `@probe/cli` with `bin: "probe"`.**
   - Verified free on npm as of 2027-01-01; existing `probe@2.2.0` has no `bin` entry, so no current global binary conflict. `probe doctor` and publish checks guard against future collisions.

## 6. Open items (not yet decided — carry into build planning)

- Exact GitHub repo / org name, npm publisher account, and project homepage/domain.
- Default recommended AI model per tier (cost vs quality) and token/cost budget per run.
- Multi-user/team auth in local mode vs. strictly single-user local profile.
- Telemetry policy (locked default: off; whether opt-in anonymous usage stats are ever added).
- Retention policy for traces/videos/screenshots and max DB size.
- Whether `probe mcp` (MCP server for external coding agents) ships in V1 or V2.
- Electron packaging details (app identity, tray, bundled daemon) when that phase starts.
