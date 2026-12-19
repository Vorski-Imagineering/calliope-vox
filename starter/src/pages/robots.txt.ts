/* /robots.txt from site.config.ts. 'open' (the default) welcomes every crawler, including
   search engines, AI assistants and AI training crawlers; 'closed' disallows everything
   (staging copies). To block a single crawler, add a group, e.g.
     User-agent: GPTBot
     Disallow: /
   robots.txt is a request, not access control. */
import type { APIRoute } from 'astro';
import { site } from '../site.config';

export const GET: APIRoute = ({ site: origin }) => {
  const sitemap = new URL('/sitemap-index.xml', origin ?? site.url).href;
  const body = site.robots === 'closed'
    ? ['User-agent: *', 'Disallow: /', '']
    : [
        `# ${site.name} is open by design: every crawler is welcome,`,
        '# including search engines, AI assistants and AI training crawlers.',
        'User-agent: *',
        'Allow: /',
        '',
        `Sitemap: ${sitemap}`,
        '',
      ];
  return new Response(body.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
