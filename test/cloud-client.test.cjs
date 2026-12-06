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


test('independent devices and replacement browser share Worker/SQLite data; JSON recovery and old backup preserve all records',async()=>{
 const {memoryD1}=await import('./sqlite.mjs');
 const {createHandler}=await import('../server/worker.mjs');
 const {identity}=await import('../server/auth.mjs');
 const {generateKeyPair,exportJWK,createLocalJWKSet,SignJWT}=await import('jose');
 const Data=require('../data.js'), db=memoryD1();
 await db.exec(fs.readFileSync('migrations/0001_snapshots.sql','utf8'));
 const {privateKey,publicKey}=await generateKeyPair('RS256'),jwk=await exportJWK(publicKey);jwk.kid='device-test';
 const keys=createLocalJWKSet({keys:[jwk]}),handler=createHandler((r,e)=>identity(r,e,keys));
 const project='device-test',env={APP_ENV:'staging',DB:db,ALLOWED_UID:'one',ALLOWED_EMAIL:'customer@example.test',FIREBASE_PUBLIC_CONFIG:JSON.stringify({projectId:project,apiKey:'test-key-not-a-real-key-12345',authDomain:project+'.firebaseapp.com',appId:'1:1234:web:abcdef'})};
 const jwt=await new SignJWT({email:env.ALLOWED_EMAIL,email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Math.floor(Date.now()/1000)}).setProtectedHeader({alg:'RS256',kid:'device-test'}).setSubject('one').setIssuer('https://securetoken.google.com/'+project).setAudience(project).setIssuedAt().setExpirationTime('1h').sign(privateKey);
 let restored=false;
 const fetcher=(path,options={})=>{if(path==='/api/backups/1')restored=true;return handler.fetch(new Request('https://test.invalid'+path,{...options,headers:{...options.headers,Authorization:'Bearer '+jwt,Origin:'https://test.invalid','Content-Type':'application/json','X-Notebook-Request':'1'}}),env);};
 const devices=[];
 async function sync(a){await settle(()=>!a.d.getElementById('sync-cloud').disabled);a.d.getElementById('cloud-status').textContent='';a.d.getElementById('sync-cloud').click();await settle(()=>!a.d.getElementById('sync-cloud').disabled && a.d.getElementById('cloud-status').textContent.includes('同期しました'));await settle(()=>a.d.getElementById('cloud-backup').options.length>0);await tick();}
 try{
  const phone=app(fetcher),tablet=app(fetcher,[]);devices.push(phone,tablet);
  assert.notEqual(phone.w.localStorage,tablet.w.localStorage);
  await sync(phone);await sync(tablet);assert.deepEqual(tablet.records(),[record]);
  tablet.d.getElementById('title').value='タブレットの新記録';
  tablet.d.getElementById('save-form').dispatchEvent(new tablet.w.Event('submit',{cancelable:true}));
  await settle(()=>tablet.records().length===2);
  await new Promise(r=>setTimeout(r,900));await settle(()=>!tablet.d.getElementById('sync-cloud').disabled);
  const remoteCheck=await (await fetcher('/api/data')).json();assert.equal(remoteCheck.records.length,2,'tablet upload must finish: '+tablet.d.getElementById('cloud-status').textContent);
  await sync(phone);assert.equal(phone.records().length,2);
  const replacement=app(fetcher,[]);devices.push(replacement);await sync(replacement);
  assert.deepEqual(replacement.records(),phone.records());
  const json=Data.encode(replacement.records()),offline=app(fetcher,[]);devices.push(offline);
  const input=offline.d.getElementById('import-json');Object.defineProperty(input,'files',{value:[{size:Buffer.byteLength(json),text:async()=>json}]});input.dispatchEvent(new offline.w.Event('change'));
  await settle(()=>offline.records().length===2);assert.deepEqual(offline.records(),replacement.records());
  replacement.d.getElementById('cloud-status').textContent='';replacement.d.getElementById('cloud-backup').value='1';replacement.d.getElementById('restore-cloud').click();
  await settle(()=>restored);await settle(()=>replacement.d.getElementById('cloud-status').textContent.includes('同期しました'));
  assert.ok(replacement.d.getElementById('cloud-status').textContent.includes('同期しました'));
  assert.equal(replacement.records().length,2);assert.equal(phone.records().length,2);
 }finally{for(const d of devices)d.close();db.close();}
});
