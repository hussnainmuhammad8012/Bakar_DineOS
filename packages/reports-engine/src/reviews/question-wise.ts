import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  question: string;
  responses: number;
  average_score: number | null;
  yes_count: number;
  no_count: number;
  text_responses: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'question', label_en: 'Question', type: 'string' },
  { key: 'responses', label_en: 'Responses', type: 'number', align: 'right' },
  { key: 'average_score', label_en: 'Avg Score', type: 'number', align: 'right' },
  { key: 'yes_count', label_en: 'Yes', type: 'number', align: 'right' },
  { key: 'no_count', label_en: 'No', type: 'number', align: 'right' },
  { key: 'text_responses', label_en: 'Text Answers', type: 'number', align: 'right' },
];

export const reviewsQuestionWise: Report<any, Row> = {
  key: 'reviews.question_wise',
  title: { en: 'Question-Wise Analysis', ur: 'سوال کے لحاظ سے تجزیہ' },
  category: 'reviews' as any,
  defaultEnabled: true,
  permissions: ['reports:view:reviews'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: any, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);

    const { rows } = await ctx.pool.query<Row>(
      `SELECT
         COALESCE(
           answer->>'question',
           answer->>'text',
           q.question_meta->>'text',
           'Question ' || answer_index
         ) AS question,
         COUNT(*)::int AS responses,
         ROUND(AVG(
           CASE
             WHEN answer->>'value' ~ '^[-+]?[0-9]+(\\.[0-9]+)?$' THEN (answer->>'value')::numeric
             WHEN answer->>'rating' ~ '^[-+]?[0-9]+(\\.[0-9]+)?$' THEN (answer->>'rating')::numeric
             WHEN LOWER(answer->>'value') IN ('yes','true','1') THEN 1
             WHEN LOWER(answer->>'value') IN ('no','false','0') THEN 0
             ELSE NULL
           END
         )::numeric, 2) AS average_score,
         SUM(CASE WHEN LOWER(answer->>'value') IN ('yes','true','1') THEN 1 ELSE 0 END)::int AS yes_count,
         SUM(CASE WHEN LOWER(answer->>'value') IN ('no','false','0') THEN 1 ELSE 0 END)::int AS no_count,
         SUM(CASE WHEN answer->>'type' = 'text' OR (answer->>'value' IS NOT NULL AND NOT answer->>'value' ~ '^[-+]?[0-9]+(\\.[0-9]+)?$') THEN 1 ELSE 0 END)::int AS text_responses
       FROM review_responses r
       LEFT JOIN review_forms f ON f.id = r.form_id
       LEFT JOIN LATERAL jsonb_array_elements(r.answers) WITH ORDINALITY AS a(answer, answer_index) ON TRUE
       LEFT JOIN LATERAL jsonb_array_elements(f.questions) WITH ORDINALITY AS q(question_meta, question_index)
         ON question_index = answer_index
       WHERE r.tenant_id = $1
         AND r.outlet_id = ANY($2)
         AND r.submitted_at::date BETWEEN $3 AND $4
       GROUP BY question
       ORDER BY responses DESC, question
       LIMIT 200`
    , [ctx.tenant_id, outlets, filters.from, filters.to]);

    return {
      rows,
      totals: { _aggregates: {} } as any,
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: rows.length,
    };
  },
};
