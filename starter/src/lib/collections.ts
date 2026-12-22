/* Finds the site's blog or journal collection, without a warning when there is none.
   Used by the feed (feed.xml), the feed link in the head and llms-full.txt.

   A site "has a blog" when src/content/blog/ or src/content/journal/ holds Markdown or MDX
   posts, or when site.feed.collection names a collection that lives elsewhere. */
import { getCollection } from 'astro:content';
import { site } from '../site.config';

const present = import.meta.glob('/src/content/{blog,journal}/**/*.{md,mdx}', { eager: false });

export interface Post {
  /** Collection entry id (the file name without extension, or the slug). */
  id: string;
  title: string;
  description: string;
  /** Publication date. */
  date: Date;
  /** Last update, when the post says so. */
  updated?: Date;
  /** URL path, e.g. /journal/first-post/ */
  url: string;
  /** Markdown source, for llms-full.txt. */
  body: string;
}

/** The blog collection's name, or undefined when the site has none. */
export function blogCollection(): string | undefined {
  if (site.feed.collection) return site.feed.collection;
  const found = Object.keys(present).map((p) => p.split('/')[3]);
  return ['blog', 'journal'].find((n) => found.includes(n));
}

/** The collection feed.xml is built from, or undefined when there is no feed. */
export function feedCollection(): string | undefined {
  if (site.feed.enabled === false) return undefined;
  const name = blogCollection();
  if (!name && site.feed.enabled === true) {
    throw new Error('site.feed.enabled is true but there is no src/content/blog or src/content/journal with posts; set site.feed.collection, or add a post.');
  }
  return name;
}

/** Posts of the blog collection, newest first. */
export async function posts(name: string | undefined = blogCollection()): Promise<Post[]> {
  if (!name) return [];
  const base = (site.feed.base ?? `/${name}/`).replace(/\/*$/, '/');
  const entries = await getCollection(name as never);
  return (entries as any[])
    .filter((e) => !e.data.draft)
    .map((e): Post => {
      const d = e.data;
      const date = new Date(d.date ?? d.pubDate ?? d.published);
      if (Number.isNaN(+date)) throw new Error(`${name}/${e.id}: needs a date (or pubDate) in its frontmatter`);
      const upd = d.updated ?? d.lastmod ?? d.modified;
      return {
        id: e.id,
        title: d.title,
        description: d.description ?? '',
        date,
        updated: upd ? new Date(upd) : undefined,
        url: `${base}${e.id}/`,
        body: e.body ?? '',
      };
    })
    .sort((a, b) => +b.date - +a.date);
}

/** True when feed.xml is generated for this site. */
export const hasFeed = (): boolean => feedCollection() !== undefined;
