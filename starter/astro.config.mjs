// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { site } from './src/site.config.ts';

// Static output, one folder per page (/about/ -> about/index.html), every internal URL ends
// in a slash. GitHub Pages serves about/index.html at /about/ and redirects /about to it,
// so links, canonicals and the sitemap all use the slashed form.
export default defineConfig({
  site: process.env.SITE_URL || site.url,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Moved pages: Astro writes a noindex meta-refresh page with a canonical to the target,
  // and the sitemap leaves it out. GitHub Pages has no server redirects.
  redirects: {
    // '/old-path/': '/new-path/',
  },
  integrations: [sitemap()],
});
