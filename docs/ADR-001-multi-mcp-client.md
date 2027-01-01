# ADR-001 (PROPOSED) — Bidirectional Multi-MCP Hub

> **Status: PROPOSED — not approved.** This document does **not** amend `docs/DECISIONS.md` or `architecture.md`. If approved, lock the decision there and schedule implementation in `docs/BUILD_PLAN.md`.

## Context

The locked plan (`docs/BUILD_PLAN.md` Phase 9) includes `probe mcp` as an **outbound** server: Probe exposes its own capabilities to external coding agents over the Model Context Protocol (MCP).

New user idea: **users can connect multiple MCP servers into Probe at once** — cloud MCP servers like n8n, Google's MCP offerings, and other hosted/remote MCP endpoints — so the workbench can draw on those tools and resources while scanning, planning, generating, running, and reviewing tests.

This is the **inbound** direction (Probe as an MCP *client* / hub), complementary to the outbound `probe mcp` server. User preference is **bidirectional**: both connect-to-many and expose-as-server.

## Proposed decision

Add a bounded, opt-in **`@probe/mcp` bidirectional hub** that:
- **Client side**: connects to N configured remote MCP servers (HTTP/SSE first, stdio local as a later addition) concurrently and exposes their namespaced tools/resources to the TUI, dashboard, and AI pipeline.
- **Server side**: implements the existing Phase 9 `probe mcp serve` plan — exposing Probe's scan/plan/generate/run/heal/report capabilities as an MCP server for external coding agents.

### Configuration (Zod-validated, secret-reference only)

```ts
// probe.config.ts
export default {
  // ...existing config
  mcp: {
    enabled: true, // default false; explicit opt-in
    client: {
      servers: {
        n8n: {
          transport: 'http',
          urlEnv: 'PROBE_MCP_N8N_URL',        // e.g. https://my-n8n.cloud/mcp
          tokenEnv: 'PROBE_MCP_N8N_TOKEN',
          allowTools: ['workflow.get', 'workflow.list', 'workflow.execute'],
          timeoutMs: 30000,
        },
        google: {
          transport: 'sse',
          urlEnv: 'PROBE_MCP_GOOGLE_URL',
          tokenEnv: 'PROBE_MCP_GOOGLE_TOKEN',
          allowTools: ['search', 'analytics.query'],
          timeoutMs: 15000,
        },
      },
    },
    server: {
      // Phase 9 outbound config
      transport: 'stdio', // or 'http' for remote agent access
      allowTools: ['probe.scan', 'probe.plan', 'probe.generate', 'probe.run', 'probe.heal', 'probe.report'],
    },
  },
};
```

- No literal secrets, URLs with credentials, or tokens in `probe.config.ts`, DB, prompts, events, or artifacts — env/OS-keychain references only, passed through `@probe/shared` redaction.
- Explicit allowlist of servers and tools; unknown tools are not registered.

### Architecture & integration

- New package `packages/mcp` (`@probe/mcp`) using the official `@modelcontextprotocol/sdk` (TypeScript, cross-platform on Windows/macOS/Linux × x64/arm64).
- **Client hub** (`McpClientHub`): multiple remote client sessions (HTTP/SSE first), namespaced tool IDs (`n8n__workflow.get`), health/reconnect, bounded concurrency, call timeout, and output-size caps.
- **Server** (`McpServer`): implements the Phase 9 outbound server — stdio first for local coding agents, HTTP transport for remote agents.
- Typed contracts in `@probe/shared` / `@probe/contract`: `McpClientServerConfig`, `McpServerConfig`, `McpToolDescriptor`, and events `mcp.client.server.connected | disconnected | error`, `mcp.client.tool.called | finished`, `mcp.server.request`.
- AI engine (Phase 5): allowlisted client MCP tools become available to planner/generator/reviewer alongside the AppMap + CodeGraph context pack, so tests can be grounded in n8n workflows, Google search/analytics, etc.
- CLI/TUI/dashboard: `probe mcp client list | add | test | call` for client connections, `probe mcp serve` for server mode, and an "MCP Connections" panel in Settings.

### Security boundaries (non-negotiable, consistent with `AGENTS.md`)

1. **Default off + allowlist.** No MCP server is contacted until explicitly configured.
2. **Remote endpoint SSRF guard.** HTTP/SSE endpoints validated against allowlisted host patterns; no private IPs, metadata endpoints, or loopback unless explicitly configured with `allowLocal: true` per server.
3. **Tool-call approval.** Read-only allowlisted tools can run automatically; mutating tools require per-call approval (reusing the existing approval-gate pattern). `--yes` only when explicitly requested (CI).
4. **Network & resource limits.** Per-call timeout, output byte cap, and per-run tool-call budget enforced on both client and server sides.
5. **Redaction.** Every tool result is redacted and size-capped before entering prompts, `run_events`, logs, or artifacts.
6. **Server auth.** Outbound server requires a local session token (consistent with the existing `PROBE_LOCAL_TOKEN` model).

### Consequences

- Positive: users can ground generated tests in their cloud MCP ecosystem (n8n workflows, Google APIs, etc.) AND expose Probe to external coding agents — single package for both directions.
- Cost: new package + SDK dependency, dual transport support, extra approval UX, and careful credential isolation; no silent auto-execution of untrusted servers.
- Deferred: stdio local MCP client connections, MCP resource subscriptions/prompts, OAuth for remote MCP servers, and multi-user sharing (local single-user profile first).

## Alternatives considered

- **Client hub only:** rejected — user explicitly wants bidirectional.
- **Single MCP connection:** rejected — directly contradicts the "multiple MCPs" requirement.
- **stdio first:** rejected — user preference is cloud/remote MCPs (n8n, Google, etc.) via HTTP/SSE.
- **Allow all tools with no approval:** rejected — violates the locked security posture.

## Open questions for the user

1. Should the server-side expose the *full* pipeline (scan → plan → generate → run → heal → report) or a curated subset?
2. Server transport: stdio only, or also HTTP/SSE for remote coding agents?
3. Client-side stdio transport: defer entirely, or schedule after remote transports?
4. MCP resource/prompts support, or tools-only for v1?
