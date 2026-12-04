import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import type { BlogPost } from './blog';
import { BLOG_IMAGE_WIDTHS } from './blog-images';
import { imageSources, renderBlogMarkdown, type ResolvedImage } from './blog-markdown/render';

/** The image a post without one of its own shows in link previews (made by scripts/og-images.sh). */
export const BLOG_OG_IMAGE = '/img/og/blog.png';

// Images next to the posts, keyed by path from the project root ("/src/content/blog/…").
const blogImages = import.meta.glob<ImageMetadata>('/src/content/blog/**/*.{jpg,jpeg,png,webp,gif,avif}', {
  eager: true,
  import: 'default',
});

function safeDecode(src: string): string {
  try {
    return decodeURI(src);
  } catch {
    return src;
  }
}

function entryFile(post: BlogPost): string {
  return post.entry.filePath ?? `src/content/blog/${post.id}.md`;
}

/** The images a post refers to by a relative path, as written → the file. A missing image fails the build. */
function postImages(post: BlogPost): Map<string, ImageMetadata> {
  const file = entryFile(post);
  const dir = file.replace(/^\.?\/?/, '/').replace(/\/[^/]*$/, '');
  const found = new Map<string, ImageMetadata>();
  for (const src of imageSources(post.entry.body ?? '')) {
    if (!src || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(src)) continue;
    const parts: string[] = dir.split('/');
    for (const part of safeDecode(src).split('/')) {
      if (part === '..') parts.pop();
      else if (part && part !== '.') parts.push(part);
    }
    const image = blogImages[parts.join('/')];
    if (!image) throw new Error(`Blog post ${file}: image not found: ${src}`);
    found.set(src, image);
  }
  return found;
}

/** Optimizes each image the post refers to, at several widths. */
async function resolveImages(post: BlogPost): Promise<Map<string, ResolvedImage>> {
  const resolved = new Map<string, ResolvedImage>();
  for (const [src, image] of postImages(post)) {
    // WebP at 400 / 800 / 1600px (no wider than the file itself); the browser picks by the column's width.
    const widths = [...new Set(BLOG_IMAGE_WIDTHS.map((w) => Math.min(w, image.width)))];
    const optimized = await getImage({ src: image, format: 'webp', width: Math.max(...widths), widths });
    resolved.set(src, {
      src: optimized.src,
      width: Number(optimized.attributes.width ?? image.width),
      height: Number(optimized.attributes.height ?? image.height),
      srcset: optimized.srcSet.attribute,
      // The body is 700px wide at most, with 20px gutters on narrow screens.
      sizes: '(max-width: 740px) calc(100vw - 40px), 700px',
    });
  }
  return resolved;
}

/**
 * The post's body as HTML, as its page shows it. For the feed, `withoutTitle` leaves out the `# heading` the
 * body opens with (readers print the item's title above it).
 */
export async function renderPost(post: BlogPost, { withoutTitle = false } = {}): Promise<string> {
  const images = await resolveImages(post);
  let markdown = post.entry.body ?? '';
  if (withoutTitle && post.opensWithHeading) markdown = markdown.trimStart().replace(/^#[ \t][^\n]*\n?/, '');
  return renderBlogMarkdown(markdown, { resolveImage: (src) => images.get(src) });
}

/**
 * The image link previews show for the post: its first image, as a JPEG 1200px wide at most (WebP is not shown
 * everywhere), else the blog's own (BLOG_OG_IMAGE).
 */
export async function postOgImage(post: BlogPost): Promise<string> {
  const [first] = postImages(post).values();
  if (!first) return BLOG_OG_IMAGE;
  const image = await getImage({ src: first, format: 'jpeg', width: Math.min(1200, first.width) });
  return image.src;
}
