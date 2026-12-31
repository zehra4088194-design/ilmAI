/** Read-only native curriculum contract. It intentionally excludes private institutions,
 * unpublished books, imports/raw source URLs, other students' attempts, and answer keys.
 * Only the mobile dispatcher calls this after checking authentication and both feature gates. */
const GRADES = new Set(['GRADE_9','GRADE_10','GRADE_11','GRADE_12','O_LEVEL','A_LEVEL']);
const BOARDS = new Set(['FBISE','BISE_LHR','BISE_KHI','BISE_RWP','BISE_FSD','AKU','OTHER','CBSE','ICSE','STATE_BOARD_IN']);
const ROLES = new Set(['student','teacher','principal','admin','parent']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CurriculumScope = { grade: string; board: string; student: boolean };
export function curriculumScope(profile: {role?: string|null; grade_level?: string|null; board?: string|null}, params: URLSearchParams): CurriculumScope|null {
  const role = profile.role || '';
  if (!ROLES.has(role)) return null;
  const student = role === 'student';
  const grade = student ? profile.grade_level || '' : params.get('grade') || profile.grade_level || '';
  const board = student ? profile.board || '' : params.get('board') || profile.board || '';
  if (!GRADES.has(grade) || !BOARDS.has(board)) return null;
  if (student && ((params.has('grade') && params.get('grade') !== grade) || (params.has('board') && params.get('board') !== board))) return null;
  return {grade,board,student};
}
const publisher = 'Punjab Curriculum and Textbook Board, Lahore';
export function boardValues(board:string):string[]{
  return ['BISE_LHR','BISE_RWP','BISE_FSD'].includes(board) ? [board,publisher] : [board];
}
type Result = {status:number; body:Record<string,unknown>};
const response=(status:number,body:Record<string,unknown>):Result=>({status,body});
const unavailable=()=>response(404,{error:'Curriculum item not available for this class and board.'});
const failed=()=>response(503,{error:'Curriculum data unavailable. Try again.'});
const check=(v:string|null):v is string=>Boolean(v&&UUID.test(v));
const booksFields='id,title,grade_level,board,curriculum,edition,publisher,language,page_count,subjects!inner(id,name,is_active,grade_levels,boards)';
function scopedBooks(db:any,scope:CurriculumScope) {
  return db.from('curriculum_books').select(booksFields)
    .eq('status','published').eq('scope_type','global').is('organization_id',null)
    .eq('grade_level',scope.grade).in('board',boardValues(scope.board))
    .eq('subjects.is_active',true).contains('subjects.grade_levels',[scope.grade]).contains('subjects.boards',[scope.board]);
}
const nodeFields='id,book_id,parent_id,node_type,number,title,depth,sort_order,source_page_start,source_page_end';
export async function readNativeCurriculum(db:any, userId:string, scope:CurriculumScope, params:URLSearchParams):Promise<Result>{
  if(!UUID.test(userId))return response(401,{error:'Authentication required.'});
  const mode=params.get('mode')||'books';
  if(mode==='books'){
    const {data,error}=await scopedBooks(db,scope).order('title').order('id').limit(100);
    return error?failed():response(200,{books:data||[]});
  }
  if(mode==='search'){
    // Only public, published books within the authenticated class/board scope.
    const raw=params.get('q')?.trim()||'';
    if(raw.length<2||raw.length>80||/[\u0000-\u001f]/.test(raw))return response(400,{error:'Enter 2–80 search characters.'});
    const literal=raw.replace(/[\\%_]/g,m=>'\\'+m);
    const {data:books,error:bookError}=await scopedBooks(db,scope).order('id').limit(100);
    if(bookError)return failed();
    const ids=(books||[]).map((b:any)=>b.id).filter((id:string)=>UUID.test(id));
    if(ids.length===0)return response(200,{results:[]});
    const [titles,numbers,content]=await Promise.all([
      db.from('curriculum_nodes').select(nodeFields).in('book_id',ids).eq('is_published',true).ilike('title','%'+literal+'%').order('id').limit(40),
      db.from('curriculum_nodes').select(nodeFields).in('book_id',ids).eq('is_published',true).ilike('number','%'+literal+'%').order('id').limit(20),
      db.from('curriculum_content_blocks').select('node_id,curriculum_nodes!inner('+nodeFields+')').in('curriculum_nodes.book_id',ids).eq('curriculum_nodes.is_published',true).ilike('exact_text','%'+literal+'%').order('id').limit(40),
    ]);
    if(titles.error||numbers.error||content.error)return failed();
    const unique=new Map<string,any>();
    const add=(node:any)=>{if(node&&UUID.test(node.id)&&ids.includes(node.book_id)&&!unique.has(node.id))unique.set(node.id,node);};
    for(const node of [...(titles.data||[]),...(numbers.data||[])])add(node);
    for(const block of content.data||[])add(Array.isArray(block.curriculum_nodes)?block.curriculum_nodes[0]:block.curriculum_nodes);
    return response(200,{results:[...unique.values()].slice(0,50)});
  }
  if(mode!=='nodes'&&mode!=='node')return response(400,{error:'Unsupported curriculum view.'});
  const bookId=params.get('bookId');
  if(!check(bookId))return response(400,{error:'Invalid book.'});
  const {data:book,error:bookError}=await scopedBooks(db,scope).eq('id',bookId).maybeSingle();
  if(bookError)return failed();
  if(!book)return unavailable();
  if(mode==='nodes'){
    const {data,error}=await db.from('curriculum_nodes').select(nodeFields)
      .eq('book_id',bookId).eq('is_published',true).is('parent_id',null).order('sort_order').order('id').limit(100);
    return error?failed():response(200,{book,nodes:data||[]});
  }
  const nodeId=params.get('nodeId');
  if(!check(nodeId))return response(400,{error:'Invalid topic.'});
  const {data:node,error:nodeError}=await db.from('curriculum_nodes').select(nodeFields)
    .eq('id',nodeId).eq('book_id',bookId).eq('is_published',true).maybeSingle();
  if(nodeError)return failed();
  if(!node)return unavailable();
  const [children,content,examples,questions,attempts]=await Promise.all([
    db.from('curriculum_nodes').select(nodeFields).eq('parent_id',nodeId).eq('book_id',bookId).eq('is_published',true).order('sort_order').order('id').limit(100),
    db.from('curriculum_content_blocks').select('id,block_type,ordinal,exact_text,source_page,source_page_end,source_label').eq('node_id',nodeId).order('ordinal').order('id').limit(100),
    db.from('curriculum_examples').select('id,ordinal,title,exact_question,exact_solution,explanation,source_page').eq('node_id',nodeId).order('ordinal').order('id').limit(50),
    db.from('curriculum_questions').select('id,question_type,question_number,exact_text,options,marks,difficulty,source_page').eq('node_id',nodeId).order('ordinal').order('id').limit(50),
    scope.student?db.from('curriculum_test_attempts').select('id,status,score,total_marks,correct_count,completed_at').eq('node_id',nodeId).eq('student_id',userId).eq('status','completed').order('completed_at',{ascending:false}).limit(10):Promise.resolve({data:[],error:null}),
  ]);
  if([children,content,examples,questions,attempts].some(row=>row.error))return failed();
  return response(200,{book,node,children:children.data||[],content:content.data||[],examples:examples.data||[],questions:questions.data||[],attempts:attempts.data||[]});
}
/** Chapter-based, public catalog learning objectives and the authenticated student's own
 * persisted mastery. No AI generation or remote provider call. */
export async function readNativeObjectives(auth:any,userId:string,scope:CurriculumScope,params:URLSearchParams):Promise<Result>{
  if(!UUID.test(userId))return response(401,{error:'Authentication required.'});
  const chapterId=params.get('chapterId');
  if(!check(chapterId))return response(400,{error:'Invalid chapter.'});
  const {data:chapter,error}=await auth.from('chapters').select('id,name,subject_id,subjects!inner(id,name)')
    .eq('id',chapterId).eq('is_active',true).contains('grade_levels',[scope.grade]).contains('boards',[scope.board])
    .eq('subjects.is_active',true).contains('subjects.grade_levels',[scope.grade]).contains('subjects.boards',[scope.board]).maybeSingle();
  if(error)return failed();
  if(!chapter)return unavailable();
  const [concepts,mastery]=await Promise.all([
    auth.from('curriculum_concepts').select('id,slo_code,title,description,difficulty').eq('chapter_id',chapterId).eq('subject_id',chapter.subject_id)
      .eq('grade_level',scope.grade).in('board',boardValues(scope.board)).order('order_index').order('id').limit(100),
    scope.student?auth.from('chapter_mastery').select('mastery,attempts,correct_count,incorrect_count,last_attempt_at,status').eq('chapter_id',chapterId).eq('student_id',userId).maybeSingle():Promise.resolve({data:null,error:null}),
  ]);
  if(concepts.error||mastery.error)return failed();
  return response(200,{chapter,concepts:concepts.data||[],mastery:mastery.data||null});
}
