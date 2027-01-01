import { mkdir, writeFile, rename } from 'node:fs/promises';
import { dirname, isAbsolute, resolve, sep } from 'node:path';

/** Resolve a configured path relative to project root, rejecting traversal outside root unless allowed. */
export function resolveWithinRoot(root: string, target: string, allowOutside = false): string {
  const rootAbs = resolve(root);
  const targetAbs = isAbsolute(target) ? resolve(target) : resolve(rootAbs, target);
  if (!allowOutside && targetAbs !== rootAbs && !targetAbs.startsWith(rootAbs + sep)) {
    throw new Error(`Path escapes project root: ${target}`);
  }
  return targetAbs;
}

export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

/** Atomic file write (temp file in same directory + rename) for cross-platform durability. */
export async function writeFileAtomic(filePath: string, content: string | Uint8Array): Promise<void> {
  await ensureDir(dirname(filePath));
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, content);
  await rename(tmp, filePath);
}

/** Strip BOM and normalize Windows line endings for stable hashing/comparison. */
export function normalizeText(input: string): string {
  return input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}
