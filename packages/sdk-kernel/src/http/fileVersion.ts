import { createHash } from 'node:crypto';
import fs from 'node:fs';

/**
 * What names a file's version — its ETag, a `?v=` — read off its CONTENT, never its modification time alone.
 *
 * A reproducible image sets every file's time to one instant (`SOURCE_DATE_EPOCH=0`, BuildKit's `rewrite-timestamp`), so
 * a release's files share their mtime with the last release's: a `?v=` taken from the mtime stayed `0` from one release
 * to the next, browsers kept the SDK they had cached `immutable` for a year, and the new server's pages failed to
 * hydrate against it; an ETag of mtime and size answered 304 to a changed file of the same length.
 *
 * Hashed once per file and kept while its mtime and size are what they were: in an image they never change while the
 * process runs, and a file rebuilt in development changes them.
 */
const known = new Map<string, { mtimeMs: number; size: number; version: string }>();

export const fileVersion = (filePath: string, stat: fs.Stats = fs.statSync(filePath)): string => {
  const kept = known.get(filePath);
  if (kept?.mtimeMs === stat.mtimeMs && kept.size === stat.size) {
    return kept.version;
  }

  const version = createHash('sha256').update(fs.readFileSync(filePath)).digest('base64url').slice(0, 16);
  known.set(filePath, { mtimeMs: stat.mtimeMs, size: stat.size, version });

  return version;
};
