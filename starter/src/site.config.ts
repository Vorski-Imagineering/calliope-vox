/* The one place for facts about this site. Everything else (head, JSON-LD, robots.txt,
   llms.txt, the footer) reads from here. The look is not here: it comes from
   brand/tokens.json through scripts/tokens-css.mjs. */

export const site = {
  /** Production origin, no trailing slash. The build uses SITE_URL from the environment
      when it is set (the shared workflows set it), else this. */
  url: 'https://example.org',
  name: 'Calliope Starter',
  /** One sentence: what this site is. Used for the home description, Organization and llms.txt. */
  description: 'A static site built from the calliope-vox Astro starter: every page readable without JavaScript.',
  lang: 'en',
  /** Open Graph locale for `lang`. */
  locale: 'en_US',
  /** 1200×630 share card under public/; a route can set its own. */
  defaultImage: '/og/default.png',
  defaultImageAlt: 'Calliope Starter: a static site readable by people, search engines and agents',
  /** Shown as a link icon and used as the Organization logo (square, at least 112 px). */
  logo: '/logo.svg',
  favicon: '/favicon.svg',
  organization: {
    name: 'Calliope Starter',
    /** Other profiles of the same organisation (LinkedIn, GitHub, ...): schema.org sameAs. */
    sameAs: [] as string[],
  },
  /** robots.txt policy. 'open' allows every crawler, including AI training crawlers. */
  robots: 'open' as 'open' | 'closed',
  /** Old hash-routed links to forward on the home page, e.g. { camp: '/camp/' } sends
      /#camp to /camp/ and /#camp/dates to /camp/#dates. Empty for a new site. */
  hashForward: {} as Record<string, string>,
  /** RSS feed at /feed.xml (@astrojs/rss). 'auto' turns it on when the site has a blog or
      journal collection (src/content/blog or src/content/journal with posts) and leaves it
      off otherwise; true forces it on (the build fails if no collection is found); false
      turns it off. `collection` names a collection that lives elsewhere; `base` is the URL
      folder its posts are served under (default `/<collection>/`). */
  feed: {
    enabled: 'auto' as 'auto' | boolean,
    collection: undefined as string | undefined,
    base: undefined as string | undefined,
  },
  /** /llms-full.txt: the full text of the content collections in one Markdown file, for
      agents that want it. OFF by default: Google ignores llms.txt-style files and almost no
      crawler reads them, so this is a courtesy, never a requirement. */
  llmsFull: false as boolean,
} as const;

export type Site = typeof site;
