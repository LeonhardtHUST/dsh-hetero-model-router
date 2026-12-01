import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lines = readFileSync(resolve(root, 'SHA256SUMS'), 'utf8').trim().split(/\r?\n/);
const seen = new Set();
let failures = 0;
for (const line of lines) {
  const match = /^([a-f0-9]{64}) {2}(.+)$/.exec(line);
  if (!match) throw new Error(`Invalid checksum line: ${line}`);
  const [, expected, relative] = match;
  const absolute = resolve(root, relative);
  if (!absolute.startsWith(root + sep) || seen.has(relative)) {
    throw new Error(`Unsafe or duplicated checksum path: ${relative}`);
  }
  seen.add(relative);
  try {
    const actual = createHash('sha256').update(readFileSync(absolute)).digest('hex');
    if (actual !== expected) throw new Error('SHA-256 mismatch');
  } catch (error) {
    console.error(`${relative}: ${error.message}`);
    failures += 1;
  }
}
console.log(`Integrity: ${seen.size - failures}/${seen.size} files passed.`);
process.exitCode = failures === 0 ? 0 : 1;
