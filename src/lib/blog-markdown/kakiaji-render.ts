/**
 * The preview's render for Kakiaji, shared by both of its bundles (scripts/build-blog-renderer.mjs): the site's
 * renderer with relative images resolved against the document's folder, and code coloured for both light and dark.
 */
import { renderBlogMarkdown } from './render';

const RELATIVE = /^(?![a-z][a-z0-9+.-]*:|\/|#)/i;

/** `imageBase` is the URL relative image paths resolve against (the document's folder), or '' to leave them as written. */
export function render(markdown: string, imageBase = ''): string {
  return renderBlogMarkdown(markdown, {
    sourcePositions: true,
    // Light code blocks in a light preview or PDF, dark in a dark one (Kakiaji's stylesheet picks).
    codeThemes: 'light-dark',
    resolveImage: (src) => {
      if (!imageBase || !src || !RELATIVE.test(src)) return undefined;
      const path = src.replace(/^\.\//, '');
      // Encode each segment, so names with spaces or Japanese resolve to the file on disk.
      const encoded = path.split('/').map((part) => encodeURIComponent(safeDecode(part))).join('/');
      return { src: imageBase.replace(/\/?$/, '/') + encoded };
    },
  });
}

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}
