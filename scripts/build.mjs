// Static build: src/ -> dist/. No bundler needed; output is plain HTML, CSS and ES modules.
import { cp, rm, mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const dist = join(root, 'dist');

if (!existsSync(join(src, 'index.html'))) throw new Error('src/index.html missing');
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(src, dist, { recursive: true });

// Cloudflare Pages headers + SPA-free 404 behaviour
await writeFile(join(dist, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/img/*
  Cache-Control: public, max-age=31536000, immutable
/css/*
  Cache-Control: public, max-age=3600
/js/*
  Cache-Control: public, max-age=3600
`);

let files = 0, bytes = 0;
async function walk(d) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) await walk(p); else { files++; bytes += (await stat(p)).size; }
  }
}
await walk(dist);
for (const must of ['index.html', 'css/style.css', 'js/main.js', 'img/favicon.svg', 'img/logo-512.png']) {
  if (!existsSync(join(dist, must))) throw new Error('dist missing ' + must);
}
console.log(`dist/ ready: ${files} files, ${(bytes / 1024).toFixed(0)} KiB`);
