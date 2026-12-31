import { z } from 'zod';

const sourceHosts = new Set(['www.uhs.edu.pk','uhs.edu.pk','cas.kmu.edu.pk','admission.szabmu.edu.pk','www.taleem360.com','ecat.uet.edu.pk','admission.uet.edu.pk','www.parhaikrlo.com','plsboost.com','www.ilmkidunya.com']);
export function safePastPaperUrl(value: string): boolean {
  try {
    if(value==='https://www.youtube.com/watch?v=dA9OjXeAtkE')return true;
    const url = new URL(value);
    return url.protocol === 'https:' && sourceHosts.has(url.hostname) &&
      !url.username && !url.password && !url.port && !url.search && !url.hash &&
      !/[\\\s]/.test(value) && url.pathname !== '/';
  } catch { return false; }
}
const url = z.string().refine(safePastPaperUrl);
const positive = z.number().int().positive().max(1000);
export const pastPaperSchema = z.object({
  exam:z.enum(['mdcat','ecat','nat']),
  body:z.string().min(1).max(80),
  year:z.number().int().min(2000).max(2100),
  version:z.string().min(1).max(20),
  source_group:z.string().min(1).max(100),
  question_count:positive.nullable(),
  expected_count:positive.nullable(),
  distinct_group_count:positive.nullable(),
  pages:z.number().int().positive().nullable(),
  paper_url:url,
  key_url:url.nullable(),
  key_status:z.enum(['verified','unavailable']),
  source_type:z.enum(['official','reviewed_scan','partial_scan','official_demo','official_pattern','reconstruction','external_archive']),
  syllabus:z.enum(['current','legacy','unverified']),
  verification_note:z.string().max(1000)
}).strict().refine(r=>(r.key_status==='verified')===Boolean(r.key_url) &&
  (r.question_count===null || (r.expected_count!==null&&r.question_count<=r.expected_count)) &&
  (!['partial_scan','official_demo','official_pattern','reconstruction','external_archive'].includes(r.source_type)||r.question_count===null));
export type PastPaper = z.infer<typeof pastPaperSchema>;

export function groupPastPapers(papers: PastPaper[]) {
  const groups = new Map<string, PastPaper[]>();
  for (const row of papers) {
    const key = [row.exam,row.body,row.year,row.source_group].join(':');
    const group = groups.get(key) || [];
    group.push(row);
    groups.set(key,group);
  }
  return Array.from(groups, ([id,versions]) => ({
    id, body:versions[0].body, year:versions[0].year, syllabus:versions[0].syllabus,
    distinctCount:versions.every(r=>r.distinct_group_count!==null && r.distinct_group_count===versions[0].distinct_group_count) ? versions[0].distinct_group_count : null,
    versions:versions.sort((a,b)=>a.version.localeCompare(b.version))
  })).sort((a,b)=>b.year-a.year||a.body.localeCompare(b.body));
}
