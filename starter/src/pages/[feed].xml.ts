/* /feed.xml: an RSS 2.0 feed of the blog or journal collection, made with the official
   @astrojs/rss package. Written only when the site has such a collection (see
   site.config.ts `feed`); otherwise getStaticPaths returns nothing and no file is built.
   The head links to it (rel="alternate") through Base.astro. */
import rss from '@astrojs/rss';
import type { APIRoute, GetStaticPaths } from 'astro';
import { site } from '../site.config';
import { feedCollection, posts } from '../lib/collections';

export const getStaticPaths = (() => (feedCollection() ? [{ params: { feed: 'feed' } }] : [])) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ site: origin }) => {
  const list = await posts();
  return rss({
    title: site.name,
    description: site.description,
    site: origin ?? site.url,
    // The feed's own address and language, so readers and validators find them.
    customData: `<language>${site.lang}</language>`,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    items: list.map((p) => ({ title: p.title, description: p.description, pubDate: p.date, link: p.url })),
  });
};
