#!/usr/bin/env node
// Tests the blog renderer bundle that Kakiaji runs (scripts/build-blog-renderer.mjs):
//   1. expectations on its HTML, run in a bare V8 context (no console, no Node APIs), and
//   2. expectations on what it gives Kakiaji for posting a text (inspect, rewriteImages), and
//   3. on macOS, that JavaScriptCore (what Kakiaji uses) renders every case byte for byte as V8 does,
//      since the site renders with Node and the preview must read Markdown as it does (only code blocks differ, on
//      purpose: Kakiaji's carry github-light and github-dark as CSS variables), and inspects and rewrites alike,
//   4. that the preview-only bundle (kakiaji-markdown.js, the App Store builds') renders exactly as the posting
//      bundle does and holds nothing of posting, and
//   5. that the site's own render (render.ts without options) still colours code with github-dark inline.
// Usage: pnpm test:renderer
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'blog-renderer-'));
execFileSync(process.execPath, [join(root, 'scripts/build-blog-renderer.mjs'), work], { stdio: 'ignore' });
const bundle = readFileSync(join(work, 'blog-markdown.js'), 'utf8');

const context = vm.createContext({});
vm.runInContext(bundle, context);
const render = (markdown, imageBase = '') => context.BlogMarkdown.render(markdown, imageBase);
const plain = (markdown, imageBase) => render(markdown, imageBase).replace(/ data-sourcepos="[^"]*"/g, '');

const cases = [
  ['Japanese lines join without a space', '今日は晴れ。散歩した。\n明日は雨らしい。', (h) => h === '<p>今日は晴れ。散歩した。明日は雨らしい。</p>'],
  ['Latin lines keep their break', 'Hello\nworld', (h) => h === '<p>Hello\nworld</p>'],
  ['mixed lines keep their break', 'AI\nにより', (h) => h === '<p>AI\nにより</p>'],
  ['the join looks inside emphasis', '**大事**\nな話', (h) => h === '<p><strong>大事</strong>な話</p>'],
  ['the join looks inside a link', '[リンク](https://a.example)\nの先', (h) => h === '<p><a href="https://a.example">リンク</a>の先</p>'],
  ['a blank line starts a paragraph', '一。\n\n二。', (h) => h === '<p>一。</p>\n<p>二。</p>'],
  ['tables', '| a | b |\n|---|---|\n| 1 | 2 |', (h) => h.includes('<table>') && h.includes('<td>1</td>')],
  ['strikethrough', '~~消す~~', (h) => h.includes('<del>消す</del>')],
  ['task lists', '- [x] 済み', (h) => h.includes('<input type="checkbox" checked disabled>')],
  ['autolinks', 'https://example.com を見て', (h) => h.includes('<a href="https://example.com">')],
  ['smart punctuation', '"引用" -- と --- と ...', (h) => h === '<p>“引用” – と — と …</p>'],
  ['heading ids', '## はじめに', (h) => h === '<h2 id="はじめに">はじめに</h2>'],
  ['raw HTML is left out', '<script>alert(1)</script>\n\n<b>太字</b>', (h) => !h.includes('<script') && !h.includes('<b>')],
  ['unsafe link targets are emptied', '[x](javascript:alert(1)) [y](data:text/html,1)', (h) => h === '<p><a href="">x</a> <a href="">y</a></p>'],
  ['safe link targets stay', '[x](mailto:a@example.com) [y](./next/) [z](#top)', (h) => h.includes('href="mailto:a@example.com"') && h.includes('href="./next/"') && h.includes('href="#top"')],
  [
    'relative images resolve against the base',
    '![写真](<./写真 1.jpg>) ![b](img/b.png) ![c](https://example.com/c.png)',
    (h) =>
      h.includes('src="file:///docs/%E5%86%99%E7%9C%9F%201.jpg"') &&
      h.includes('src="file:///docs/img/b.png"') &&
      h.includes('src="https://example.com/c.png"') &&
      h.includes('loading="lazy"'),
    'file:///docs',
  ],
  ['reference-style images resolve too', '![a][p]\n\n[p]: ./p.png', (h) => h.includes('src="file:///docs/p.png"'), 'file:///docs/'],
  ['an unsafe image source is emptied', '![a](javascript:x)', (h) => h.includes('src=""'), 'file:///docs/'],
  ['without a base, images stay as written', '![a](./p.png)', (h) => h.includes('src="./p.png"')],
  // Kakiaji's page picks github-light or github-dark by its appearance from CSS variables; nothing is coloured inline.
  // (The site's own pages keep github-dark inline: render.ts's default.)
  [
    'code is coloured by Shiki, light and dark',
    '```js\nconst a = 1;\n```',
    (h) =>
      h.includes('class="shiki shiki-themes github-light github-dark"') &&
      h.includes('--shiki-light-bg:#fff;--shiki-dark-bg:#24292e') &&
      h.includes('<span style="--shiki-light:#D73A49;--shiki-dark:#F97583">const</span>') &&
      h.includes('> =</span>') &&
      !/[";]color:|background-color:/.test(h),
  ],
  ['code without a language still gets the code style', '```\nplain\n```', (h) => h.includes('class="shiki shiki-themes github-light github-dark"')],
  ['an unknown language falls back to plain text', '```nosuchlang\nx\n```', (h) => h.includes('class="shiki shiki-themes github-light github-dark"')],
  ['footnotes', '本文[^1]\n\n[^1]: 注。', (h) => h.includes('class="footnotes"') && h.includes('脚注')],
];

let failed = 0;
for (const [name, markdown, check, base] of cases) {
  const html = plain(markdown, base).trim();
  if (!check(html)) {
    failed++;
    console.error(`✗ ${name}\n  ${JSON.stringify(html)}`);
  }
}
const positions = render('# 見出し\n\n本文');
if (!positions.includes('<h1 id="見出し" data-sourcepos="1:1-1:6">') || !positions.includes('<p data-sourcepos="3:1-3:3">')) {
  failed++;
  console.error(`✗ source positions\n  ${JSON.stringify(positions)}`);
}
console.log(`${cases.length + 1 - failed}/${cases.length + 1} expectations hold`);

// Posting (src/lib/blog-markdown/publish.ts). Results cross the context boundary as JSON, as they reach Kakiaji.
const inspect = (markdown) => JSON.parse(JSON.stringify(context.BlogMarkdown.inspect(markdown)));
const rewrite = (markdown, paths) => context.BlogMarkdown.rewriteImages(markdown, paths);
const throws = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const post = [
  '# 題',
  '',
  '- x\t![駅前](写真/IMG_4021.HEIC "駅") 😀 ![画面](<Screenshot 2026 at 21.03.png>)',
  '  ![c][p] ![p] ![外](https://example.com/y.png) ![空]() ![また](写真/IMG_4021.HEIC)',
  '',
  "> [p]: 写真/a\\(1\\).png 'title'",
  '',
  '[p]: dup.png',
  '',
  '| a | ![表](表.png) |',
  '|---|---|',
  '',
  '<!-- メモ -->',
  '',
  '[l](/Users/me/x) <b>x</b> `~/a` http://localhost:3000',
  '',
  '```sh',
  'cd /Users/me',
  '```',
  '',
  '    indented ![not](an-image.png)',
].join('\r\n');
const paths = {
  '写真/IMG_4021.HEIC': './2026-11-19-p/01.jpg',
  'Screenshot 2026 at 21.03.png': './2026-11-19-p/02.png',
  '写真/a(1).png': './2026-11-19-p/03.png',
  '表.png': './x y/(4).png',
};
const posting = [
  [
    'images in the order they appear, references where used, code left out',
    () =>
      same(
        inspect(post).images.map((i) => [i.url, i.line, i.column]),
        [
          ['写真/IMG_4021.HEIC', 3, 5],
          ['Screenshot 2026 at 21.03.png', 3, 36],
          ['写真/a(1).png', 4, 3],
          ['写真/a(1).png', 4, 11],
          ['https://example.com/y.png', 4, 16],
          ['', 4, 48],
          ['写真/IMG_4021.HEIC', 4, 55],
          ['表.png', 10, 7],
        ],
      ),
  ],
  [
    'raw HTML and comments, with positions',
    () => same(inspect(post).html, [{ value: '<!-- メモ -->', line: 13, column: 1 }, { value: '<b>', line: 15, column: 18 }, { value: '</b>', line: 15, column: 22 }]),
  ],
  [
    'links, autolinks and definitions',
    () =>
      same(
        inspect(post).links.map((l) => [l.url, l.kind, l.line]),
        [['写真/a(1).png', 'definition', 6], ['dup.png', 'definition', 8], ['/Users/me/x', 'link', 15], ['http://localhost:3000', 'link', 15]],
      ),
  ],
  [
    'autolinks found in plain text have a position, their own or their paragraph\'s',
    () =>
      same(
        inspect('# 題\n\n段落の\n途中 www.work.local です\n\n段落の\n途中 www\\.work.local です').links.map((l) => [l.url, l.line, l.column]),
        [['http://www.work.local', 4, 4], ['http://www.work.local', 6, 1]],
      ),
  ],
  [
    'inline code and code blocks',
    () => same(inspect(post).code.map((c) => [c.value, c.line, c.endLine]), [['~/a', 15, 15], ['cd /Users/me', 17, 19], ['indented ![not](an-image.png)', 21, 21]]),
  ],
  [
    'rewriting replaces only the destinations',
    () =>
      rewrite(post, paths) ===
      post
        .replace('(写真/IMG_4021.HEIC "駅")', '(./2026-11-19-p/01.jpg "駅")')
        .replace('(<Screenshot 2026 at 21.03.png>)', '(./2026-11-19-p/02.png)')
        .replace('(写真/IMG_4021.HEIC)', '(./2026-11-19-p/01.jpg)')
        .replace("[p]: 写真/a\\(1\\).png 'title'", "[p]: ./2026-11-19-p/03.png 'title'")
        .replace('(表.png)', '(<./x y/(4).png>)'),
  ],
  ['rewriting leaves sources not asked for', () => same(inspect(rewrite(post, { '表.png': './t.png' })).images.map((i) => i.url).slice(0, 2), ['写真/IMG_4021.HEIC', 'Screenshot 2026 at 21.03.png'])],
  ['rewriting keeps a byte order mark', () => rewrite('\uFEFF# 題\n\n![a](a.png)', { 'a.png': './i/01.png' }) === '\uFEFF# 題\n\n![a](./i/01.png)'],
  ['a link to the same file is left alone', () => rewrite('[![a](a.png)](a.png)', { 'a.png': './i/01.png' }) === '[![a](./i/01.png)](a.png)'],
  ['a path with a line break is refused', () => throws(() => rewrite('![a](a.png)', { 'a.png': 'x\ny' }))],
  [
    'a definition shared by an image and a link changes for both',
    () => rewrite('[![a][p]][p]\n\n[p]: a.png', { 'a.png': './i/01.png' }) === '[![a][p]][p]\n\n[p]: ./i/01.png',
  ],
  [
    'an ampersand in a new path is kept literally',
    () =>
      same(inspect(rewrite('![a](a.png) ![b](b.png)', { 'a.png': './a&amp;b.png', 'b.png': './c d&amp;.png' })).images.map((i) => i.url), [
        './a&amp;b.png',
        './c d&amp;.png',
      ]),
  ],
  [
    'a rewrite that would change the structure is refused',
    () => throws(() => rewrite('| ![a](a|b.png) |\n| --- |\n| keep | [lost](/Users/me/file) |', { 'a|b.png': './i/01.jpg' })),
  ],
  [
    'site ids are the file names as Astro slugs them',
    () =>
      same(
        ['2026-11-19-paging.md', '2026-11-19-Hello World.md', '2026-11-19-v1.2 release.md', '2026-11-19-（全角）？！.md',
          '2026-11-19-pag\u00ADing.md', '2026-11-19-pag\u200Bing.md', '2026-11-19-a_b.md'].map((n) => context.BlogMarkdown.siteID(n)),
        ['2026-11-19-paging', '2026-11-19-hello-world', '2026-11-19-v12-release', '2026-11-19-全角', '2026-11-19-paging',
          '2026-11-19-paging', '2026-11-19-a_b'],
      ),
  ],
  ['an image without a written destination cannot be rewritten', () => throws(() => rewrite('![a]()', { '': './i/01.png' }))],
];
let postingFailed = 0;
for (const [name, check] of posting) {
  let ok = false;
  try {
    ok = check();
  } catch (error) {
    console.error(`  ${error}`);
  }
  if (!ok) {
    postingFailed++;
    console.error(`✗ ${name}`);
  }
}
failed += postingFailed;
console.log(`${posting.length - postingFailed}/${posting.length} posting expectations hold`);

// JavaScriptCore must render every case, and the long sample, exactly as V8 does.
const jsc = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc';
if (existsSync(jsc)) {
  const sample = readFileSync(join(root, 'scripts/blog-renderer-sample.md'), 'utf8');
  const inputs = [...cases.map(([, markdown, , base]) => [markdown, base ?? '']), [sample, 'file:///docs/']];
  // Each input in a fresh context, as Kakiaji's first render of a document may be the context's first.
  let mismatched = 0;
  inputs.forEach(([markdown, base], i) => {
    const script = join(work, `case-${i}.js`);
    writeFileSync(script, `print(BlogMarkdown.render(${JSON.stringify(markdown)}, ${JSON.stringify(base)}));`);
    const fromJsc = execFileSync(jsc, [join(work, 'blog-markdown.js'), script], { encoding: 'utf8' }).replace(/\n$/, '');
    const fresh = vm.createContext({});
    vm.runInContext(bundle, fresh);
    const fromV8 = fresh.BlogMarkdown.render(markdown, base);
    if (fromJsc !== fromV8) {
      mismatched++;
      console.error(`✗ JavaScriptCore differs from V8 on input ${i}:\n  V8:  ${JSON.stringify(fromV8)}\n  JSC: ${JSON.stringify(fromJsc)}`);
    }
  });
  console.log(`${inputs.length - mismatched}/${inputs.length} inputs render identically in JavaScriptCore and V8`);
  failed += mismatched;

  // Inspecting, rewriting and site ids for posting, too.
  const names = ['2026-11-19-Hello World.md', '2026-11-19-pag\u00ADing.md', '2026-11-19-（全角）？！.md', '2026-11-19-ガギグ.md'];
  const script = join(work, 'posting.js');
  writeFileSync(
    script,
    `print(JSON.stringify([BlogMarkdown.inspect(${JSON.stringify(post)}), BlogMarkdown.rewriteImages(${JSON.stringify(post)}, ${JSON.stringify(paths)}), ${JSON.stringify(names)}.map(BlogMarkdown.siteID)]));`,
  );
  const fromJsc = execFileSync(jsc, [join(work, 'blog-markdown.js'), script], { encoding: 'utf8' }).replace(/\n$/, '');
  const fromV8 = JSON.stringify([
    context.BlogMarkdown.inspect(post),
    context.BlogMarkdown.rewriteImages(post, paths),
    names.map((n) => context.BlogMarkdown.siteID(n)),
  ]);
  if (fromJsc !== fromV8) {
    failed++;
    console.error(`✗ JavaScriptCore inspects, rewrites or slugs differently from V8:\n  V8:  ${fromV8}\n  JSC: ${fromJsc}`);
  } else {
    console.log('inspecting, rewriting and site ids for posting agree in JavaScriptCore and V8');
  }
} else {
  console.log('JavaScriptCore not found (not macOS): skipped the V8 / JavaScriptCore comparison');
}

// The preview-only bundle: `KakiajiMarkdown.render` alone, the same HTML as `BlogMarkdown.render`, nothing of posting.
{
  const previewBundle = readFileSync(join(work, 'kakiaji-markdown.js'), 'utf8');
  const preview = vm.createContext({});
  vm.runInContext(previewBundle, preview);
  let previewFailed = 0;
  const keys = Object.keys(preview.KakiajiMarkdown ?? {});
  if (!same(keys, ['render']) || 'BlogMarkdown' in preview) {
    previewFailed++;
    console.error(`✗ the preview bundle defines KakiajiMarkdown.render alone (found ${JSON.stringify(keys)})`);
  }
  for (const word of ['BlogMarkdown', 'rewriteImages', 'rewritePostImages', 'inspectPost', 'siteID']) {
    if (previewBundle.includes(word)) {
      previewFailed++;
      console.error(`✗ the preview bundle mentions ${word}`);
    }
  }
  const sample = readFileSync(join(root, 'scripts/blog-renderer-sample.md'), 'utf8');
  const inputs = [...cases.map(([, markdown, , base]) => [markdown, base ?? '']), [sample, 'file:///docs/']];
  inputs.forEach(([markdown, base], i) => {
    if (preview.KakiajiMarkdown.render(markdown, base) !== render(markdown, base)) {
      previewFailed++;
      console.error(`✗ the preview bundle renders input ${i} differently from the posting bundle`);
    }
  });
  if (existsSync(jsc)) {
    const script = join(work, 'preview.js');
    writeFileSync(script, `print(KakiajiMarkdown.render(${JSON.stringify(sample)}, 'file:///docs/'));`);
    const fromJsc = execFileSync(jsc, [join(work, 'kakiaji-markdown.js'), script], { encoding: 'utf8' }).replace(/\n$/, '');
    if (fromJsc !== render(sample, 'file:///docs/')) {
      previewFailed++;
      console.error('✗ the preview bundle renders the sample differently in JavaScriptCore');
    }
  }
  console.log(previewFailed ? `${previewFailed} preview-bundle expectations failed` : 'the preview bundle renders as the posting bundle and holds nothing of posting');
  failed += previewFailed;
}

// The site's own pages: render.ts's default, github-dark written inline, as before Kakiaji's light code blocks.
{
  const entry = join(work, 'site-entry.mjs');
  writeFileSync(entry, `import { renderBlogMarkdown } from ${JSON.stringify(join(root, 'src/lib/blog-markdown/render.ts'))};\nglobalThis.SiteRender = renderBlogMarkdown;\n`);
  await build({ entryPoints: [entry], outfile: join(work, 'site.js'), bundle: true, format: 'iife', platform: 'neutral',
    mainFields: ['module', 'main'], logLevel: 'warning' });
  const site = vm.createContext({});
  vm.runInContext(readFileSync(join(work, 'site.js'), 'utf8'), site);
  const html = site.SiteRender('```markdown\n# Head\n```');
  const ok = html.includes('<pre class="shiki github-dark" style="background-color:#24292e;color:#e1e4e8"')
    && html.includes('<span style="color:#79B8FF;font-weight:bold"># Head</span>') && !html.includes('--shiki-');
  if (!ok) {
    failed++;
    console.error(`✗ the site's render colours code with github-dark inline\n  ${JSON.stringify(html)}`);
  } else {
    console.log("the site's own render colours code with github-dark inline");
  }
}

process.exit(failed ? 1 : 0);
