#!/usr/bin/env node
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const STANDALONE = process.env.STANDALONE === '1';

const RUNTIME_ENTRIES = [
  'index.html',
  'src',
  'styles.css',
  'tokens.css',
  'favicon.svg',
  'favicon-32.png',
  'apple-touch-icon.png',
  'logo.svg',
];

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

for (const entry of RUNTIME_ENTRIES) {
  const srcPath = path.join(ROOT, entry);
  if (!existsSync(srcPath)) continue;
  await cp(srcPath, path.join(DIST, entry), { recursive: true });
}

if (STANDALONE) {
  const indexPath = path.join(DIST, 'index.html');
  let html = await readFile(indexPath, 'utf8');
  html = html.replace(
    /\s*<!--\s*cognotik:game-bar:start[\s\S]*?cognotik:game-bar:end\s*-->\s*/gi,
    '\n'
  );
  html = html.replace(
    /\s*<script\b[^>]*\bsrc=["']\/js\/multiplayer\.js["'][^>]*>\s*<\/script>\s*/gi,
    '\n'
  );
  await writeFile(indexPath, html, 'utf8');
}

await writeFile(path.join(DIST, '.nojekyll'), '', 'utf8');
console.log(`Built ${STANDALONE ? 'standalone ' : ''}bundle in dist/`);
