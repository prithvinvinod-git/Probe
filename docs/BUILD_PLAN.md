# Probe — Build-Agent Task Breakdown

Ordered execution plan for the **OpenCode build agent**. Each phase has concrete deliverables and acceptance criteria so an agent can work autonomously and verify itself. Read `architecture.md` and `docs/DECISIONS.md` first.

## Ground rules for the build agent

1. Work phase by phase; do not start a phase until the previous phase's acceptance criteria pass.
2. Every package exports typed contracts from `@probe/shared` / `@probe/contract`; no `any` in public APIs.
3. Unit tests for pure logic, integration tests for DB/runner, and a dogfood e2e test (`probe run <local sample app>`).
4. Never commit secrets, traces, `storageState`, or `.probe/` artifacts.
5. Every new dependency must be cross-platform (Windows/macOS/Linux, x64/arm64) or have a documented fallback.
6. Keep `probe doctor` green on every platform before shipping a phase.

---

## Phase 0 — Bootstrap & cross-architecture setup

- [ ] pnpm workspace + Turborepo root, TypeScript strict base config, ESLint/Prettier, Vitest.
- [ ] `docker-compose.yml`: `postgres:16-alpine`, healthcheck, named volume, default port configurable.
- [ ] `Dockerfile`: multi-stage, multi-arch buildx (`linux/amd64,linux/arm64`), Playwright base image.
- [ ] `.github/workflows/ci.yml`: matrix `windows-latest(x64)`, `macos-latest(arm64)`, `macos-13(x64)`, `ubuntu-latest(x64)`, `ubuntu-24.04-arm(arm64)` — install, doctor, unit tests, smoke run.
- [ ] `packages/cli/src/install/doctor.ts` + `packages/cli/src/commands/init.ts`: OS/arch detection, Docker/Postgres/browser/provider checks, JSON output, setup wizard.
- [ ] `@probe/cli` package metadata: `name: "@probe/cli"`, `bin: { "probe": "./dist/bin.js" }`, MIT.

**Acceptance:** `pnpm install && pnpm build && pnpm test` passes; `npx @probe/cli doctor` produces a clear pass/fail report on each OS/arch; `docker compose up -d` gives a healthy Postgres.

## Phase 1 — Core foundation

- [ ] `@probe/shared`: Zod schemas for `ProbeConfig`, `Project`, `Environment`, `AppMap`, `CodeGraph`, `TestPlan`, `Run`, `Event`, `Finding`; structured logger; redaction engine; safe path utils.
- [ ] `@probe/db`: Drizzle schema for all 13 tables in `architecture.md §6`, migrations, repositories, connection from `DATABASE_URL` (compose default).
- [ ] `@probe/core`: `probe.config.ts` loader (Zod + env overlays), config defaults, project registry, Fastify server on loopback with local session token, `EventBus` (persist `run_events` + SSE/WS broadcast), JobQueue with concurrency limits.
- [ ] `@probe/cli`: Commander command tree (`init`, `doctor`, `scan`, `plan`, `gen`, `run`, `heal`, `review`, `auth`, `dashboard`, `report`, `ci`, `mcp`), Ink TUI shell, keyboard navigation, `--yes`, `--format json|junit`, `--quiet`.

**Acceptance:** `probe init` creates `probe.config.ts` and `.probe/`; config validates; migrations run; CLI starts/stops local core server; TUI renders and responds to keys.

## Phase 2 — Runner, live events & reports (highest technical risk — do early)

- [ ] `@probe/runner`: generate/merge `playwright.config.ts`; spawn `@playwright/test` with `PROBE_RUN_ID`; `ProbeReporter` implementing Playwright Reporter API emits typed events from `packages/contract`.
- [ ] Frame streamer: CDP/screenshot capture throttled to `frameFps`, pushed over WS as the baseline; WebRTC as opt-in low-latency upgrade; modes `stream`, `snapshots`, `headed`, `vnc` configurable.
- [ ] Artifact manager: trace, video, screenshots, console/network logs; central redaction; retention cleanup; sha256 checksums.
- [ ] TUI live run view: step timeline, live frame preview (terminal image/ASCII or open browser link), error panel.
- [ ] `@probe/integrations`: JUnit XML, standalone HTML report, JSON summary.

**Acceptance:** running a sample `.spec.ts` streams step events + frames to TUI and WS client; JUnit + HTML reports are generated; artifacts are persisted and redacted; cancellation works.

## Phase 3 — URL scanning & first packs

- [ ] `UrlCrawler`: bounded BFS, robots respect, SSRF guard (`--allow-local` for local dev), Playwright-driven a11y tree + semantic interactive elements + forms + links + console/errors/failed requests.
- [ ] `@probe/packs` registry + `ProbePack` interface + built-ins: `a11y` (`@axe-core/playwright`), `links`, `console-network`.
- [ ] `probe scan <url>` command + `AppMap` persistence + TUI/PWA-consumable JSON.

**Acceptance:** `probe scan https://<sample>` produces an `AppMap` with pages, interactive elements, forms, links, errors, a11y findings; SSRF guard blocks private IPs by default.

## Phase 4 — Repo indexer & code graph

- [ ] `RepoSource`: local directory + Git URL/PAT clone into `.probe/cache/repos`; read-only static analysis only (never run repo scripts).
- [ ] `FrameworkAdapter` interface with full multi-framework architecture + incremental cache; **deep AST/graph adapters for Next.js and React/Vite** plus heuristic fallback for other frameworks (Vue, Angular, Node backends, Django/Rails adapters added incrementally) extracting routes, components, forms, `data-testid`, API calls, env/config.
- [ ] Code graph builder: routes ↔ components ↔ endpoints; `IndexBudget` enforcement; incremental content-hash cache; resource stats logged.
- [ ] Merge `AppMap` + `CodeGraph` into unified context revision.

**Acceptance:** indexing a sample Next.js and a sample Vite repo produces routes/components/testIDs/API nodes within budget; second run is incremental (cache hit); no repo lifecycle scripts executed.

## Phase 5 — AI engine & generation loop

- [ ] `ProviderAdapter` for OpenAI, Anthropic, Google, OpenRouter, Ollama/OpenAI-compatible; streaming + schema retry + token/cost ledger.
- [ ] `ContextPacker`: token budget, relevance ranking over AppMap/CodeGraph/past failures, redaction before send.
- [ ] `Prompts` loaded from versioned markdown (`docs/AI_FILES_OUTLINE.md`), planner → generator → reviewer.
- [ ] `TestPlan` generation with P0/P1/P2 priorities; **Approval Gate 1** in TUI (approve/edit/reject).
- [ ] `.spec.ts` generation with deterministic locator strategy and required assertions; Zod validation; write diff to user-chosen `specDir`; **Approval Gate 2** (diff review); `--yes` bypass.
- [ ] Full `probe run <url>` orchestration across steps 1–8.

**Acceptance:** `probe run <sample-url> --yes` generates runnable specs, executes them, and emits reports; with interactive mode both approval gates work; generated specs contain no secrets and prefer role/testId locators.

## Phase 6 — AI review, triage & healing

- [ ] Spec quality reviewer: brittle locators, fixed waits, `networkidle`, missing assertions, isolation, secret leaks, flaky patterns; severity + evidence + suggested patch.
- [ ] Failure triage: classify `product bug | test bug | flaky | environment` from trace/console/network evidence.
- [ ] Heal workflow: minimal diff suggestion, confidence score, review queue (`probe heal`, `probe review`), apply only on approval; re-run verification.

**Acceptance:** injected failing spec produces a classified finding and minimal diff; applying the diff fixes the run; no silent auto-commits.

## Phase 7 — Next.js PWA dashboard

- [ ] Next.js App Router + PWA manifest/service worker/offline shell; shares `@probe/contract` event types.
- [ ] Screens per `docs/UX_PLAN.md`: Overview, Projects, Run Detail + Live Browser, Script Studio, Diff Approval, App Map, Packs, Settings.
- [ ] Live run viewer: WS frame canvas + step timeline + console/network/trace tabs, synced with TUI.
- [ ] Prompt → plan → diff → approve → run flow fully functional from UI.

**Acceptance:** PWA installable, works offline for cached views, shows a live run in real time, and can complete the full generation/approval/run loop without touching the CLI.

## Phase 8 — Auth, secrets & integrations

- [ ] Guided login capture: `probe auth add <name>` opens headed browser, user logs in, saves redacted `storageState` under `.probe/auth` with `0600`.
- [ ] OS keychain (via `keytar`/`keyvault` or platform-native helper) + `.env` + CI env var secret providers; secret references only in config/DB.
- [ ] Slack/Discord webhook notifications; GitHub PR comment bot (status + summary + JUnit/HTML link).
- [ ] Plugin registry: load external `@probe/pack-*` packages from config; pack docs/template.

**Acceptance:** generated tests reuse captured auth without hardcoding credentials; secrets absent from specs/prompts/artifacts; PR comment and Slack notification appear on a test run.

## Phase 9 — Expansion

- [ ] GitHub App OAuth + repo permissions flow (after local folder + PAT is stable).
- [ ] Electron wrapper around built Next.js app + managed local core process, tray, deep links.
- [ ] Opt-in visual regression and Lighthouse perf packs; `probe mcp` server for external coding agents.

## Phase 10 — Optional

- [ ] React Native Android companion dashboard (read-only run monitoring + trigger run), only if required.

---

## Suggested first build-agent prompt (copy-paste)

> Read `architecture.md`, `docs/DECISIONS.md`, `docs/RESEARCH.md`, and `AGENTS.md`. Implement **Phase 0 and Phase 1 only** of `docs/BUILD_PLAN.md` in this repository. Respect all locked decisions, security boundaries, and resource budgets. After each phase, run `pnpm build`, `pnpm test`, and `probe doctor`, and report which acceptance criteria passed or failed before moving on. Do not modify `docs/DECISIONS.md` without asking.
