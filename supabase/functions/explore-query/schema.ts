import { z } from 'https://esm.sh/zod@3.25.76';

/**
 * The only shape Explore accepts. `.strict()` rejects every unknown key, so there is no
 * way to pass SQL: dataset and field names are looked up in the server catalogue and
 * values are bound as parameters by the database function.
 */
const key = z.string().min(3).max(160);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const MEASURES = ['count', 'distinct_beneficiaries', 'sum', 'avg', 'median', 'pct_yes', 'pct_category'] as const;
export const FILTER_OPS = ['eq', 'neq', 'in', 'gte', 'lte', 'contains', 'is_set', 'is_empty'] as const;

export const ExploreRequest = z.object({
  organization_id: z.string().uuid(),
  dataset: z.string().regex(/^([a-z_]{1,40}|(form|survey):[0-9a-fA-F-]{36})$/),
  measure: z.object({ type: z.enum(MEASURES), field: z.string().max(120).optional(), value: z.string().max(200).optional() }).strict(),
  groups: z.array(key).max(2).default([]),
  filters: z.array(z.object({ field: key, op: z.enum(FILTER_OPS), value: z.string().max(200).optional(), values: z.array(z.string().max(200)).max(50).optional() }).strict()).max(12).default([]),
  date_from: day.nullable().optional(),
  date_to: day.nullable().optional(),
  program_id: z.string().uuid().nullable().optional(),
  project_id: z.string().uuid().nullable().optional(),
  county: z.string().max(80).nullable().optional(),
  compare: z.boolean().optional(),
  minimum_cell_size: z.number().int().min(5).max(100).optional(),
}).strict();
export type ExploreRequestBody = z.infer<typeof ExploreRequest>;
