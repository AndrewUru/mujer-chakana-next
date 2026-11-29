// Offline integrity verification: never connects to a service or modifies the archive.
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
const directory = resolve(process.argv[2] || '.next-maiku-backup');
async function checksum(file) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest('hex');
}
const catalogHash = await checksum(resolve(directory, 'catalogue.json'));
if (catalogHash !== (await readFile(resolve(directory, 'catalogue.sha256'), 'utf8')).trim()) throw new Error('Catalogue checksum mismatch');
const manifest = JSON.parse(await readFile(resolve(directory, 'assets.json'), 'utf8'));
if (manifest.catalogue_sha256 !== catalogHash) throw new Error('Assets belong to a different catalogue snapshot');
for (const asset of manifest.assets) {
  const file = resolve(directory, asset.file), inside = relative(directory, file);
  if (inside.startsWith('..') || isAbsolute(inside)) throw new Error('Asset outside archive');
  if (await checksum(file) !== asset.sha256) throw new Error('Asset checksum mismatch');
}
if (manifest.failed.length) throw new Error(`${manifest.failed.length} assets still require recovery; see the local manifest.`);
console.log(`PASS: catalogue checksum and ${manifest.assets.length} asset checksums. This is a catalogue archive, not a full database restore.`);
