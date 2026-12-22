/* JSON-LD builders (schema.org). Pass the result to <Base jsonLd={...}>, which writes one
   <script type="application/ld+json"> per item. Facts must come from the page itself or
   site.config.ts: structured data that says something the page does not is a search-quality
   violation, and agents will repeat it.

     Organization + WebSite   the home page (Base adds them there by default)
     Event                    a page about one event
     Article                  a post, report or essay
     Person                   a team member or author (components/Person.astro), tied to the
                              Organization; optional, not used by default */
import { site } from '../site.config';

type Json = Record<string, unknown>;
const origin = () => (import.meta.env.SITE || site.url).replace(/\/+$/, '');
const abs = (p: string) => (/^https?:\/\//.test(p) ? p : new URL(p, origin() + '/').href);
const ORG_ID = () => `${origin()}/#organization`;
const SITE_ID = () => `${origin()}/#website`;

export function organization(extra: Json = {}): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ID(),
    name: site.organization.name,
    url: `${origin()}/`,
    logo: abs(site.logo),
    description: site.description,
    ...(site.organization.sameAs.length ? { sameAs: site.organization.sameAs } : {}),
    ...extra,
  };
}

export function website(extra: Json = {}): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': SITE_ID(),
    name: site.name,
    url: `${origin()}/`,
    inLanguage: site.lang,
    publisher: { '@id': ORG_ID() },
    ...extra,
  };
}

export interface EventInput {
  name: string;
  description: string;
  /** ISO 8601 with offset, e.g. 2026-10-15T14:00:00-07:00 */
  startDate: string;
  endDate?: string;
  /** Page path, e.g. /camp/ */
  url: string;
  image?: string[];
  place?: { name: string; streetAddress?: string; locality?: string; region?: string; postalCode?: string; country?: string };
  online?: string;
  organizer?: { name: string; url?: string };
  offerUrl?: string;
  status?: 'EventScheduled' | 'EventPostponed' | 'EventCancelled' | 'EventMovedOnline' | 'EventRescheduled';
}

export function event(e: EventInput, extra: Json = {}): Json {
  const location: Json[] = [];
  if (e.place) location.push({
    '@type': 'Place',
    name: e.place.name,
    address: {
      '@type': 'PostalAddress',
      ...(e.place.streetAddress && { streetAddress: e.place.streetAddress }),
      ...(e.place.locality && { addressLocality: e.place.locality }),
      ...(e.place.region && { addressRegion: e.place.region }),
      ...(e.place.postalCode && { postalCode: e.place.postalCode }),
      ...(e.place.country && { addressCountry: e.place.country }),
    },
  });
  if (e.online) location.push({ '@type': 'VirtualLocation', url: e.online });
  const mode = e.place && e.online ? 'Mixed' : e.online ? 'Online' : 'Offline';
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.name,
    description: e.description,
    startDate: e.startDate,
    ...(e.endDate && { endDate: e.endDate }),
    eventStatus: `https://schema.org/${e.status ?? 'EventScheduled'}`,
    eventAttendanceMode: `https://schema.org/${mode}EventAttendanceMode`,
    url: abs(e.url),
    ...(e.image && { image: e.image.map(abs) }),
    ...(location.length && { location: location.length === 1 ? location[0] : location }),
    organizer: e.organizer ? { '@type': 'Organization', ...e.organizer } : { '@id': ORG_ID() },
    ...(e.offerUrl && { offers: { '@type': 'Offer', url: e.offerUrl } }),
    ...extra,
  };
}

export interface ArticleInput {
  headline: string;
  description: string;
  url: string;
  datePublished: string;
  dateModified?: string;
  author: { name: string; url?: string } | { name: string; url?: string }[];
  image?: string[];
  type?: 'Article' | 'BlogPosting' | 'NewsArticle' | 'Report';
}

export function article(a: ArticleInput, extra: Json = {}): Json {
  return {
    '@context': 'https://schema.org',
    '@type': a.type ?? 'Article',
    headline: a.headline,
    description: a.description,
    url: abs(a.url),
    mainEntityOfPage: abs(a.url),
    datePublished: a.datePublished,
    dateModified: a.dateModified ?? a.datePublished,
    author: [].concat(a.author as never).map((p: { name: string; url?: string }) => ({ '@type': 'Person', ...p })),
    publisher: { '@id': ORG_ID() },
    inLanguage: site.lang,
    ...(a.image && { image: a.image.map(abs) }),
    ...extra,
  };
}

export interface PersonInput {
  name: string;
  /** Role in the organisation, e.g. 'Founder'. */
  jobTitle?: string;
  description?: string;
  /** Page of this person on the site (e.g. /team/#ada) or their own site. */
  url?: string;
  image?: string;
  /** Other profiles of the same person (LinkedIn, GitHub, ORCID): schema.org sameAs. */
  sameAs?: string[];
  email?: string;
  /** Stable fragment for the person's @id, e.g. 'ada' gives /#person-ada. Default: from the name. */
  id?: string;
  /** false when the person is not part of the site's Organization (a guest author). Default true. */
  member?: boolean;
}

/** One person, linked to the site's Organization (worksFor). Only people the page names,
    with facts the page states. */
export function person(p: PersonInput, extra: Json = {}): Json {
  const slug = p.id ?? p.name.toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${origin()}/#person-${slug}`,
    name: p.name,
    ...(p.jobTitle && { jobTitle: p.jobTitle }),
    ...(p.description && { description: p.description }),
    ...(p.url && { url: abs(p.url) }),
    ...(p.image && { image: abs(p.image) }),
    ...(p.email && { email: p.email }),
    ...(p.sameAs?.length && { sameAs: p.sameAs }),
    ...(p.member !== false && { worksFor: { '@id': ORG_ID() } }),
    ...extra,
  };
}
