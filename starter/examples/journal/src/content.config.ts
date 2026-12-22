import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/* The journal: one Markdown file per post under src/content/journal/.
   `date` is the publication day; `updated` (optional) the last edit. The sitemap's <lastmod>
   uses `updated`, else `date`, and the feed's pubDate uses `date`. */
const journal = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/journal' }),
  schema: z.object({
    title: z.string(),
    description: z.string().min(70).max(160),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { journal };
