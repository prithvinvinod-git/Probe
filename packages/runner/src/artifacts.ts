import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { redactText } from '@probe/shared';

export interface StoredArtifact {
  kind: string;
  sourcePath: string;
  storedPath: string;
  mime: string;
  sha256: string;
  sizeBytes: number;
  redacted: boolean;
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webm': 'video/webm',
  '.zip': 'application/zip',
  '.json': 'application/json',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.html': 'text/html',
  '.xml': 'application/xml',
};

export function mimeForPath(filePath: string): string {
  return MIME_BY_EXT[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
}

export function sha256(buffer: Buffer | string): string {
  return createHash('sha256').update(buffer).digest('hex');
}

export function isTextLike(mime: string, filePath: string): boolean {
  if (mime.startsWith('text/')) return true;
  return ['.json', '.xml', '.svg', '.log', '.md', '.yml', '.yaml', '.js', '.ts', '.txt'].includes(
    extname(filePath).toLowerCase(),
  );
}

export async function collectFiles(root: string): Promise<string[]> {
  const results: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) results.push(full);
    }
  };
  await walk(root);
  return results.sort();
}

export async function storeArtifacts(options: {
  sourceDir: string;
  destDir: string;
  redact?: boolean;
}): Promise<StoredArtifact[]> {
  const sourceDir = resolve(options.sourceDir);
  const destDir = resolve(options.destDir);
  await mkdir(destDir, { recursive: true });
  const files = await collectFiles(sourceDir);
  const stored: StoredArtifact[] = [];

  for (const sourcePath of files) {
    const rel = sourcePath.slice(sourceDir.length).replace(/^[\\/]+/, '') || basename(sourcePath);
    const storedPath = resolve(destDir, rel);
    await mkdir(dirname(storedPath), { recursive: true });
    const mime = mimeForPath(sourcePath);
    let redacted = false;

    if (options.redact !== false && isTextLike(mime, sourcePath)) {
      const raw = await readFile(sourcePath, 'utf8');
      const result = redactText(raw);
      redacted = result.matched.length > 0;
      await writeFile(storedPath, result.text, 'utf8');
      const buf = Buffer.from(result.text, 'utf8');
      stored.push({
        kind: kindFromPath(sourcePath),
        sourcePath,
        storedPath,
        mime,
        sha256: sha256(buf),
        sizeBytes: buf.byteLength,
        redacted,
      });
      continue;
    }

    await copyFile(sourcePath, storedPath);
    const buf = await readFile(storedPath);
    stored.push({
      kind: kindFromPath(sourcePath),
      sourcePath,
      storedPath,
      mime,
      sha256: sha256(buf),
      sizeBytes: buf.byteLength,
      redacted,
    });
  }

  return stored;
}

export function kindFromPath(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.webm')) return 'video';
  if (lower.endsWith('.zip')) return 'trace';
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'screenshot';
  if (lower.endsWith('.xml')) return 'junit';
  if (lower.endsWith('.html')) return 'html-report';
  if (lower.endsWith('.json')) return 'json';
  return 'artifact';
}

export async function cleanupOldArtifacts(root: string, retentionDays: number): Promise<number> {
  if (!Number.isFinite(retentionDays) || retentionDays <= 0) return 0;
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    const full = join(root, entry.name);
    try {
      const info = await stat(full);
      if (info.mtimeMs < cutoff) {
        await rm(full, { recursive: true, force: true });
        removed += 1;
      }
    } catch {
      // ignore
    }
  }
  return removed;
}

export async function readImageAsDataUrl(filePath: string): Promise<{ base64: string; mime: string } | null> {
  try {
    const buf = await readFile(filePath);
    return { base64: buf.toString('base64'), mime: mimeForPath(filePath) };
  } catch {
    return null;
  }
}
