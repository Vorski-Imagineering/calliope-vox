---
title: Dates that tell the truth about a page
description: How the sitemap learns when each page last changed, from the post itself or from the last commit that touched it.
date: 2026-11-17
updated: 2026-12-01
---

A sitemap can say when each page last changed. Crawlers use it to decide what to fetch again, but
only when the dates are honest, so this site never invents one.

A post carries its own `updated` day. A page without frontmatter takes the date of the last git
commit that touched its file. A page that has neither gets no date at all.
