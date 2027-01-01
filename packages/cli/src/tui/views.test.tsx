import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'ink-testing-library';
import type { DoctorReport } from '@probe/shared';
import { DoctorView } from './DoctorView.js';
import { ShellView } from './ShellView.js';

const report: DoctorReport = {
  ok: false,
  platform: 'win32',
  arch: 'x64',
  nodeVersion: 'v22.15.1',
  checks: [
    { id: 'node', label: 'Node.js >= 22', status: 'ok', detail: 'v22.15.1' },
    { id: 'docker', label: 'Docker daemon', status: 'error', detail: 'offline', fix: 'Start Docker Desktop' },
  ],
};

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

describe('Ink TUI views', () => {
  it('renders doctor report with fixes and responds to r/q keys', async () => {
    const onQuit = vi.fn();
    const check = vi.fn().mockResolvedValue({ ...report, ok: true });
    const { lastFrame, stdin, unmount } = render(
      <DoctorView initialReport={report} check={check} onQuit={onQuit} />,
    );
    await tick();
    expect(lastFrame()).toContain('probe doctor');
    expect(lastFrame()).toContain('fix: Start Docker Desktop');
    expect(lastFrame()).toContain('SETUP REQUIRED');

    stdin.write('r');
    await tick();
    expect(check).toHaveBeenCalledTimes(1);

    stdin.write('q');
    await tick();
    expect(onQuit).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('renders shell command list and responds to navigation and quit', async () => {
    const onQuit = vi.fn();
    const { lastFrame, stdin, unmount } = render(<ShellView onQuit={onQuit} />);
    await tick();
    expect(lastFrame()).toContain('PROBE');
    expect(lastFrame()).toContain('probe init');
    expect(lastFrame()).toContain('probe doctor');
    expect(lastFrame()).toContain('probe dashboard');

    stdin.write('\u001B[B');
    stdin.write('q');
    await tick();
    expect(onQuit).toHaveBeenCalledTimes(1);
    unmount();
  });
});
