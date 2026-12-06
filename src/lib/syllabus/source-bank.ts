/** Parser for the supplied source-question-bank export. No network, AI or DB calls. */
export type QuestionType = 'mcq' | 'short' | 'long';
export type SourceQuestion = {
  key: string; type: QuestionType; text: string; options: string[]; correctIndex?: number;
  answer: string; explanation: string; marks: number; difficulty: 'MEDIUM';
  source: { recordId: string; originalNumber: string; originalType: string; originalSection: string;
    category: string; sourceFile: string; lineStart: number; lineEnd: number;
    mapping: string; topicId: string; topicPath: string; metadata: string[];
    originalBody: string; reviewReasons: string[]; resolvedReferences: string[] };
};
export type TopicSource = { topicId: string; path: string; printedPages: string; primaryCount: number; relatedRecords: string[] };
export type SourceNode = { key: string; title: string; number?: string; chapterId?: string; source?: TopicSource; questions: SourceQuestion[]; children: SourceNode[] };
export type SourceFile = { filename: string; chapter: number; sourceType: QuestionType; count: number };
export type SourceBank = { nodes: SourceNode[]; files: SourceFile[]; counts: Record<QuestionType, number>; topicCount: number; questionCount: number; reviewCount: number; chapterCount: number; inquisitiveCount: number; resolvedReferenceCount: number };
const record = /^\[([A-Za-z0-9_.-]+)\] Original number: (.*?) \| Source type: (.*?) \| Source section: (.*)$/;
const topic = /^\s*(.*?)\s+\[TOPIC ID: ([A-Za-z0-9_.-]+)\]\s*$/;
const section = /^\[(MCQ|SHORT|LONG|INQUISITIVE) QUESTIONS\s+[—–-]\s+(\d+)\]$/;
const bodyMarker = 'SOURCE QUESTION AND ANSWER / OPTIONS (original wording):';
const stripNumber = (s: string) => s.replace(/^\s*(?:Q(?:uestion)?\s*)?\d+\s*[.):\-]\s*/i, '').trim();
function fail(message: string): never { throw new Error('Source bank: ' + message); }
function parseQuestion(header: RegExpMatchArray, lines: string[], category: string, topicId: string, path: string): SourceQuestion {
  const [, key, originalNumber, originalType, originalSection] = header;
  const split = lines.indexOf(bodyMarker);
  if (split < 0) fail(`${key} is missing its question/answer marker`);
  const metadata = lines.slice(0, split).map(x => x.trim()).filter(Boolean);
  const body = lines.slice(split + 1).join('\n').trim();
  const f = metadata.find(x => x.startsWith('Source file: '))?.match(/^Source file: (.+?) \| source lines? (\d+)(?:[–—-](\d+))?$/);
  if (!f || !/^[^/\\\x00-\x1f]{1,240}\.txt$/i.test(f[1]!)) fail(`${key} has an invalid source filename/range`);
  const lineStart = Number(f[2]), lineEnd = Number(f[3] ?? f[2]);
  if (!Number.isSafeInteger(lineStart) || !Number.isSafeInteger(lineEnd) || lineStart < 1 || lineEnd < lineStart) fail(`${key} has an invalid source range`);
  const mapping = metadata.find(x => x.startsWith('Mapping: '))?.slice(9);
  if (!mapping) fail(`${key} has no mapping status`);
  const type: QuestionType = category === 'MCQ' ? 'mcq' : category === 'SHORT' ? 'short' : 'long';
  const reviewReasons: string[] = [];
  if (!['Strong text match', 'Reviewed mapping'].includes(mapping)) reviewReasons.push(mapping);
  if (metadata.some(x => /^Source\/(?:mapping|verification) note:|^Source verification note:/.test(x))) reviewReasons.push('Source note');
  const resolvedReferences = [...body.matchAll(/^Resolved source reference: ([A-Za-z0-9_.-]+)\b/gm)].map(x => x[1]!);
  let text = '', answer = '', options: string[] = [], correctIndex: number | undefined;
  if (type === 'mcq') {
    const k = body.match(/^Supplied correct option:\s*([A-D])\s*$/im);
    if (!k || k.index === undefined) fail(`${key} has no valid supplied MCQ key`);
    correctIndex = k[1]!.toUpperCase().charCodeAt(0) - 65;
    const original = body.slice(0, k.index).trim();
    // Pick one ordered A/B/C/D marker sequence. Parenthesized references inside
    // options (e.g. "Both (a) and (b)") are retained in the option text.
    const markers = [...original.matchAll(/\(([a-d])\)|^\s*([a-d])[.)]\s+/gim)];
    const selected: RegExpMatchArray[] = []; let next = 0;
    for (const m of markers) {
      if ((m[1] ?? m[2])!.toLowerCase().charCodeAt(0) - 97 === next) { selected.push(m); next++; if (next === 4) break; }
    }
    if (selected.length !== 4) fail(`${key} has no complete four-option sequence`);
    text = stripNumber(original.slice(0, selected[0]!.index));
    options = selected.map((m, i) => original.slice(m.index! + m[0].length, selected[i+1]?.index ?? original.length)
      .replace(/^\s*(?:Answer|Ans\.?|Correct answer|Key)\s*[:.]\s*[A-D](?:\s*\([^\n]*\))?\s*$/gim, '').trim());
    if (options.some(x => !x)) fail(`${key} has an empty option`);
    const inline = original.match(/^\s*(?:Answer|Ans\.?|Correct answer|Key)\s*[:.]\s*([A-D])\b/im);
    if (inline && inline[1]!.toUpperCase() !== k[1]!.toUpperCase()) reviewReasons.push('Conflicting source answer keys');
    if (new Set(options).size !== 4) reviewReasons.push('Repeated option wording');
  } else {
    const explicit = body.match(/^\s*(?:Ans(?:wer)?\s*[.:]|Resolved source reference:)/im);
    // Some source long answers have no Ans. marker; their first line is the
    // question and the remaining lines are the supplied answer. Mark for review.
    let boundary = explicit?.index ?? body.indexOf('\n');
    if (boundary < 0) { boundary = body.length; reviewReasons.push('No separate supplied answer'); }
    if (!explicit) reviewReasons.push('Answer boundary needs review');
    text = stripNumber(body.slice(0, boundary));
    answer = body.slice(boundary).trim().replace(/^Ans(?:wer)?\s*[.:]\s*/i, '');
    if (/\b(?:see|refer to)\s+(?:Q\.?\s*\d|question\s+\d)/i.test(answer) && !resolvedReferences.length) reviewReasons.push('Unresolved source answer reference');
    if (!answer) reviewReasons.push('Empty supplied answer');
  }
  if (!text) fail(`${key} has an empty question`);
  return { key: key!, type, text, options, correctIndex, answer, explanation: '', marks: type === 'mcq' ? 1 : type === 'short' ? 3 : 8, difficulty: 'MEDIUM',
    source: { recordId: key!, originalNumber: originalNumber!, originalType: originalType!, originalSection: originalSection!, category,
      sourceFile: f[1]!, lineStart, lineEnd, mapping, topicId, topicPath: path, metadata, originalBody: body, reviewReasons, resolvedReferences } };
}
export function parseSourceBank(raw: string): SourceBank {
  if (raw.length > 12_000_000) fail('file exceeds the 12 MB character limit');
  const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const roots: SourceNode[] = [], files = new Map<string, SourceFile>(), recordIds = new Set<string>(), topicIds = new Set<string>();
  const counts = {mcq: 0, short: 0, long: 0};
  let chapter: { number: number; title: string } | undefined, root: SourceNode | undefined;
  let inBank = false, paths = new Map<string, SourceNode>();
  let current: SourceNode | undefined, currentPath = '', currentTopicId = '', category = '';
  let expectedGroup = -1, groupCount = 0, expectedTopic = -1, topicQuestionCount = 0;
  let pending: {header: RegExpMatchArray; lines: string[]} | undefined;
  let reviewCount = 0, inquisitiveCount = 0, resolvedReferenceCount = 0;
  const finishRecord = () => {
    if (!pending) return;
    if (!current || !chapter || !category) fail('question outside a topic/category');
    const q = parseQuestion(pending.header,pending.lines,category,currentTopicId,currentPath);
    if (recordIds.has(q.key)) fail('duplicate record ID ' + q.key);
    recordIds.add(q.key); current.questions.push(q); counts[q.type]++; groupCount++; topicQuestionCount++;
    if (q.source.reviewReasons.length) reviewCount++;
    if (category === 'INQUISITIVE') inquisitiveCount++;
    if (q.source.resolvedReferences.length) resolvedReferenceCount++;
    const sourceType = q.source.originalType.toLowerCase() as QuestionType;
    if (!['mcq','short','long'].includes(sourceType)) fail('unknown original source type ' + sourceType);
    const old = files.get(q.source.sourceFile);
    if (old && (old.chapter !== chapter.number || old.sourceType !== sourceType)) fail('conflicting source filename ' + q.source.sourceFile);
    files.set(q.source.sourceFile,{filename:q.source.sourceFile,chapter:chapter.number,sourceType,count:(old?.count ?? 0)+1});
    pending = undefined;
  };
  const finishGroup = () => { finishRecord(); if (expectedGroup !== -1 && groupCount !== expectedGroup) fail(`category count mismatch at ${currentTopicId}: ${groupCount}/${expectedGroup}`); expectedGroup=-1;groupCount=0;category=''; };
  const finishTopic = () => { finishGroup(); if(expectedTopic!==-1&&topicQuestionCount!==expectedTopic) fail(`topic count mismatch at ${currentTopicId}: ${topicQuestionCount}/${expectedTopic}`); expectedTopic=-1;topicQuestionCount=0;current=undefined; };
  for(let i=0;i<lines.length;i++) {
    const line=lines[i]!;
    if (!inBank) {
      const c=line.match(/^CHAPTER\s+(\d+)\s*:\s*(.+)$/i);
      if(c) chapter={number:Number(c[1]),title:c[2]!};
      if(/^A\. CATEGORIZED QUESTION BANK\b/.test(line)){
        if(!chapter || !Number.isSafeInteger(chapter.number) || chapter.number < 1 || roots.some(x=>x.number===String(chapter!.number))) fail('missing/duplicate chapter heading');
        root={key:`chapter-${chapter.number}`,title:chapter.title,number:String(chapter.number),questions:[],children:[]}; roots.push(root); paths=new Map();inBank=true;
      }
      continue;
    }
    if(/^B\. FULL CHECKED TEXTBOOK SOURCE\b/.test(line)){finishTopic();inBank=false;continue;}
    if(/^[-=]{20,}\s*$/.test(line)){finishRecord();continue;}
    const t=line.match(topic);
    if(t){
      finishTopic(); currentTopicId=t[2]!; if(topicIds.has(currentTopicId))fail('duplicate topic ID '+currentTopicId);topicIds.add(currentTopicId);
      const pathLine=lines[++i]?.match(/^Path: (.+)$/);if(!pathLine)fail('missing topic path '+currentTopicId);
      currentPath=pathLine[1]!; const parentPath=currentPath.includes(' > ')?currentPath.slice(0,currentPath.lastIndexOf(' > ')):null;
      const parent=parentPath?paths.get(parentPath):root; if(!parent||paths.has(currentPath))fail('invalid/duplicate topic path '+currentPath);
      const title=t[1]!.trim(); const number=title.match(/^(\d+(?:\.\d+)+)(?:\s|[-:])/);
      current={key:currentTopicId,title,source:{topicId:currentTopicId,path:currentPath,printedPages:'',primaryCount:0,relatedRecords:[]},questions:[],children:[]};if(number)current.number=number[1];
      parent.children.push(current);paths.set(currentPath,current);continue;
    }
    const count=line.match(/^Primary source questions: (\d+)/);if(count&&!pending){expectedTopic=Number(count[1]);if(current?.source)current.source.primaryCount=expectedTopic;continue;}
    if(current?.source&&!pending&&line.startsWith('Textbook printed page(s): ')){current.source.printedPages=line.slice('Textbook printed page(s): '.length);continue;}
    if(current?.source&&!pending&&line.startsWith('Related source records (full text appears only in their primary topic): ')){current.source.relatedRecords=line.split(': ').slice(1).join(': ').split(',').map(x=>x.trim()).filter(Boolean);continue;}
    const group=line.match(section);if(group){finishGroup();category=group[1]!;expectedGroup=Number(group[2]);continue;}
    const h=line.match(record);if(h){finishRecord();pending={header:h,lines:[]};continue;}
    if(pending)pending.lines.push(line);
  }
  if(inBank)fail('missing textbook reference section boundary');
  const declared=raw.match(/^INVENTORY:\s*(\d+) source question occurrences from (\d+) TXT files\./m);
  if(!roots.length||!recordIds.size||!declared||Number(declared[1])!==recordIds.size||Number(declared[2])!==files.size)fail('inventory count mismatch or missing inventory');
  if(recordIds.size>20000||topicIds.size+roots.length>5000)fail('import exceeds safe limits');
  return {nodes:roots,files:[...files.values()].sort((a,b)=>a.chapter-b.chapter||a.filename.localeCompare(b.filename)),counts,topicCount:topicIds.size,questionCount:recordIds.size,chapterCount:roots.length,reviewCount,inquisitiveCount,resolvedReferenceCount};
}
