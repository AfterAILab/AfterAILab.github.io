import type { APIRoute } from 'astro';
import { getBlogPosts } from '../../lib/blog';
import { renderPost } from '../../lib/blog-post';
import { esc } from '../../lib/rss';

const BLOG_FEED_PATH = '/blog/rss.xml';

/**
 * RSS 2.0 feed of the blog, newest first: each post's title, link, date, summary (<description>) and whole body
 * as its page shows it (<content:encoded>, with absolute URLs since readers show it away from the site).
 */
export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('`site` must be set in astro.config.mjs for absolute feed URLs');
  const abs = (p: string) => new URL(p, site).href;
  const posts = await getBlogPosts();

  const bodies = await Promise.all(posts.map((post) => renderPost(post, { withoutTitle: true })));

  const items = posts.map(
    (post, i) => `
    <item>
      <title>${esc(post.title)}</title>
      <link>${abs(post.url)}</link>
      <guid isPermaLink="true">${abs(post.url)}</guid>
      <pubDate>${new Date(post.createdAt).toUTCString()}</pubDate>
      <description>${esc(post.description)}</description>
      <content:encoded>${esc(absoluteUrls(bodies[i], abs(post.url)))}</content:encoded>
    </item>`,
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>AfterAI Blog</title>
    <link>${abs('/blog/')}</link>
    <atom:link href="${abs(BLOG_FEED_PATH)}" rel="self" type="application/rss+xml" />
    <language>ja</language>
    <description>AfterAI の記事</description>
    <copyright>© AfterAI</copyright>${
      posts[0] ? `\n    <lastBuildDate>${new Date(latestUpdate(posts)).toUTCString()}</lastBuildDate>` : ''
    }${items.join('')}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};

/** The latest updated_at among the posts (compared as moments, since offsets may differ). */
function latestUpdate(posts: { updatedAt: string }[]): string {
  return posts.reduce((a, b) => (Date.parse(b.updatedAt) > Date.parse(a.updatedAt) ? b : a)).updatedAt;
}

/**
 * Makes the links and images of a post's HTML absolute, against the post's URL ("/_astro/a.webp",
 * "./next/" → "https://afterai.dev/…"). In-page anchors ("#fn-1"), empty targets and full URLs stay.
 */
function absoluteUrls(html: string, base: string): string {
  const resolve = (url: string) => (!url || url.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : new URL(url, base).href);
  return html
    .replace(/ (href|src)="([^"]*)"/g, (_, name: string, url: string) => ` ${name}="${resolve(url)}"`)
    .replace(/ srcset="([^"]*)"/g, (_, set: string) =>
      ` srcset="${set
        .split(',')
        .map((candidate) => {
          const [url, ...descriptor] = candidate.trim().split(/\s+/);
          return [resolve(url), ...descriptor].join(' ');
        })
        .join(', ')}"`,
    );
}
