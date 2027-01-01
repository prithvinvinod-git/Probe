/**
 * Central redaction and safety checks applied to prompts, events, logs,
 * generated specs, and artifacts before anything is persisted or sent out.
 */

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: 'bearer', regex: /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi },
  { name: 'api-key-assignment', regex: /(?:api[_-]?key|token|secret|password|passwd)\s*[:=]\s*["'`]?[A-Za-z0-9._~+/=-]{8,}["'`]?/gi },
  { name: 'aws-key', regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'github-token', regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
  { name: 'openai-token', regex: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'anthropic-token', regex: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'jwt', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { name: 'private-key', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
];

const REDACTED = '[REDACTED]';

export interface RedactionResult {
  text: string;
  matched: string[];
}

export function redactText(input: string): RedactionResult {
  let text = input;
  const matched: string[] = [];
  for (const { name, regex } of SECRET_PATTERNS) {
    // Reset lastIndex for global regex reuse.
    regex.lastIndex = 0;
    if (regex.test(text)) {
      matched.push(name);
      regex.lastIndex = 0;
      text = text.replace(regex, REDACTED);
    }
  }
  return { text, matched };
}

export function redactValue<T>(value: T): { value: T; matched: string[] } {
  const matched = new Set<string>();
  const seen = new WeakSet<object>();

  const walk = (node: unknown): unknown => {
    if (typeof node === 'string') {
      const result = redactText(node);
      result.matched.forEach((m) => matched.add(m));
      return result.text;
    }
    if (node === null || typeof node !== 'object') return node;
    if (seen.has(node)) return node;
    seen.add(node);
    if (Array.isArray(node)) return node.map(walk);
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      out[key] = walk(val);
    }
    return out;
  };

  return { value: walk(value) as T, matched: [...matched] };
}

/** Spec guardrails enforced in code, not only via prompts. */
export interface SpecGuardResult {
  ok: boolean;
  violations: string[];
}

const FORBIDDEN_SPEC_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: 'fixed wait (waitForTimeout)', regex: /\bwaitForTimeout\s*\(/ },
  { name: 'networkidle reliance', regex: /['"`]networkidle['"`]/ },
  { name: 'hardcoded secret', regex: /(?:api[_-]?key|token|secret|password)\s*[:=]\s*['"`][^'"`]{8,}['"`]/i },
  { name: 'hardcoded localhost credential', regex: /https?:\/\/[^/\s]+:[^@/\s]+@/ },
];

export function checkSpecSafety(code: string): SpecGuardResult {
  const violations: string[] = [];
  for (const { name, regex } of FORBIDDEN_SPEC_PATTERNS) {
    if (regex.test(code)) violations.push(name);
  }
  const redaction = redactText(code);
  if (redaction.matched.length > 0) {
    violations.push(`possible secret exposure (${redaction.matched.join(', ')})`);
  }
  return { ok: violations.length === 0, violations };
}

/** SSRF guard for crawl targets. */
export function isBlockedTargetUrl(rawUrl: string, allowLocal = false): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return true;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  const host = url.hostname.toLowerCase();
  if (allowLocal) return false;

  const blockedHosts = new Set([
    'localhost',
    '0.0.0.0',
    '::1',
    '[::1]',
    'metadata.google.internal',
    '169.254.169.254',
  ]);
  if (blockedHosts.has(host)) return true;
  if (host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host.startsWith('127.') || host.startsWith('10.') || host.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  if (/^fc|^fd|^fe80/i.test(host)) return true;
  return false;
}
