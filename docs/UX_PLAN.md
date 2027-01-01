# Probe — UI / UX Plan (Dashboard PWA + Terminal TUI)

Both interfaces are **first-class clients of the same core API and event stream**. Design them together so a QA engineer can start a run in the terminal and watch/approve it in the PWA (or vice versa).

## Design principles

- **Evidence over claims:** every generated spec, finding, and failure links to a step, screenshot, trace, or network entry.
- **Approval is a feature, not friction:** diffs and plans are reviewable with keyboard and mouse; `--yes` is explicit.
- **Live feedback:** the browser is visible while Playwright works; step timeline is synchronized with frames.
- **Quiet by default, loud on signal:** clean empty states, severity-based color, no decorative noise.
- **Keyboard-first:** TUI fully keyboard-driven; dashboard supports `⌘K` command palette and `j/k`, `Enter`, `a` (approve), `r` (run).

## Terminal TUI (Ink / React)

Resembles Claude Code / OpenCode CLI: a compact header (project, URL, provider, model, cost), a scrollable main pane, and a status/command bar.

```
┌─ probe · my-app · https://app.local · claude-sonnet ────────────── []
│ > probe run https://app.local                                       │
│                                                                     │
│  1 SCAN     ✓  14 pages · 62 controls · 3 forms · 2 errors          │
│  2 PLAN     ●  P0 smoke (3)  P1 checkout (2)  P2 edge (4)           │
│  3 GENERATE ○  waiting for approval                                 │
│  4 RUN      ○                                                       │
│  5 REPORT   ○                                                       │
│                                                                     │
│  ── Test Plan ────────────────────────────────────────────────────  │
│  [P0] 1. Load home, assert hero + nav                               │
│  [P0] 2. Log in with captured auth, assert dashboard                │
│  [P1] 3. Add item to cart, apply discount, verify total             │
│                                                                     │
│  [a] Approve plan   [e] Edit   [x] Cancel   [?] Help                │
└─────────────────────────────────────────────────────────────────────┘
```

**TUI views:** `init` wizard · `doctor` checklist · `plan` approval · `diff` review (syntax highlighted, hunk navigation) · `live run` (frame preview + step list + live console/errors) · `review/heal` queue · `report` summary · `dashboard` server status.

**Non-interactive mode:** `--yes --format json|junit --quiet` prints structured output with no TUI for CI.

## Dashboard (Next.js PWA)

### Navigation shell
Left rail: **Overview · Projects · Runs · Studio · App Map · Packs · Settings**, with active run indicator and command palette (`⌘K`). Top bar: project/environment switcher, AI provider/model, `Run` button, live status pill.

### Screens

| Screen | Purpose | Key elements |
|---|---|---|
| **Overview** | Health at a glance | Pass rate trend, last 5 runs, failing specs, flaky top 5, pack findings, quick `Run URL` input |
| **Projects** | Manage apps & environments | Repo path / Git URL, baseURLs, `probe.config.ts` preview, auth profiles, index status |
| **Run Detail + Live Browser** | The signature screen | **Live browser panel** (WS/WebRTC frame stream or headed/noVNC), step timeline with actions/locators, console & network tabs, trace/video artifacts, failure evidence + AI diagnosis |
| **Script Studio** | Prompt → code | Goal prompt, plan editor, generated `.spec.ts` editor with syntax highlighting, AI review annotations inline, diff view, Run / Save / Copy |
| **Diff Approval** | Gate 2 | Working-tree diff, quality score, per-hunk accept/reject, secrets/locator warnings, Approve & Run |
| **App Map** | Crawl + repo graph | Page nodes with thumbnails, navigation edges, form/API overlays, code-graph route ↔ component links, click a node → generate targeted test |
| **Packs** | Quality add-ons | Enable/disable axe, link health, console/network, visual, perf; per-pack findings |
| **Settings** | Config & providers | BYO provider keys (stored in keychain, never DB), model selection, limits/budgets, integrations (Slack/Discord/GitHub), retention |

### Live run wireframe

```
┌─────────────────────────────────┬────────────────────────────────────┐
│ LIVE BROWSER  [stream ▾]        │ RUN #482  ● RUNNING  02:14          │
│ ┌─────────────────────────────┐ │ ── Steps ────────────────────────── │
│ │                             │ │ ✓ home.spec.ts › loads dashboard   │
│ │   (real-time frame stream)  │ │   ✓ goto /                         │
│ │                             │ │   ✓ expect heading "Dashboard"     │
│ │                             │ │ ● checkout.spec.ts › apply coupon  │
│ │                             │ │   ✓ click [role=button] "Add"      │
│ │                             │ │   ● fill [label="Promo code"]      │
│ └─────────────────────────────┘ │ ── Console / Network / Errors ────  │
│ 127.0.0.1:4310/stream · 5 fps   │ [Console] [Network] [Trace] [Video] │
└─────────────────────────────────┴────────────────────────────────────┘
```

### Key flows
1. **Instant value:** Overview → paste URL → `Run` → TUI/PWA shows scan → plan approval → diff approval → live run → report.
2. **Repo-grounded:** Project → connect local folder or Git URL → index code graph → App Map → select flow → generate tests.
3. **Failure triage:** Run Detail → failed step → evidence panel → AI diagnosis (product bug / test bug / flaky) → Heal suggestion diff → review & apply → re-run.
4. **Auth capture:** Auth Profiles → `Capture login` → headed browser → save `storageState` → assign to environment → CI uses keychain/env ref.

### States to design explicitly
Empty (no project), preflight failure (Docker/Postgres/browser missing with fix commands), scanning/indexing progress with caps, plan awaiting approval, diff awaiting approval, live streaming, paused/cancelled, flaky, product bug vs test bug, offline PWA (cached read-only views).

### Visual direction
Dark-first developer tool (neutral slate surfaces, single accent color, monospace for code/locators/timestamps, semantic severity colors). High contrast, WCAG AA compliant (dogfood the axe pack on Probe's own dashboard). Responsive enough for tablet; React Native Android companion (if built) shows runs, live status, and trigger actions only.
