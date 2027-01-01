import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ProbeConfigSchema,
  checkSpecSafety,
  isBlockedTargetUrl,
  redactText,
  redactValue,
  resolveWithinRoot,
} from './index.js';

describe('ProbeConfigSchema', () => {
  it('applies lean defaults', () => {
    const cfg = ProbeConfigSchema.parse({ name: 'demo', baseUrl: 'https://example.com' });
    expect(cfg.limits.crawl.maxPages).toBe(50);
    expect(cfg.limits.index.maxFiles).toBe(3000);
    expect(cfg.limits.execution.workers).toBe(2);
    expect(cfg.liveView.transport).toBe('websocket');
    expect(cfg.approval).toEqual({ plan: true, diff: true });
    expect(cfg.packs).toEqual([
      { id: 'a11y', enabled: true, options: {} },
      { id: 'links', enabled: true, options: {} },
      { id: 'console-network', enabled: true, options: {} },
    ]);
  });

  it('rejects invalid URLs', () => {
    expect(() => ProbeConfigSchema.parse({ name: 'demo', baseUrl: 'not-a-url' })).toThrow();
  });
});

describe('redaction', () => {
  it('redacts API keys, bearer tokens and JWTs', () => {
    const input = 'Authorization: Bearer abcdef1234567890abcdef and apiKey="sk-1234567890abcdefghij"';
    const result = redactText(input);
    expect(result.text).not.toContain('abcdef1234567890abcdef');
    expect(result.matched.length).toBeGreaterThan(0);
  });

  it('redacts nested objects recursively', () => {
    const { value, matched } = redactValue({
      event: 'console',
      text: 'token=superSecretValue123',
      nested: { deep: 'ghp_1234567890123456789012345678901234' },
    });
    expect(JSON.stringify(value)).not.toContain('superSecretValue123');
    expect(JSON.stringify(value)).not.toContain('ghp_1234567890123456789012345678901234');
    expect(matched.length).toBe(2);
  });
});

describe('checkSpecSafety', () => {
  it('rejects fixed waits, networkidle and secrets', () => {
    const result = checkSpecSafety(`
      await page.waitForTimeout(3000);
      await page.goto(url, { waitUntil: 'networkidle' });
      const apiKey = 'sk-1234567890abcdefghij';
    `);
    expect(result.ok).toBe(false);
    expect(result.violations.join(' ')).toContain('waitForTimeout');
    expect(result.violations.join(' ')).toContain('networkidle');
  });

  it('accepts deterministic Playwright code', () => {
    expect(checkSpecSafety(`await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();`).ok).toBe(true);
  });
});

describe('isBlockedTargetUrl', () => {
  it('blocks private/loopback/metadata hosts by default', () => {
    expect(isBlockedTargetUrl('http://127.0.0.1:3000')).toBe(true);
    expect(isBlockedTargetUrl('http://localhost:3000')).toBe(true);
    expect(isBlockedTargetUrl('http://169.254.169.254/latest/meta-data')).toBe(true);
    expect(isBlockedTargetUrl('http://10.0.0.5')).toBe(true);
    expect(isBlockedTargetUrl('file:///etc/passwd')).toBe(true);
  });

  it('allows public URLs and honors --allow-local', () => {
    expect(isBlockedTargetUrl('https://example.com')).toBe(false);
    expect(isBlockedTargetUrl('http://127.0.0.1:3000', true)).toBe(false);
  });
});

describe('resolveWithinRoot', () => {
  it('rejects directory traversal', () => {
    expect(() => resolveWithinRoot('/tmp/proj', '../outside')).toThrow(/escapes project root/);
    expect(resolveWithinRoot('/tmp/proj', 'tests/probe')).toBe(resolve('/tmp/proj', 'tests/probe'));
  });
});
