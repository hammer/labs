import { spawnSync } from 'child_process';

// One-shot batched blob fetch. Spawns a single `git cat-file --batch`
// process and reads N blobs in one round-trip instead of N processes.
export function batchFetchBlobs(refs: string[]): Map<string, string | null> {
  const result = new Map<string, string | null>();
  if (refs.length === 0) return result;
  const input = refs.join('\n') + '\n';
  const out = spawnSync('git', ['cat-file', '--batch'], {
    input,
    maxBuffer: 512 * 1024 * 1024,
  });
  if (out.status !== 0 && !out.stdout) {
    return result;
  }
  const buf: Buffer = out.stdout;
  let pos = 0;
  for (const ref of refs) {
    if (pos >= buf.length) { result.set(ref, null); continue; }
    // Find end of header line.
    const nl = buf.indexOf(0x0a, pos);
    if (nl < 0) { result.set(ref, null); break; }
    const header = buf.slice(pos, nl).toString('utf-8');
    pos = nl + 1;
    // Header format: "<sha> <type> <size>" or "<ref> missing"
    if (header.endsWith(' missing')) {
      result.set(ref, null);
      continue;
    }
    const parts = header.split(' ');
    const size = parseInt(parts[parts.length - 1]!, 10);
    if (Number.isNaN(size)) { result.set(ref, null); continue; }
    const content = buf.slice(pos, pos + size).toString('utf-8');
    pos += size;
    // Skip trailing newline after the blob.
    if (buf[pos] === 0x0a) pos += 1;
    result.set(ref, content);
  }
  return result;
}
