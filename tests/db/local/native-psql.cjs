#!/usr/bin/env node
// Local test adapter: only the psql options used by tests/db are supported.
const fs = require('node:fs');
const path = require('node:path');
if (!process.env.WALLET_PG_TOOL_DIR) throw new Error('Set WALLET_PG_TOOL_DIR (see local/README.md)');
const { Client } = require(path.join(process.env.WALLET_PG_TOOL_DIR, 'node_modules/pg'));
const args = process.argv.slice(2);
let uri, sql, filename;
for (let i=0;i<args.length;i++) {
 const a=args[i];
 if (a==='-c') sql=args[++i];
 else if(a==='-f') filename=args[++i];
 else if(a==='-d') uri=args[++i];
 else if(a==='-v') i++;
 else if(a==='-At'||a==='-t'||a==='-A'||a==='-X'||a==='-q') {}
 else if(a.startsWith('-')) throw new Error('unsupported psql option: '+a);
 else if(!uri) uri=a;
 else throw new Error('unexpected argument');
}
if(filename) sql=fs.readFileSync(filename,'utf8').replace(/^\\set ON_ERROR_STOP on\s*$/gm,'');
if(!sql) sql=fs.readFileSync(0,'utf8');
const client=new Client({connectionString:uri||process.env.DB_URL});
(async()=>{
 try {
  await client.connect();
  client.on('notice',n=>{ if(n.severity==='WARNING') process.stderr.write('WARNING: '+n.message+'\n'); });
  const raw=await client.query(sql);
  for(const result of Array.isArray(raw)?raw:[raw]) for(const row of result.rows||[]) {
   console.log(Object.values(row).map(x=>x==null?'':typeof x==='object'?JSON.stringify(x).replace(/\":/g,'\": '):String(x)).join('|'));
  }
 }catch(e){ console.error('ERROR: '+e.message+' ['+e.code+']'); if(e.where) console.error(e.where);process.exitCode=1; }
 finally{await client.end();}
})();
