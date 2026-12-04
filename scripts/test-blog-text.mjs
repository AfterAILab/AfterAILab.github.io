#!/usr/bin/env node
// Tests the title and summary taken from a blog post's body (src/lib/blog-text.ts): the summary is what the
// blog list, the post's <meta name="description"> / og:description and the feed's <description> show.
// Usage: pnpm test:blog-text   (Node 23.6+, which runs TypeScript)
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { excerpt, openingHeading } = await import(join(root, 'src/lib/blog-text.ts'));

const cases = [
  // Kakiaji writes the body right under the heading, with no blank line between.
  ['text right under the heading is the first paragraph', '# 題\n　本文の一行目。\n　二行目。\n\n　次の段落。', '本文の一行目。二行目。'],
  ['a one-paragraph post under its heading', '# 題\n　ただ一つの段落。', 'ただ一つの段落。'],
  ['the first paragraph, not the second, under the heading', '# 題\n　一つ目。\n\n　二つ目。', '一つ目。'],
  ['a blank line after the heading', '# 題\n\n　本文。', '本文。'],
  ['a heading alone is skipped', '# 題\n\n## 小見出し\n\n本文。', '本文。'],
  ['a #tag is not a heading', '#タグ から始まる。', '#タグ から始まる。'],
  ['an image right under the heading is skipped', '# 題\n![写真](./a.jpg)\n\n本文。', '本文。'],
  ['Latin lines join with a space', 'Hello\nworld.', 'Hello world.'],
  ['mixed lines join with a space', 'AI\nにより', 'AI により'],
  ['emphasis is joined after it is stripped', '**大事**\nな話', '大事な話'],
  ['links keep their text', '[リンク](https://a.example)の先', 'リンクの先'],
  ['footnote marks are left out', '本文[^1]。\n\n[^1]: 注。', '本文。'],
  ['long text is cut', `# 題\n${'あ'.repeat(120)}`, `${'あ'.repeat(110)}…`],
  ['nothing to summarize', '# 題\n\n```\ncode\n```', ''],
];

let failed = 0;
for (const [name, body, want] of cases) {
  const got = excerpt(body);
  if (got !== want) {
    failed++;
    console.error(`✗ excerpt: ${name}\n  want ${JSON.stringify(want)}\n  got  ${JSON.stringify(got)}`);
  }
}
const headings = [
  ['# 題\n本文', '題'],
  ['\n# 題 #\n', '題'],
  ['本文\n# 題', undefined],
];
for (const [body, want] of headings) {
  const got = openingHeading(body);
  if (got !== want) {
    failed++;
    console.error(`✗ openingHeading(${JSON.stringify(body)})\n  want ${JSON.stringify(want)}\n  got  ${JSON.stringify(got)}`);
  }
}
const total = cases.length + headings.length;
console.log(`${total - failed}/${total} expectations hold`);
process.exit(failed ? 1 : 0);
