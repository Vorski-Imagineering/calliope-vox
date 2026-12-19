/* /llms.txt: a plain-text map of the site for language-model agents (llmstxt.org).
   Optional: delete this file to stop serving it. No major search engine or AI crawler is confirmed to read it,
   but it costs nothing and some agents do. Generated from the page registry, so it never
   drifts; pages without a `group` are left out. */
import type { APIRoute } from 'astro';
import { site } from '../site.config';
import { ROUTES, ROUTE_KEYS, href, type Route } from '../lib/routes';

export const GET: APIRoute = ({ site: origin }) => {
  const base = origin ?? new URL(site.url);
  const groups = new Map<string, string[]>();
  for (const k of ROUTE_KEYS) {
    const r = ROUTES[k] as Route;
    if (!r.group) continue;
    groups.set(r.group, [...(groups.get(r.group) ?? []), `- [${r.title}](${new URL(href(k), base).href}): ${r.description}`]);
  }
  const body = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    'Every page below is complete HTML at its own address; no JavaScript is needed to read it.',
    '',
    ...[...groups].flatMap(([name, lines]) => [`## ${name}`, '', ...lines, '']),
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
