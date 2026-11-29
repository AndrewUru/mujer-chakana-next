// Download only assets referenced by the read-only catalogue snapshot. No remote writes.
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, writeFile, copyFile, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const directory = resolve(process.argv[2] || '.next-maiku-backup');
const bytes = await readFile(resolve(directory, 'catalogue.json'));
const hash = value => createHash('sha256').update(value).digest('hex');
if (hash(bytes) !== (await readFile(resolve(directory, 'catalogue.sha256'), 'utf8')).trim()) throw new Error('Catalogue checksum mismatch');
const snapshot = JSON.parse(bytes);
const links = new Map();
for (const [table, rows] of Object.entries(snapshot.tables)) for (const row of rows) {
  for (const field of ['url', 'imagen_url', 'audio_url', 'video_url', 'ritual_pdf']) {
    const value = row[field];
    if (typeof value === 'string' && value.trim()) {
      const url = value.trim();
      links.set(url, [...(links.get(url) || []), { table, id: row.id, field }]);
    }
  }
}
await mkdir(resolve(directory, 'assets'), { recursive: true });
const manifest = { catalogue_sha256: hash(bytes), created_at: new Date().toISOString(), assets: [], failed: [] };
for (const [url, references] of links) {
  try {
    const parsed = new URL(url, 'https://local.invalid');
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('Unsupported asset URL');
    const extension = extname(parsed.pathname).replace(/[^.a-z0-9]/gi, '').slice(0, 12);
    const file = `assets/${hash(url)}${extension}`;
    const destination = resolve(directory, file);
    if (parsed.hostname === 'local.invalid') {
      const local = resolve('public', '.' + parsed.pathname);
      if (!local.startsWith(resolve('public') + '\\') && !local.startsWith(resolve('public') + '/')) throw new Error('Invalid local asset path');
      await copyFile(local, destination);
    } else {
      const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
      await pipeline(Readable.fromWeb(response.body), createWriteStream(destination));
    }
    const checksum = createHash('sha256');
    for await (const chunk of createReadStream(destination)) checksum.update(chunk);
    manifest.assets.push({ url, references, file, bytes: (await stat(destination)).size, sha256: checksum.digest('hex') });
  } catch (error) { manifest.failed.push({ url, references, error: error.message }); }
  console.log(`Assets checked: ${manifest.assets.length + manifest.failed.length}/${links.size}`);
}
await writeFile(resolve(directory, 'assets.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({ downloaded: manifest.assets.length, failed: manifest.failed.length, bytes: manifest.assets.reduce((total, item) => total + item.bytes, 0) }));
if (manifest.failed.length) process.exitCode = 1;
