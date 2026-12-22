/* The page registry. One entry per page: the nav, the footer, <title>, the description,
   the canonical URL, the share card and llms.txt all derive from it, so adding a page is
   one entry here plus a file in src/pages/ (src/pages/<key>/index.astro; the home page is
   src/pages/index.astro). `href('about')` is checked at build time.

   Fields:
     title        the full <title> (and og:title), at least 20 characters; write it for
                  search results
     description  one or two sentences (and og:description), 70–160 characters
     nav          short label for the top nav; omit to leave the page out of the nav
     footer       label in the footer; defaults to `nav`
     group        heading the page sits under in llms.txt; omit to leave it out of llms.txt
     image        1200×630 share card under public/; defaults to site.defaultImage
     imageAlt     text alternative for the card
     lang         page language when it differs from the site's */

export interface Route {
  title: string;
  description: string;
  nav?: string;
  footer?: string;
  group?: string;
  image?: string;
  imageAlt?: string;
  lang?: string;
}

export const ROUTES = {
  home: {
    nav: 'Home',
    group: 'About',
    title: 'Calliope Starter: a site readable by people, search engines and agents',
    description: 'A static Astro site from the calliope-vox starter: complete HTML at every address, branded from one tokens file.',
  },
  about: {
    nav: 'About',
    group: 'About',
    title: 'About - Calliope Starter',
    description: 'What this starter gives a new site, and how it stays readable without JavaScript.',
  },
} satisfies Record<string, Route>;

export type RouteKey = keyof typeof ROUTES;

/** The key served at `/`. */
export const HOME: RouteKey = 'home';

/** `/<key>/` (home at `/`), plus `#section` when given. */
export const href = (key: RouteKey, section?: string): string =>
  (key === HOME ? '/' : `/${key}/`) + (section ? `#${section}` : '');

export const route = (key: RouteKey): Route => ROUTES[key];

export const ROUTE_KEYS = Object.keys(ROUTES) as RouteKey[];

export const navPages = () => ROUTE_KEYS
  .filter((k) => (ROUTES[k] as Route).nav)
  .map((key) => ({ key, label: (ROUTES[key] as Route).nav as string }));

export const footerPages = () => ROUTE_KEYS
  .filter((k) => (ROUTES[k] as Route).footer || (ROUTES[k] as Route).nav)
  .map((key) => ({ key, label: ((ROUTES[key] as Route).footer || (ROUTES[key] as Route).nav) as string }));
