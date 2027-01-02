import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export type RunReportStatus = 'passed' | 'failed' | 'flaky' | 'skipped' | 'error' | 'cancelled';

export interface RunReportTest {
  id: string;
  spec: string;
  title: string;
  status: RunReportStatus;
  durationMs: number;
  error?: string;
  stdout?: string;
  stderr?: string;
  attachments: Array<{ name: string; path: string; contentType?: string }>;
}

export interface RunReport {
  runId: string;
  projectName: string;
  baseUrl?: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  status: RunReportStatus;
  summary: {
    total: number;
    passed: number;
    failed: number;
    flaky: number;
    skipped: number;
  };
  tests: RunReportTest[];
  artifactsDir: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value: string): string {
  return escapeXml(value);
}

export function toJunitXml(report: RunReport): string {
  const failures = report.summary.failed;
  const skipped = report.summary.skipped;
  const cases = report.tests
    .map((test) => {
      const name = escapeXml(test.title);
      const classname = escapeXml(test.spec);
      const time = (test.durationMs / 1000).toFixed(3);
      let body = '';
      if (test.status === 'failed' || test.status === 'error') {
        const msg = escapeXml((test.error ?? 'Test failed').slice(0, 2000));
        body = `\n      <failure message="${msg}">${msg}</failure>\n    `;
      } else if (test.status === 'skipped') {
        body = '\n      <skipped/>\n    ';
      }
      return `    <testcase name="${name}" classname="${classname}" time="${time}">${body}</testcase>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="probe" tests="${report.summary.total}" failures="${failures}" skipped="${skipped}" time="${(report.durationMs / 1000).toFixed(3)}">
  <testsuite name="${escapeXml(report.projectName)}" tests="${report.summary.total}" failures="${failures}" skipped="${skipped}" time="${(report.durationMs / 1000).toFixed(3)}">
${cases}
  </testsuite>
</testsuites>
`;
}

export function toHtmlReport(report: RunReport): string {
  const rows = report.tests
    .map((test) => {
      const color =
        test.status === 'passed'
          ? '#16a34a'
          : test.status === 'failed' || test.status === 'error'
            ? '#dc2626'
            : test.status === 'flaky'
              ? '#d97706'
              : '#6b7280';
      const error = test.error
        ? `<pre style="white-space:pre-wrap;margin:8px 0 0;color:#991b1b">${escapeHtml(test.error.slice(0, 4000))}</pre>`
        : '';
      return `<tr>
  <td style="padding:8px;border-bottom:1px solid #e5e7eb">${escapeHtml(test.spec)}</td>
  <td style="padding:8px;border-bottom:1px solid #e5e7eb">${escapeHtml(test.title)}</td>
  <td style="padding:8px;border-bottom:1px solid #e5e7eb;color:${color};font-weight:600">${escapeHtml(test.status)}</td>
  <td style="padding:8px;border-bottom:1px solid #e5e7eb">${test.durationMs}ms</td>
  <td style="padding:8px;border-bottom:1px solid #e5e7eb">${error || '<span style="color:#6b7280">—</span>'}</td>
</tr>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Probe Report - ${escapeHtml(report.projectName)}</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif; margin: 24px; color: #111827; background: #f9fafb; }
    .card { background: white; border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
    .stat { padding: 12px; border-radius: 10px; background: #f3f4f6; }
    .label { font-size: 12px; color: #6b7280; text-transform: uppercase; letter-spacing: .04em; }
    .value { font-size: 24px; font-weight: 700; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th { text-align: left; padding: 8px; border-bottom: 2px solid #e5e7eb; color: #374151; }
    code { background: #f3f4f6; padding: 2px 6px; border-radius: 6px; }
  </style>
</head>
<body>
  <div class="card">
    <h1 style="margin:0 0 8px">Probe Run Report</h1>
    <div style="color:#6b7280">Run <code>${escapeHtml(report.runId)}</code> · ${escapeHtml(report.projectName)}${report.baseUrl ? ` · ${escapeHtml(report.baseUrl)}` : ''}</div>
    <div style="color:#6b7280;margin-top:4px">${escapeHtml(report.startedAt)} → ${escapeHtml(report.finishedAt)} (${report.durationMs}ms)</div>
  </div>
  <div class="grid" style="margin-bottom:16px">
    <div class="stat"><div class="label">Status</div><div class="value">${escapeHtml(report.status)}</div></div>
    <div class="stat"><div class="label">Total</div><div class="value">${report.summary.total}</div></div>
    <div class="stat"><div class="label">Passed</div><div class="value" style="color:#16a34a">${report.summary.passed}</div></div>
    <div class="stat"><div class="label">Failed</div><div class="value" style="color:#dc2626">${report.summary.failed}</div></div>
    <div class="stat"><div class="label">Flaky</div><div class="value" style="color:#d97706">${report.summary.flaky}</div></div>
    <div class="stat"><div class="label">Skipped</div><div class="value" style="color:#6b7280">${report.summary.skipped}</div></div>
  </div>
  <div class="card">
    <h2 style="margin:0 0 12px;font-size:18px">Tests</h2>
    <table>
      <thead><tr><th>Spec</th><th>Test</th><th>Status</th><th>Duration</th><th>Details</th></tr></thead>
      <tbody>
${rows || '<tr><td colspan="5" style="padding:12px;color:#6b7280">No tests executed.</td></tr>'}
      </tbody>
    </table>
  </div>
  <div class="card" style="color:#6b7280;font-size:13px">Artifacts: ${escapeHtml(report.artifactsDir)}</div>
</body>
</html>`;
}

export function toJsonSummary(report: RunReport): string {
  return JSON.stringify(report, null, 2);
}

export interface WrittenReports {
  jsonPath: string;
  junitPath?: string;
  htmlPath?: string;
}

export async function writeReports(
  report: RunReport,
  outDir: string,
  options: { junit?: boolean; html?: boolean; json?: boolean } = {},
): Promise<WrittenReports> {
  const dir = resolve(outDir);
  await mkdir(dir, { recursive: true });
  const jsonPath = resolve(dir, 'report.json');
  const result: WrittenReports = { jsonPath };

  if (options.json !== false) {
    await writeFile(jsonPath, toJsonSummary(report), 'utf8');
  }
  if (options.junit !== false) {
    const junitPath = resolve(dir, 'junit.xml');
    await writeFile(junitPath, toJunitXml(report), 'utf8');
    result.junitPath = junitPath;
  }
  if (options.html !== false) {
    const htmlPath = resolve(dir, 'report.html');
    await writeFile(htmlPath, toHtmlReport(report), 'utf8');
    result.htmlPath = htmlPath;
  }
  return result;
}

export function resolveReportPaths(outDir: string): { json: string; junit: string; html: string } {
  const dir = resolve(outDir);
  return {
    json: resolve(dir, 'report.json'),
    junit: resolve(dir, 'junit.xml'),
    html: resolve(dir, 'report.html'),
  };
}
