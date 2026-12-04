#!/usr/bin/env node
// Builds what Kakiaji needs to render a document as afterai.dev renders a blog post's body, and to post it there
// (Kakiaji's preview shows it in the editor's own look, not the site's):
//
//   kakiaji-markdown.js  the site's Markdown renderer (src/lib/blog-markdown/), one script for JavaScriptCore, for
//                     the preview alone: it defines globalThis.KakiajiMarkdown with render(markdown, imageBase) and
//                     nothing else (kakiaji-preview.ts). The App Store builds of Kakiaji carry only this one.
//   blog-markdown.js  the same renderer with posting, for Kakiaji's personal builds: globalThis.BlogMarkdown with
//                     render, inspect(markdown) / rewriteImages(markdown, paths) (src/lib/blog-markdown/publish.ts)
//                     and siteID(fileName) (kakiaji.ts)
//   blog-rules.json   what a blog image must be to publish (src/lib/blog-rules.json); Kakiaji checks the
//                     images it re-encodes for a post against it
//
// Usage: pnpm build:renderer [out-dir]   (default: dist-renderer/). Kakiaji's `make sync-renderer` runs this.
import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] ?? join(root, 'dist-renderer'));
await mkdir(out, { recursive: true });

const bundles = [
  ['kakiaji-preview.ts', 'kakiaji-markdown.js'],
  ['kakiaji.ts', 'blog-markdown.js'],
];
for (const [entry, file] of bundles) await build({
  entryPoints: [join(root, 'src/lib/blog-markdown', entry)],
  outfile: join(out, file),
  bundle: true,
  format: 'iife',
  platform: 'neutral',
  mainFields: ['module', 'main'],
  // JavaScriptCore of macOS 15 (Safari 18).
  target: 'safari18',
  minify: true,
  legalComments: 'eof',
  logLevel: 'warning',
});

await copyFile(join(root, 'src/lib/blog-rules.json'), join(out, 'blog-rules.json'));

console.log(`wrote ${[...bundles.map(([, file]) => file), 'blog-rules.json'].map((f) => join(out, f)).join(', ')}`);
