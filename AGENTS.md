# AGENTS.md — Instructions for the OpenCode Build Agent

## Read first (in order)
1. `docs/DECISIONS.md` — all locked decisions; do not contradict them.
2. `architecture.md` — system design, directory layout, data model, budgets, security.
3. `docs/BUILD_PLAN.md` — ordered phases with acceptance criteria.
4. `docs/UX_PLAN.md` and `docs/AI_FILES_OUTLINE.md` — when working on UI or AI packages.
5. `docs/RESEARCH.md` — landscape context and pack rationale.

## Working rules
- Implement **one phase at a time**, in order. Before starting a phase, restate its acceptance criteria. After finishing, run `pnpm build`, `pnpm test`, and `probe doctor`, and report results honestly.
- TypeScript strict mode; Zod-validated configs, events, and AI outputs; no `any` in public APIs.
- pnpm workspaces + Turborepo; keep package boundaries from `architecture.md §3`.
- All commands and setup steps must work on **Windows, macOS, Linux × x64/arm64**. Never add OS-specific deps without a cross-platform path or documented fallback.
- Publish as **`@probe/cli`** with `bin: "probe"` (npm `probe` is already taken).
- Postgres via **Docker Compose required** + optional external `DATABASE_URL`; no SQLite/PGlite branch.
- Playwright is executed via **`@playwright/test` spawn + custom reporter**, never a reimplemented driver.
- Generated specs are **real `.spec.ts` files** written only to the configured `specDir`, behind approval gates.
- Security is non-negotiable: no secrets in specs/prompts/artifacts/DB, SSRF guard on crawl targets, never auto-run scripts from a target repo, redact all artifacts, telemetry off by default.
- Respect resource budgets in `architecture.md §8`; every crawl/index/AI call is bounded and cached.
- Do not modify `docs/DECISIONS.md` or `architecture.md` without asking the user first; propose an ADR instead.
- Never commit `.probe/`, `node_modules/`, `storageState` files, traces, videos, or `.env`.

## First task
Start with **Phase 0 + Phase 1** of `docs/BUILD_PLAN.md`. Do not proceed to Phase 2 until Phase 1 acceptance criteria pass.
