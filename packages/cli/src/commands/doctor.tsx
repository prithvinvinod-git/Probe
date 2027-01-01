import { render } from 'ink';
import { findConfigPath, loadProbeConfig, runDoctorChecks } from '@probe/core';
import { DoctorView } from '../tui/DoctorView.js';

export interface DoctorOptions {
  json?: boolean;
  skipDatabase?: boolean;
  tui?: boolean;
}

export async function runDoctor(options: DoctorOptions = {}): Promise<number> {
  const configPath = await findConfigPath(process.cwd());
  const config = configPath ? (await loadProbeConfig(process.cwd(), configPath)).config : undefined;
  const check = () => runDoctorChecks({ config, rootDir: process.cwd(), skipDatabase: options.skipDatabase });
  const report = await check();

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
    return report.ok ? 0 : 1;
  }

  if (options.tui === false || !process.stdin.isTTY) {
    for (const item of report.checks) {
      const icon = item.status === 'ok' ? '✓' : item.status === 'warn' ? '!' : '✗';
      console.log(`${icon} ${item.label} — ${item.detail}`);
      if (item.status !== 'ok' && item.fix) console.log(`    fix: ${item.fix}`);
    }
    console.log(report.ok ? 'READY' : 'SETUP REQUIRED');
    return report.ok ? 0 : 1;
  }

  await new Promise<void>((resolve) => {
    const instance = render(
      <DoctorView
        initialReport={report}
        check={check}
        onQuit={() => {
          instance.unmount();
          resolve();
        }}
      />,
    );
  });
  return report.ok ? 0 : 1;
}
