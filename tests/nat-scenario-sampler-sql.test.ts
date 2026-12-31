import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
const sql=readFileSync(resolve(process.cwd(),'database/review/nat-scenario-sampler.sql'),'utf8');
const key=(stem:string)=>stem
  .replace(/^([\s\S]*)\.\s+[\s\S]*$/,'$1.')
  .replace(/\.\s+(The connection [^.]+ is closed [^.]+|Suppose [^.]+|If [^.]+)\.$/i,'.')
  .normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ').replace(/[?؟]+$/,'');
describe('review-only NAT scenario diversity patch',()=>{
 it('groups related question variants without merging distinct premises',()=>{
   const a='Three instruments P, Q and R occupy three slots. P precedes Q.';
   expect(key(a+' Which order is possible?')).toBe(key(a+' Which slot can R occupy?'));
   expect(key(a+' Suppose R occupies slot one. Where is P?')).toBe(key(a+' Which order is possible?'));
   const b='A graph has nodes W, X and Y. The edge W → X costs 2.';
   expect(key(b+' What is the minimum cost?')).toBe(key(b+' The connection W → X is closed in its listed direction. What is now the minimum cost?'));
   expect(key(a+' Which order is possible?')).not.toBe(key(b+' What is the minimum cost?'));
 });
 it('uses a literal PostgreSQL backreference and service-only immutable invoker helper',()=>{
   expect(sql).toContain("regexp_replace(p_stem, '^(.*)\\.[[:space:]]+.*$', '\\1.')");
   expect(sql).toContain("language sql immutable strict security invoker set search_path=''");
   expect(sql).toContain('revoke all on function public.nat_scenario_context(text) from public,anon,authenticated;');
   expect(sql).toContain('grant execute on function public.nat_scenario_context(text) to service_role;');
 });
 it('selects one scenario before grade/topic balance in both mock and practice while preserving complete English passages',()=>{
   expect(sql.match(/where scenario_rank=1/g)).toHaveLength(2);
   expect(sql.match(/then 's:'\|\|public\.nat_scenario_context\(b\.stem\)/g)).toHaveLength(2);
   expect(sql.match(/else 'i:'\|\|b\.id::text end/g)).toHaveLength(2);
   expect(sql).toContain('union all select * from public.nat_passage_bank_rows where passage_id=pid');
   expect(sql).toContain('where passage_id=pid;');
 });
 it('rejects bank-valid duplicate contexts before new attempt insertion but preserves existing attempt semantics',()=>{
   const duplicate=sql.indexOf("raise exception 'nat_duplicate_scenario'");
   expect(duplicate).toBeGreaterThan(sql.indexOf("raise exception 'nat_invalid_bank_snapshot'"));
   expect(duplicate).toBeGreaterThan(sql.indexOf("raise exception 'nat_duplicate_question'"));
   expect(duplicate).toBeLessThan(sql.indexOf('insert into public.nat_attempts'));
   expect(sql).toContain("where owner_id=p_owner and status='in_progress';");
   expect(sql).toContain('if found then return v_row; end if;');
 });
});
