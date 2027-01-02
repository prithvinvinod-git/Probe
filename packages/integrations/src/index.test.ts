import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { toHtmlReport, toJunitXml, writeReports, type RunReport } from './index.js';

function sampleReport(): RunReport {
  return {
    runId: 'run_123',
    projectName: 'demo-app',
    baseUrl: 'http://localhost:3000',
    startedAt: '2026-01-01T00:00:00.000Z',
    finishedAt: '2026-01-01T00:00:01.500Z',
    durationMs: 1500,
    status: 'failed',
    summary: { total: 2, passed: 1, failed: 1, flaky: 0, skipped: 0 },
    tests: [
      {
        id: 'a',
        spec: 'tests/login.spec.ts',
        title: 'logs in',
        status: 'passed',
        durationMs: 500,
        attachments: [],
      },
      {
        id: 'b',
        spec: 'tests/login.spec.ts',
        title: 'shows error',
        status: 'failed',
        durationMs: 1000,
        error: 'Expected "Invalid password" to be visible',
        attachments: [{ name: 'screenshot', path: 'shot.png' }],
      },
    ],
    artifactsDir: '/tmp/artifacts/run_123',
  };
}

describe('integrations reports', () => {
  it('renders JUnit XML with failures', () => {
    const xml = toJunitXml(sampleReport());
    expect(xml).toContain('<testsuite');
    expect(xml).toContain('tests="2"');
    expect(xml).toContain('failures="1"');
    expect(xml).toContain('logs in');
    expect(xml).toContain('<failure');
    expect(xml).toContain('Expected &quot;Invalid password&quot;');
  });

  it('renders HTML report with summary and rows', () => {
    const html = toHtmlReport(sampleReport());
    expect(html).toContain('Probe Run Report');
    expect(html).toContain('demo-app');
    expect(html).toContain('shows error');
    expect(html).toContain('>failed<');
  });

  it('writes json/junit/html files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'probe-report-'));
    const out = await writeReports(sampleReport(), dir, { json: true, junit: true, html: true });
    const json = JSON.parse(await readFile(out.jsonPath, 'utf8')) as RunReport;
    expect(json.runId).toBe('run_123');
    expect(out.junitPath).toBeTruthy();
    expect(out.htmlPath).toBeTruthy();
    const junit = await readFile(out.junitPath!, 'utf8');
    expect(junit).toContain('<?xml');
  });
});
