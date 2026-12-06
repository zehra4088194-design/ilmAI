// Read-only dry run: never imports, exports question text, or contacts Supabase.
import { readFileSync } from 'node:fs';
import { parseSourceBank } from '../src/lib/syllabus/source-bank.ts';
if(process.argv.length!==3)throw new Error('Usage: node --experimental-strip-types scripts/inspect-source-bank.mjs path/to/bank.txt');
const {nodes,files,...summary}=parseSourceBank(readFileSync(process.argv[2],'utf8'));
console.log(JSON.stringify({...summary,sourceFileCount:files.length,sourceFiles:files},null,2));
