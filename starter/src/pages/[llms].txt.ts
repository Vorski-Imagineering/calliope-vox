/* /llms-full.txt: the full text of the content collections in one Markdown file (the
   "llms-full" companion to llms.txt). OFF by default (site.llmsFull = false): no file is
   built unless you switch it on. It is a courtesy for agents that ask for it, not a
   requirement and not something a search engine uses. The posts' own pages stay the
   canonical copy; this file adds no content that is not on a page. */
import type { APIRoute, GetStaticPaths } from 'astro';
import { site } from '../site.config';
import { posts } from '../lib/collections';

export const getStaticPaths = (() => (site.llmsFull ? [{ params: { llms: 'llms-full' } }] : [])) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ site: origin }) => {
  const base = origin ?? new URL(site.url);
  const list = await posts();
  const body = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    ...list.flatMap((p) => [`## ${p.title}`, '', `Source: ${new URL(p.url, base).href}`, `Published: ${p.date.toISOString().slice(0, 10)}`, '', p.body.trim(), '']),
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
