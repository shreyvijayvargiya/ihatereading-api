import { z } from 'zod';

export const CONFIDENCE = z.enum(['A', 'B', 'C', 'D']); // A official, B derived, C modelled/proxy, D unavailable
export const SCOPE = z.enum(['city', 'urban-agglomeration', 'district', 'state', 'national']);
export const VERIFICATION = z.enum(['verified', 'unverified', 'disputed', 'sample']);

/** One extracted statistic. Several records may exist for the same (entity, indicator) when sources disagree. */
export const Observation = z.object({
  entityId: z.string(),
  indicatorId: z.string(),
  value: z.number().nullable(), // null => explicitly missing
  unit: z.string(),
  scope: SCOPE,
  referenceYear: z.number().int().nullable(),
  financialYear: z.string().nullable().default(null),
  sourceId: z.string(),
  sourceUrl: z.string(),
  publisher: z.string(),
  publicationDate: z.string().nullable().default(null),
  accessDate: z.string(),
  methodology: z.string(),
  confidence: CONFIDENCE,
  verification: VERIFICATION,
  note: z.string().optional(),
});

export const Entity = z.object({
  id: z.string(),
  type: z.enum(['country', 'state', 'district', 'city', 'place']),
  name: z.string(),
  aliases: z.array(z.string()).default([]),
  stateId: z.string().nullable().default(null),
  districtId: z.string().nullable().default(null),
  lat: z.number().nullable().default(null),
  lng: z.number().nullable().default(null),
  originalId: z.string().nullable().default(null), // id in the source dataset, preserved
  original: z.record(z.string(), z.any()).default({}), // untouched original row
  sample: z.boolean().default(false),
});

export const Indicator = z.object({
  id: z.string(), label: z.string(), category: z.string(), unit: z.string(), scope: SCOPE,
  format: z.enum(['compact', 'number', 'currency-inr', 'percent']).default('compact'),
  description: z.string(), higherIsBetter: z.boolean().nullable().default(null), levels: z.array(z.enum(['state', 'city'])).default(['state']),
});

export const Source = z.object({ id: z.string(), publisher: z.string(), title: z.string(), url: z.string(), kind: z.enum(['government', 'official-institution', 'research', 'secondary', 'sample', 'ai-authored']), notes: z.string().optional(), scraper: z.string().optional(), firstScrapedAt: z.string().optional(), lastScrapedAt: z.string().optional(), runs: z.number().optional() });

export const Frontmatter = z.object({
  id: z.string(), title: z.string(), entityType: z.string(),
  state: z.string().nullable().optional(), district: z.string().nullable().optional(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }).nullable().optional(),
  categories: z.array(z.string()), references: z.array(z.string()).default([]), lastUpdated: z.string(),
});
