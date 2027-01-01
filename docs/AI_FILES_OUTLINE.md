# Probe — AI Files & Prompt System Outline

All AI behavior is **versioned, plain markdown + Zod schemas** in `packages/ai/prompts/` so the build agent and human reviewers can iterate without touching orchestration code. Prompts are loaded by ID + version and recorded in every run's `config_snapshot`.

## Directory layout

```
packages/ai/
├─ src/
│  ├─ providers/         # openai.ts, anthropic.ts, google.ts, openrouter.ts, ollama.ts, index.ts
│  ├─ context-packer.ts  # AppMap + CodeGraph + history -> budgeted, redacted context
│  ├─ prompt-loader.ts   # frontmatter (id, version, model tier, schema) + markdown
│  ├─ schemas.ts         # Zod schemas for all structured outputs
│  ├─ agents/
│  │  ├─ planner.ts
│  │  ├─ generator.ts
│  │  ├─ reviewer.ts
│  │  ├─ triager.ts
│  │  ├─ healer.ts
│  │  └─ repo-analyst.ts
│  └─ ledger.ts          # token/cost attribution per run
└─ prompts/
   ├─ 00-system.md
   ├─ 01-planner.md
   ├─ 02-generator.md
   ├─ 03-reviewer.md
   ├─ 04-triager.md
   ├─ 05-healer.md
   ├─ 06-repo-analyst.md
   └─ 07-context-packer.md
```

## Prompt responsibilities

| File | Input | Output (Zod schema) | Rules |
|---|---|---|---|
| `00-system.md` | shared persona + constraints | — | Code-first, deterministic, cite evidence, never invent selectors, never output secrets, prefer `getByRole > getByLabel > getByTestId > getByText > CSS`, no fixed `waitForTimeout`, no `networkidle`, explicit assertions, keep specs isolated. |
| `01-planner.md` | goal + AppMap + CodeGraph + glossary + past failures | `TestPlan { priority, steps[], risk, rationale }` | P0 smoke, P1 critical business flows, P2 edge/negative cases; flag auth/data prerequisites; ask when goal is ambiguous. |
| `02-generator.md` | approved plan step(s) + context pack + style rules | `GeneratedSpec { filePath, code, imports, assumptions }` | Emit TypeScript Playwright Test (`test`/`expect`), no hardcoded URLs/credentials (use `probe.config.ts` env), stable locators, meaningful assertions, tags (`@smoke`, `@critical`). |
| `03-reviewer.md` | generated spec(s) + repo context + run result | `ReviewFinding[] { severity, category, title, evidence, suggestion, diff? }` | Categories: `locator_brittleness`, `timing_risk`, `weak_assertion`, `isolation`, `secret_leak`, `flaky_pattern`, `app_bug_suspect`. Assign severity `blocker|major|minor|info`. |
| `04-triager.md` | failure + trace + console/network + screenshot refs | `TriageResult { classification, confidence, explanation, evidence[] }` | Classify `product_bug | test_bug | flaky | environment`; distinguish assertion mismatch caused by real app defect from stale selector/timing. |
| `05-healer.md` | failing spec + triage + current DOM/a11y snapshot | `HealPatch { unifiedDiff, confidence, rationale, verificationPlan }` | Minimal change only; never remove assertions to make a test pass; never weaken checks without explicit flag. |
| `06-repo-analyst.md` | extracted graph nodes + user notes | `AppGlossary { routes[], roles[], entities[], testDataHints[], caveats[] }` | Produces concise project memory used by planner/generator; flags auth requirements and unstable areas. |
| `07-context-packer.md` | meta-prompt | selection/ranking policy | Chooses which AppMap/CodeGraph/history fragments enter the token budget; redacts secrets/PII before any outbound call. |

## Context pack contract

```
TestPlan/Generator prompt =
  [00-system] +
  [project glossary + approved goal] +
  [relevant AppMap pages/forms/elements (ranked)] +
  [relevant CodeGraph routes/components/testIDs/API nodes] +
  [auth & test-data hints] +
  [recent failure/fix history (bounded)] +
  [output schema + few-shot example]
```
Default cap: 24k tokens, configurable per model; redaction applied before serialization; outbound payload logged (redacted) for debugging.

## Guardrails (enforced in code, not just prompts)

- All model outputs parsed with Zod; 1 bounded retry on schema failure, then fail with artifact.
- Reject any generated spec containing credential-like literals, private IPs (outside allowlist), `waitForTimeout`, or `networkidle` unless explicitly allowed by config.
- No silent file writes outside the configured `specDir`; diffs always presented at Approval Gate 2.
- Provider adapters are stateless; user controls provider/model/key; local Ollama supported for air-gapped use.
- Cost/token ledger attached to each run for visibility.

## Model tier recommendation (documented, configurable)

| Task | Tier | Rationale |
|---|---|---|
| Planner / Generator | High capability (e.g. Claude Sonnet / GPT-class / local 32B+) | Needs reasoning over graph + code |
| Reviewer / Triager | High capability | Evidence interpretation |
| Context ranking / glossary | Fast/cheap or local embedding-free heuristic | High volume, lower reasoning need |
| Healer | High capability | Must make minimal safe patches |
