// Plain-text pieces of a blog post's Markdown body: its title and summary (src/lib/blog.ts).
// Kept free of Astro so scripts/test-blog-text.mjs can run it under Node.
import { isWide } from './blog-markdown/join-wide-lines.ts';

const HEADING_LINE = /^#{1,6}(?:[ \t]+|$)/;

/** The `# heading` the body opens with, if any. */
export function openingHeading(body: string): string | undefined {
  const m = body.trimStart().match(/^#[ \t]+([^\n]+)/);
  return m?.[1].replace(/[ \t]+#+[ \t]*$/, '').trim() || undefined;
}

/**
 * Joins a paragraph's lines as the page shows them: no space between two wide (Japanese) characters,
 * one space otherwise (./blog-markdown/join-wide-lines.ts).
 */
function joinLines(lines: string[]): string {
  return lines.reduce((text, line) => {
    if (!text || !line) return text + line;
    const before = text.codePointAt(text.length - 1 - (/[\udc00-\udfff]$/.test(text) ? 1 : 0))!;
    const after = line.codePointAt(0)!;
    return text + (isWide(before) && isWide(after) ? '' : ' ') + line;
  }, '');
}

/**
 * The opening of the first paragraph, as plain text. A heading is never part of it, but the text written
 * right under one without a blank line (as Kakiaji posts are) is: only the heading line is left out.
 */
export function excerpt(body: string, max = 110): string {
  const block = body
    .split(/\n[ \t]*\n/)
    .map((b) =>
      b
        .split('\n')
        .filter((line) => !HEADING_LINE.test(line.trim()))
        .join('\n')
        .trim(),
    )
    .find((b) => b && !/^(!\[|```|~~~|<|\||-{3,}|\*{3,}|_{3,}|>)/.test(b));
  if (!block) return '';
  const stripped = block
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[\^[^\]]*\]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '');
  const text = joinLines(stripped.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()));
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
