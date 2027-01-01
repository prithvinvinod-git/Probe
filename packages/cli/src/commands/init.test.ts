import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadProbeConfig } from '@probe/core';
import { runInit } from './init.js';

describe('probe init', () => {
  it('creates config, workspace dirs, compose, gitignore and env example', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'probe-init-'));
    try {
      await runInit({ name: 'sample-app', url: 'http://localhost:3000', dir });
      const loaded = await loadProbeConfig(dir);
      expect(loaded.config.name).toBe('sample-app');
      expect(loaded.config.limits.crawl.allowLocal).toBe(true);
      expect(await readFile(join(dir, 'docker-compose.yml'), 'utf8')).toContain('postgres:16-alpine');
      expect(await readFile(join(dir, '.gitignore'), 'utf8')).toContain('.probe/');
      expect(await readFile(join(dir, '.probe/.gitignore'), 'utf8')).toContain('!.gitignore');
      expect(await readFile(join(dir, '.env.example'), 'utf8')).toContain('DATABASE_URL');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('refuses to overwrite an existing config without --yes/--force', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'probe-init-'));
    try {
      await runInit({ name: 'sample', dir });
      await expect(runInit({ name: 'sample', dir })).rejects.toThrow(/already exists/);
      await expect(runInit({ name: 'sample', dir, force: true })).resolves.toBeUndefined();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
