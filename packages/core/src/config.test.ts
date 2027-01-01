import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateDefaultConfig, loadProbeConfig, writeDefaultConfig } from './config.js';
import { runDoctorChecks } from './doctor.js';

describe('config loader', () => {
  it('generates valid config with allowLocal for local targets', () => {
    const source = generateDefaultConfig('demo', 'http://localhost:3000', true);
    expect(source).toContain('allowLocal: true');
    expect(source).not.toContain("from '@probe/cli'");
  });

  it('writes and loads probe.config.ts via jiti', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'probe-config-'));
    try {
      const file = await writeDefaultConfig(dir, 'demo', 'https://example.com');
      const loaded = await loadProbeConfig(dir, file);
      expect(loaded.config.name).toBe('demo');
      expect(loaded.config.baseUrl).toBe('https://example.com');
      expect(loaded.config.limits.crawl.allowLocal).toBe(false);
      expect(loaded.hash).toMatch(/^[a-f0-9]{64}$/);
      expect(await readFile(file, 'utf8')).toContain('export default');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('doctor checks', () => {
  it('reports platform and node checks without database', async () => {
    const report = await runDoctorChecks({ skipDatabase: true });
    expect(report.platform).toBe(process.platform);
    expect(report.arch).toBe(process.arch);
    expect(report.checks.find((c) => c.id === 'node')?.status).toBe('ok');
    expect(report.checks.find((c) => c.id === 'platform')?.status).toBe('ok');
  }, 20000);
});
