const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const {JSDOM}=require('jsdom');
const KEY='billiards-notebook-v1',owner='a'.repeat(64),record={id:'one',title:'練習',memo:'元データ',date:'2026-12-01T00:00:00Z',balls:[]};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function settle(condition){for(let i=0;i<100;i++){if(condition())return;await tick();}throw new Error('UI did not settle');}
function app(fetcher,initial=[record]){
 const dom=new JSDOM(fs.readFileSync('index.html','utf8'),{url:'https://test.invalid',runScripts:'outside-only'}),w=dom.window;
 w.confirm=()=>true;w.TextEncoder=TextEncoder;w.AbortSignal=AbortSignal;w.NotebookAuth={getToken:async()=> 'signed-test-token'};
 Object.defineProperty(w.crypto,'randomUUID',{value:()=>crypto.randomUUID()});w.fetch=fetcher;
 w.localStorage.setItem(KEY,JSON.stringify(initial));w.eval(fs.readFileSync('data.js','utf8'));w.eval(fs.readFileSync('script.js','utf8'));
 return {w,d:w.document,records:()=>JSON.parse(w.localStorage.getItem(KEY)),close:()=>w.close()};
}
const ok=body=>new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}});
function base(path){if(path==='/api/session')return ok({authenticated:true,owner});if(path==='/api/backups')return ok({backups:[]});return null;}
test('JSON import adds conflicts without destroying existing records; invalid import does not write',async()=>{
 const a=app(async()=>new Response(null,{status:401}));try{
 const input=a.d.getElementById('import-json');Object.defineProperty(input,'files',{value:[{size:300,text:async()=>JSON.stringify([{...record,memo:'取り込み'}])}],configurable:true});input.dispatchEvent(new a.w.Event('change'));await settle(()=>a.records().length===2);assert.equal(a.records()[0].memo,'元データ');
 const before=a.w.localStorage.getItem(KEY);Object.defineProperty(input,'files',{value:[{size:5,text:async()=>'{bad'}],configurable:true});input.dispatchEvent(new a.w.Event('change'));await settle(()=>a.d.getElementById('cloud-status').textContent.includes('取り込めません'));assert.equal(a.w.localStorage.getItem(KEY),before);
 }finally{a.close();}
});
test('timeout or failed communication keeps data local, and retry uses an identical operation ID',async()=>{
 const writes=[];let attempt=0;const a=app(async(path,options)=>{if(base(path))return base(path);if(options.method==='PUT'){writes.push(options.body);if(attempt++===0)throw new Error('network');return ok({version:1});}return ok({version:0,records:[]});});
 try{await settle(()=>!a.d.getElementById('sync-cloud').disabled);a.d.getElementById('sync-cloud').click();await new Promise(r=>setTimeout(r,650));await settle(()=>a.d.getElementById('cloud-status').textContent.includes('同期しました'));assert.equal(writes.length,2);assert.equal(writes[0],writes[1]);assert.deepEqual(a.records(),[record]);assert.ok(!a.w.localStorage.getItem(KEY).includes('signed-test-token'));}finally{a.close();}
});
test('conflict never overwrites and the next sync merges both devices',async()=>{
 let conflict=true;const other={...record,id:'two',memo:'タブレット'};const a=app(async(path,options)=>{if(base(path))return base(path);if(options.method==='PUT'){if(conflict)return new Response(null,{status:409});const body=JSON.parse(options.body);assert.equal(body.records.length,2);return ok({version:2});}return ok({version:conflict?0:1,records:conflict?[]:[other]});});
 try{await settle(()=>!a.d.getElementById('sync-cloud').disabled);a.d.getElementById('sync-cloud').click();await settle(()=>a.d.getElementById('cloud-status').textContent.includes('別の端末'));assert.deepEqual(a.records(),[record]);conflict=false;a.d.getElementById('sync-cloud').click();await settle(()=>a.d.getElementById('cloud-status').textContent.includes('同期しました'));assert.equal(a.records().length,2);}finally{a.close();}
});
test('signed-out state cannot synchronize and never changes stored records',async()=>{
 const a=app(async()=>new Response(null,{status:401}));try{await tick();a.w.dispatchEvent(new a.w.Event('notebook-auth'));await settle(()=>a.d.getElementById('cloud-status').textContent.includes('未ログイン'));assert.equal(a.d.getElementById('sync-cloud').disabled,true);assert.deepEqual(a.records(),[record]);}finally{a.close();}
});
test('cloud backup restore is additive and preserves newer local records',async()=>{
 const old={...record,id:'old',memo:'バックアップ'};let sent;
 const a=app(async(path,options)=>{if(path==='/api/backups')return ok({backups:[{version:1,created_at:'2026-12-01T00:00:00Z'}]});if(base(path))return base(path);if(path==='/api/backups/1')return ok({records:[old]});if(options.method==='PUT'){sent=JSON.parse(options.body);return ok({version:2});}return ok({version:1,records:[record]});});
 try{await settle(()=>!a.d.getElementById('sync-cloud').disabled);a.d.getElementById('sync-cloud').click();await settle(()=>!a.d.getElementById('restore-cloud').disabled);a.d.getElementById('restore-cloud').click();await settle(()=>a.records().length===2);await settle(()=>sent.records.length===2);assert.equal(a.records().find(r=>r.id==='one').memo,'元データ');}finally{a.close();}
});
