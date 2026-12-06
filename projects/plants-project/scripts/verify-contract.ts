/**
 * Contract verifier. Loads ONLY pure-data files (each level's data.ts and missions/data.ts).
 *   npm run verify                      -> structural checks (placeholders allowed)
 *   npm run verify -- --strict L04 L05  -> also enforce content quality for those levels
 *   npm run verify -- --strict missions -> strict check of missions
 */
import { LEVEL_IDS, LEVEL_SLUGS, REQUIRED_NODES, REQUIRED_ZOOMS, NODE_ID_RE, type LevelId } from '../src/features/life-zoom/core/ids';
import type { Bi, LevelMeta, NodeDef, QuizItem, MissionDef } from '../src/features/life-zoom/core/types';
import { missions } from '../src/features/life-zoom/missions/data';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const targets = args.filter((a) => !a.startsWith('--'));
const errors: string[] = [];
const warn: string[] = [];
const err = (m: string) => errors.push(m);
const URDU = /[\u0600-\u06FF]/;
const isStrict = (k: string) => strict && (targets.length === 0 || targets.includes(k));
const biOk = (b: Bi | undefined) => !!b && typeof b.en === 'string' && typeof b.ur === 'string' && b.en.trim() !== '' && b.ur.trim() !== '';

async function main() {
  const allNodes = new Map<string, NodeDef>();
  for (const id of LEVEL_IDS) {
    const dir = `../src/features/life-zoom/levels/${id}-${LEVEL_SLUGS[id as LevelId]}/data`;
    const mod = (await import(dir)) as { meta: LevelMeta; nodes: NodeDef[]; quiz: QuizItem[] };
    const S = isStrict(id);
    if (mod.meta.id !== id) err(`${id}: meta.id mismatch`);
    for (const req of REQUIRED_NODES[id as LevelId]) if (!mod.nodes.find((n) => n.id === req)) err(`${id}: missing required node ${req}`);
    for (const n of mod.nodes) {
      allNodes.set(n.id, n);
      if (!NODE_ID_RE.test(n.id) || !n.id.startsWith(id + '.')) err(`${n.id}: bad node id format/prefix`);
      if (!biOk(n.label)) err(`${n.id}: label needs en+ur`);
      if (!n.position.every(Number.isFinite)) err(`${n.id}: position not finite`);
      if (n.zoomTo && !LEVEL_IDS.includes(n.zoomTo)) err(`${n.id}: zoomTo invalid`);
      if (S) {
        const c = n.card;
        for (const [k, b] of [['summary', c.summary], ['role', c.role]] as const) if (!biOk(b)) err(`${n.id}: card.${k} needs en+ur`);
        if (!c.facts || c.facts.length < 3 || !c.facts.every(biOk)) err(`${n.id}: need ≥3 bilingual facts`);
        if (!URDU.test(n.label.ur) || !URDU.test(c.summary.ur)) err(`${n.id}: Urdu text must be Urdu script`);
        if (JSON.stringify(n).includes('TODO(placeholder)')) err(`${n.id}: placeholder text remains`);
      }
    }
    for (const [src, tgt] of Object.entries(REQUIRED_ZOOMS)) if (src.startsWith(id + '.') && mod.nodes.find((n) => n.id === src)?.zoomTo !== tgt) err(`${src}: must zoomTo ${tgt}`);
    for (const t of mod.meta.labelTargets) if (!mod.nodes.find((n) => n.id === t)) err(`${id}: labelTarget ${t} not a node`);
    if (S) {
      if (mod.meta.labelTargets.length < 6) err(`${id}: need ≥6 labelTargets`);
      const adv = mod.nodes.filter((n) => n.card.advanced).length;
      if (adv / mod.nodes.length < 0.7) err(`${id}: ≥70% of nodes need card.advanced (has ${adv}/${mod.nodes.length})`);
      if (mod.quiz.length < 8) err(`${id}: need ≥8 quiz items (has ${mod.quiz.length})`);
      const ids = new Set<string>();
      for (const q of mod.quiz) {
        if (ids.has(q.id)) err(`${q.id}: duplicate quiz id`);
        ids.add(q.id);
        if (q.levelId !== id) err(`${q.id}: levelId mismatch`);
        if (!biOk(q.question) || !biOk(q.explanation) || q.options.length !== 4 || !q.options.every(biOk)) err(`${q.id}: needs bilingual question/4 options/explanation`);
        if (![0, 1, 2, 3].includes(q.correct)) err(`${q.id}: correct must be 0-3`);
        if (q.nodeId && !mod.nodes.find((n) => n.id === q.nodeId)) err(`${q.id}: nodeId not in level`);
      }
      if (!mod.quiz.some((q) => q.depth === 'advanced') || !mod.quiz.some((q) => q.depth === 'basic')) err(`${id}: quiz needs both basic and advanced items`);
    }
  }
  // zoom graph: every level reachable from L01
  const seen = new Set<string>(['L01']);
  for (let k = 0; k < LEVEL_IDS.length; k++) for (const n of allNodes.values()) if (n.zoomTo && seen.has(n.id.slice(0, 3))) seen.add(n.zoomTo);
  for (const id of LEVEL_IDS) if (!seen.has(id)) err(`${id}: not reachable from L01 via zoomTo`);

  // missions
  const MS = isStrict('missions');
  if (MS && missions.length < 6) err(`missions: need ≥6 (has ${missions.length})`);
  for (const m of missions as MissionDef[]) {
    if (!biOk(m.title) || !biOk(m.summary)) err(`mission ${m.id}: title/summary need en+ur`);
    if (MS && m.steps.length < 6) err(`mission ${m.id}: need ≥6 steps`);
    for (const s of m.steps) {
      if (!allNodes.has(s.to)) err(`mission ${m.id}/${s.id}: unknown node ${s.to}`);
      if (s.from && !allNodes.has(s.from)) err(`mission ${m.id}/${s.id}: unknown node ${s.from}`);
      if (s.to && s.to.slice(0, 3) !== s.levelId) err(`mission ${m.id}/${s.id}: node not in levelId`);
      if (!biOk(s.narration)) err(`mission ${m.id}/${s.id}: narration needs en+ur`);
    }
  }
  void warn;
  if (errors.length) {
    console.error(`✖ verify failed (${errors.length})`);
    errors.slice(0, 80).forEach((e) => console.error('  - ' + e));
    process.exit(1);
  }
  console.log(`✔ contract OK — ${allNodes.size} nodes, ${missions.length} missions${strict ? ' (strict)' : ''}`);
}
main();
