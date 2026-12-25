/** Archived supplementary roots are retained in the database for reference, but
 * are explicitly outside the current textbook. Do not use ALP enabled/review
 * status as a substitute: a valid textbook chapter may be excluded from ALP
 * or held for review and must still be available in full-textbook practice. */
export type MappedTextbookRoot={chapter_id:string|null;source_metadata?:unknown};
export function currentTextbookChapterIds(roots:readonly MappedTextbookRoot[]):Set<string>{
 return new Set(roots.flatMap(root=>{
  const metadata=root.source_metadata;
  const alp=metadata&&typeof metadata==='object'&&'alp2027' in metadata?metadata.alp2027:null;
  const status=alp&&typeof alp==='object'&&'status' in alp?alp.status:null;
  return root.chapter_id&&status!=='supplemental_source_hold'?[root.chapter_id]:[];
 }));
}
