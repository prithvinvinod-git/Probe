import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectFiles, kindFromPath, storeArtifacts } from './artifacts.js';

describe('runner artifacts', () => {
  it('classifies artifact kinds', () => {
    expect(kindFromPath('trace.zip')).toBe('trace');
    expect(kindFromPath('video.webm')).toBe('video');
    expect(kindFromPath('shot.PNG')).toBe('screenshot');
    expect(kindFromPath('report.html')).toBe('html-report');
  });

  it('collects files recursively', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'probe-art-'));
    await mkdir(join(dir, 'nested'), { recursive: true });
    await writeFile(join(dir, 'a.txt'), 'hello', 'utf8');
    await writeFile(join(dir, 'nested', 'b.txt'), 'world', 'utf8');
    const files = await collectFiles(dir);
    expect(files.length).toBe(2);
    expect(files.some((f) => f.endsWith('a.txt'))).toBe(true);
    expect(files.some((f) => f.endsWith('b.txt'))).toBe(true);
  });

  it('stores artifacts and redacts text content', async () => {
    const source = await mkdtemp(join(tmpdir(), 'probe-src-'));
    const dest = await mkdtemp(join(tmpdir(), 'probe-dest-'));
    await writeFile(join(source, 'log.txt'), 'token=sk-abcdefghijklmnopqrstuvwx', 'utf8');
    await writeFile(join(source, 'image.png'), Buffer.from([137, 80, 78, 71]), 'binary');

    const stored = await storeArtifacts({ sourceDir: source, destDir: dest, redact: true });
    expect(stored.length).toBe(2);

    const log = stored.find((s) => s.storedPath.endsWith('log.txt'));
    expect(log?.redacted).toBe(true);
    const content = await readFile(log!.storedPath, 'utf8');
    expect(content).not.toContain('sk-abcdefghijklmnopqrstuvwx');
    expect(content).toContain('[REDACTED]');

    const image = stored.find((s) => s.storedPath.endsWith('image.png'));
    expect(image?.redacted).toBe(false);
  });
});
