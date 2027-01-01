# Probe — Architecture (Draft v0.1)

> Local-first, script-owning AI Playwright workbench for QA / SDET engineers.
> Source of truth for locked decisions: [`docs/DECISIONS.md`](docs/DECISIONS.md). Market context: [`docs/RESEARCH.md`](docs/RESEARCH.md).

## 1. Vision & non-goals

**Vision:** `probe run <webappurl>` takes a live URL and/or a source repository, builds a grounded test plan, generates real Playwright `.spec.ts` files, reviews them, executes them with a live browser view, and produces CI-ready reports — from a Claude-Code-like terminal TUI or a local Next.js PWA dashboard.

**Non-goals for v1:** hosted multi-tenant SaaS, proprietary test DSL, silent auto-healing of committed specs, bundled managed AI model, mobile native test execution (React Native Android client is a later UI-only target).

**Design principles:**
1. **Playwright is the runtime truth.** Spawn `@playwright/test` with a real `playwright.config` and a custom reporter. Never fork the runner.
2. **Code-first ownership.** Generated artifacts are plain `.spec.ts` the user can edit, diff, and commit.
3. **Ground before generating.** Merge live browser observation (a11y tree, DOM semantics, console/network) with repo code graph (routes, components, `data-testid`, API calls) into a single context pack.
4. **Approval before mutation.** Plan approval + spec diff review before running; `--yes` only when explicitly requested (CI).
5. **Bounded by default.** Every crawl, index, AI call, and worker pool has explicit caps and an incremental cache.
6. **Hostile-input posture.** Target URL and repository are untrusted; no secret leakage, no SSRF, no automatic script execution.

## 2. High-level system

```
  ┌──────────────────────────────┐       ┌──────────────────────────────┐
  │  @probe/cli  (Ink TUI)       │       │  apps/web (Next.js PWA)      │
  │  run/scan/plan/gen/heal/...  │       │  -> later wrapped by Electron│
  └──────────────┬───────────────┘       └──────────────┬───────────────┘
                 │          same event API              │
                 └───────────────┬───────────────────────┘
                                 ▼
        ┌───────────────────────────────────────────────┐
        │  @probe/core  — Local Server (Fastify)        │
        │  Config | Orchestrator | EventBus | JobQueue  │
        └───────┬──────────┬──────────┬──────────┬──────┘
                │          │          │          │
     ┌──────────▼───┐ ┌─────▼────┐ ┌───▼─────┐ ┌─▼────────────┐
     │ @probe/indexer│ │ @probe/ai│ │@probe/  │ │ @probe/db    │
     │ URL crawler   │ │Providers │ │ runner  │ │ Postgres     │
     │ a11y snapshot │ │Prompts   │ │Playwright│ │ (Docker)     │
     │ Repo codegraph│ │Reviewer  │ │Reporter │ │ Drizzle ORM  │
     └──────────────┘ └────┬─────┘ └───┬─────┘ └──────────────┘
                           │           │
                   ┌───────▼───┐  ┌────▼───────────────────────┐
                   │ BYO keys /│  │ Browser + @probe/packs     │
                   │ Ollama    │  │ axe | links | console/net  │
                   └───────────┘  │ visual | perf (plugins)    │
                                  └────────────────────────────┘
                                          │
                                 ┌────────▼─────────┐
                                 │ @probe/integrations│
                                 │ JUnit | HTML |     │
                                 │ Slack/Discord | PR │
                                 └──────────────────┘
```

**Processes:** `probe` CLI starts or connects to a local `@probe/core` server (default `127.0.0.1:4310`, port configurable in `probe.config.ts`). TUI and PWA are two clients of the same HTTP + SSE/WebSocket API. Electron later spawns the same core as a managed child process and speaks to it over IPC/HTTP.

## 3. Repository & directory layout

Monorepo: **pnpm workspaces + Turborepo**, TypeScript strict everywhere.

```
probe/
├─ package.json                  # workspace root, scripts (dev, build, test, lint, doctor)
├─ pnpm-workspace.yaml
├─ turbo.json
├─ docker-compose.yml            # postgres:16-alpine (amd64/arm64), healthcheck
├─ Dockerfile                    # multi-arch CLI/runner image (buildx)
├─ .github/workflows/            # CI matrix: win x64, mac arm64/x64, linux x64/arm64
├─ AGENTS.md                     # OpenCode build-agent rules
├─ architecture.md
├─ docs/                         # DECISIONS, RESEARCH, BUILD_PLAN, UX_PLAN, AI_FILES_OUTLINE
├─ packages/
│  ├─ shared/                    # Zod domain schemas, logger, redaction, fs/path utils
│  ├─ cli/                       # @probe/cli (bin: probe)
│  │  ├─ src/commands/           # init, doctor, scan, plan, gen, run, heal, review,
│  │  │                          # auth, dashboard, report, ci, mcp
│  │  ├─ src/tui/                # Ink views: plan approval, diff review, live run
│  │  └─ src/install/            # OS/arch detection, setup wizard, browser install
│  ├─ core/                      # config loader, orchestrator, event bus, job queue, HTTP/WS server
│  ├─ db/                        # Drizzle schema, migrations, repositories
│  ├─ indexer/                   # crawler, a11y/DOM snapshot, repo AST + code graph, cache
│  ├─ ai/                        # provider adapters, context pack, prompt runner, schemas, reviewer
│  ├─ runner/                    # @playwright/test spawner, custom reporter, frame streamer
│  ├─ packs/                     # built-in packs + ProbePack registry interface
│  ├─ integrations/              # JUnit, HTML, Slack/Discord, GitHub PR comment
│  └─ contract/                  # typed event/API contracts shared by CLI, web, runner
│  apps/
│  └─ web/                       # Next.js PWA dashboard (Electron reuses this build)
│     ├─ src/app/                # App Router pages
│     ├─ src/components/         # LiveRunViewer, ScriptStudio, DiffReview, AppGraph
│     ├─ src/lib/                # typed API/SSE client
│     └─ public/                 # manifest.webmanifest, sw.js, icons
├─ examples/                     # sample target app, sample probe.config.ts, sample specs
└─ tests/                        # unit, integration, and dogfood e2e specs
```

**Target-project layout (configured in `probe.config.ts`):**
```
my-webapp/
├─ probe.config.ts               # baseURL, envs, specDir, artifactsDir, ai, packs, limits
├─ tests/probe/                  # generated .spec.ts (committable)
└─ .probe/                       # gitignored: db cache, index cache, artifacts, traces, auth
```
Paths are user-selectable per project in `probe.config.ts`; the above are defaults.

## 4. Core flow: `probe run <webappurl>`

```
1. RESOLVE   load probe.config.ts / interactive init -> Project + Environment
2. PREFLIGHT probe doctor: OS/arch, Node, Docker daemon, Postgres, migrations,
             Playwright browsers, provider key, SSRF/URL policy
3. SCAN      URL crawler (bounded BFS + a11y tree + DOM semantic snapshot +
             forms/links/console/network)  +  RepoIndexer (framework detect,
             routes/components/testIDs/API calls + code graph)
             -> unified AppMap revision + CodeGraph revision (cached in .probe/cache)
4. PLAN      AI context pack -> TestPlan (P0 smoke / P1 critical / P2 edge cases)
             -> [APPROVAL GATE 1: approve/edit plan]
5. GENERATE  AI -> .spec.ts files (Zod-validated output, deterministic locator
             strategy, explicit assertions) -> working-tree diff
             -> [APPROVAL GATE 2: review diff]
6. REVIEW    AI spec-quality review (locator stability, waits, isolation,
             assertions, secrets) + app-bug triage hints
7. EXECUTE   spawn @playwright/test with playwright.config.ts + ProbeReporter
             -> SSE/WS event stream + frame stream -> TUI & PWA live view
             -> artifacts (trace, video, screenshots, console, network, redacted)
8. REPORT    JUnit XML + HTML report + dashboard run history
             + Slack/Discord + GitHub PR comment (per config)
9. HEAL      on failure: classify (product bug | test bug | flaky | env)
             -> minimal diff suggestion -> review queue (never auto-commit)
```

`--yes` bypasses approval gates for CI; `--dry-run` stops after step 5; `--no-report` / `--format json|junit` control output.

## 5. Component responsibilities

### `@probe/core`
- **Config loader:** Zod-validated `probe.config.ts`, environment overlays (`dev`, `staging`, `ci`), secret references (never raw secrets in config).
- **Orchestrator:** state machine for the 9-step pipeline (`PLANNED → GENERATING → APPROVED → RUNNING → REPORTING → HEALED`), resumable runs, cancellation.
- **EventBus / JobQueue:** typed events persisted to Postgres (`run_events`) and broadcast over SSE/WebSocket; bounded concurrency, per-project locks.
- **Local server:** Fastify on loopback, token-protected local session, serves API + SSE/WS + built/static Next.js dashboard (`probe dashboard`).

### `@probe/indexer`
- **UrlCrawler:** BFS with caps (`maxPages`, `maxDepth`, `timeout`, `robots.txt` respect, SSRF allow/deny list), Playwright-driven; captures accessibility tree, semantic interactive-element snapshot, forms, links, XHR/fetch endpoints, console errors, failed requests, screenshots.
- **RepoIndexer:** `RepoSource` interface for local folder and Git URL/PAT clone cache; framework detection; AST + regex hybrid to extract routes, components, forms, `data-testid`, API clients, env/config; graph of routes ↔ components ↔ endpoints; incremental content-hash cache.
- **Multi-framework strategy:** full pluggable architecture behind `FrameworkAdapter`, all obeying the shared `IndexBudget` (max files, max bytes, max graph edges, time limit). Deep AST/graph adapters ship first for **Next.js and React/Vite**; other frameworks (Vue, Angular, Express/Nest, Django/Rails) use a heuristic fallback until their deeper adapters are added incrementally — no core rework required.

### `@probe/ai`
- **ProviderAdapter:** uniform streaming/completion interface for OpenAI, Anthropic, Google, OpenRouter, Ollama/OpenAI-compatible local; retry, timeout, token accounting, cost estimate.
- **ContextPacker:** merges AppMap + CodeGraph + run history + project glossary + failure evidence into a token-budgeted, redacted prompt context.
- **Agents/prompts (versioned markdown, see `docs/AI_FILES_OUTLINE.md`):** planner, generator, reviewer, healer, triager, repo analyst.
- **Output validation:** every model response validated by Zod schemas before persistence; invalid output triggers one bounded retry.

### `@probe/runner`
- Generates/merges `playwright.config.ts` (from user config + environment + packs) in a writable temp/workspace location.
- Spawns `@playwright/test` as a child process with `PROBE_RUN_ID`, custom `ProbeReporter` (implements Playwright's Reporter API).
- Emits typed events: `run.started`, `spec.started`, `step.started`, `step.finished`, `assertion`, `console`, `network`, `artifact`, `error`, `run.finished`.
- **Frame streamer:** throttled screenshot frames (CDP `Page.captureScreenshot` or `page.screenshot`) over WebSocket, with WebRTC as an optional low-latency upgrade; plus trace/video/screenshot artifacts.
- **Live modes (configurable):** `stream` (WS/WebRTC), `snapshots` (step screenshots + post-run video), `headed` (visible host browser + dashboard status sync), `vnc` (Docker noVNC sidecar).

### `@probe/packs`
Typed `ProbePack` interface: `id`, `init(ctx)`, `onPage(page)`, `onRun(run)`, `assertions()`, `reportSection()`. Built-in v1 packs: `a11y` (`@axe-core/playwright`), `links` (crawled link health), `console-network` (JS exceptions + failed requests). Registry allows npm-installed external packs.

### `@probe/db` (Postgres, Docker required)
Drizzle ORM + versioned SQL migrations, applied on startup. No SQLite/PGlite branch.

## 6. Data model (Postgres)

| Table | Key fields |
|---|---|
| `projects` | id, name, repo_path, repo_url, base_url, config_hash, created_at, updated_at |
| `environments` | id, project_id, name, base_url, auth_profile_id, secret_refs(jsonb) |
| `auth_profiles` | id, project_id, name, storage_state_path, captured_at, expires_at |
| `app_maps` | id, project_id, revision, nodes(jsonb), edges(jsonb), a11y_summary(jsonb), created_at |
| `code_graphs` | id, project_id, revision, framework, routes(jsonb), components(jsonb), symbols(jsonb), edges(jsonb), cache_key |
| `test_plans` | id, project_id, goal, steps(jsonb), approval_status, approver, created_at |
| `test_specs` | id, project_id, suite_id, file_path, content_hash, status, generated_by, last_run_id |
| `runs` | id, project_id, environment_id, trigger, status, config_snapshot(jsonb), started_at, finished_at, summary(jsonb) |
| `run_steps` | id, run_id, spec_id, title, status, duration_ms, action, locator, error, artifact_ids(jsonb) |
| `run_events` | id, run_id, seq, type, payload(jsonb), created_at |
| `artifacts` | id, run_id, kind, path, mime, sha256, redacted(bool), size_bytes |
| `review_findings` | id, run_id, spec_id, severity, category, title, evidence(jsonb), suggestion, status |
| `heal_suggestions` | id, finding_id, spec_id, diff, confidence, status, applied_at |

**Secrets policy:** DB stores references (env var name / keychain key), never secret values. `storageState` files are stored under `.probe/auth` with `0600` permissions and gitignored.

## 7. Event & API contract

HTTP (Fastify, loopback + local session token) + SSE `/api/runs/:id/events` + WS `/api/runs/:id/stream` (frames). Key endpoints: `GET/POST /api/projects`, `POST /api/scan`, `POST /api/plan`, `POST /api/generate`, `POST /api/runs`, `GET /api/runs/:id`, `POST /api/runs/:id/approve`, `POST /api/heal/:id/apply`, `GET /api/reports/:id.(html|xml)`. Shared Zod event types live in `packages/contract` so CLI TUI and Next.js dashboard consume identical payloads.

## 8. Security, trust & performance budgets

**Security:**
- SSRF guard: resolve target host, block loopback/link-local/private IP ranges unless explicitly allowlisted for local dev (`--allow-local`), enforce redirects and scheme allowlist.
- Repository trust: read-only static analysis; never run `npm install`, `postinstall`, build scripts, or arbitrary config code from the target repo; `probe.config.ts` executed only from the user's own Probe project with explicit trust.
- Secret redaction: central redaction filter applied to prompts, logs, traces, screenshots metadata, reports, and DB payloads; reject specs containing literal credentials via reviewer.
- Authorization: targets must be owned/authorized by the user; ZAP/security packs opt-in only.
- Telemetry: off by default, no outbound calls except chosen AI provider and configured integrations.

**Budgets (lean local defaults, configurable):**
- Crawl: `maxPages: 50`, `maxDepth: 3`, `perPageTimeoutMs: 15000`, total scan <= 120s.
- Index: `maxFiles: 3000`, `maxFileBytes: 512KB`, `maxGraphEdges: 20000`, incremental cache keyed by content hash.
- Execution: `workers: 2`, `retries: 1`, `frameFps: 5` (stream), `artifactRetentionDays: 30`.
- AI: context pack <= 24k tokens (model-dependent), max 1 retry on schema validation, cost/token ledger per run.

## 9. Cross-platform install & architecture support

Supported: **Windows x64/arm64, macOS x64/arm64, Linux x64/arm64** (Node >= 22 LTS).

- Publish **`@probe/cli`** (npm `probe` is taken by an unrelated 2017 package; `bin: "probe"` has no current collision).
- Install: `npm i -g @probe/cli` or `npx @probe/cli@latest`; `probe init` + `probe doctor` (checks OS/arch, Docker daemon, Postgres connection, migrations, Playwright browsers, provider key, port, compatibility report as JSON for CI).
- Docker Compose: `postgres:16-alpine` with healthcheck; multi-arch `Dockerfile` built via buildx for `linux/amd64,linux/arm64`, based on multi-arch Playwright image.
- CI matrix in `.github/workflows` tests install + `probe doctor` + a smoke run on all four primary arch/OS combinations.
- Windows note: Docker Desktop + WSL2 backend recommended; `probe doctor` reports native arm64 browser availability explicitly.

## 10. Phased roadmap

| Phase | Scope | Details |
|---|---|---|
| 0 | Monorepo, tooling, Docker/compose, multi-arch CI, `probe doctor`, `AGENTS.md` | `docs/BUILD_PLAN.md` |
| 1 | Config, DB schema/migrations, shared types, CLI skeleton + TUI shell | ″ |
| 2 | Runner + custom reporter + event/frame stream + JUnit/HTML reports | ″ |
| 3 | URL crawler + a11y snapshot + first three packs | ″ |
| 4 | RepoIndexer + code graph adapters + incremental cache | ″ |
| 5 | AI providers, context pack, planner, generator, approval gates | ″ |
| 6 | AI spec reviewer + failure triage + heal review queue | ″ |
| 7 | Next.js PWA dashboard with live browser viewer and diff approval | ″ |
| 8 | Auth capture, secrets/keychain, Slack/Discord, GitHub PR, plugin registry | ″ |
| 9 | GitHub App OAuth, Electron wrapper, visual/perf packs, MCP server | ″ |
| 10 | React Native Android client (only if needed) | ″ |

## 11. ADR log (template)

`ADR-001: Code-first Playwright specs as primary artifact — Accepted.`
`ADR-002: Docker-required Postgres for consistent local/CI parity — Accepted (mitigations in DECISIONS.md §5).`
`ADR-003: Spawn @playwright/test with custom reporter instead of custom driver — Accepted.`
`ADR-004: Publish @probe/cli with bin probe due to npm name collision — Accepted.`
