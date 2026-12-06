import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {memoryD1} from './sqlite.mjs';
import {generateKeyPair,exportJWK,createLocalJWKSet,SignJWT} from 'jose';
import {identity} from '../server/auth.mjs';
import {createHandler} from '../server/worker.mjs';
let db,privateKey,keys,handler;
const project='test-notebook',issuer='https://securetoken.google.com/'+project,aud=project;
const base={APP_ENV:'staging',FIREBASE_PUBLIC_CONFIG:JSON.stringify({projectId:project,apiKey:'test-key-not-a-real-key-12345',authDomain:project+'.firebaseapp.com',appId:'1:1234:web:abcdef'}),ALLOWED_EMAIL:'customer@example.test',ALLOWED_UID:'one'};
const record={id:'one',title:'練習',memo:'メモ',date:'2026-12-01T00:00:00Z',balls:[{n:0,x:.5,y:.25}]};
async function token({email='customer@example.test',sub='one',iss=issuer,audience=aud,expired=false}={}){return new SignJWT({email,email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Math.floor(Date.now()/1000)}).setProtectedHeader({alg:'RS256',kid:'test'}).setSubject(sub).setIssuer(iss).setAudience(audience).setIssuedAt().setExpirationTime(expired?1:Math.floor(Date.now()/1000)+3600).sign(privateKey);}
async function request(path,{method='GET',body,auth,origin='https://test.invalid',headers={}}={}){return new Request('https://test.invalid'+path,{method,headers:{'Authorization':'Bearer '+(auth??await token()),'Origin':origin,'Content-Type':'application/json','X-Notebook-Request':'1',...headers},...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{})});}
async function call(path,options,env={}){return handler.fetch(await request(path,options),{...base,DB:db,...env});}
function put(version,records=[record],id=crypto.randomUUID()){return {method:'PUT',body:{baseVersion:version,requestId:id,records}};}
before(async()=>{
 db=memoryD1();
 const pair=await generateKeyPair('RS256');privateKey=pair.privateKey;const jwk=await exportJWK(pair.publicKey);jwk.kid='test';keys=createLocalJWKSet({keys:[jwk]});handler=createHandler((r,e)=>identity(r,e,keys));
});after(async()=>{db?.close();});
async function reset(){await db.exec('DROP TABLE IF EXISTS snapshots');await db.exec(readFileSync('migrations/0001_snapshots.sql','utf8').replace(/^--.*$/gm,'').replace(/\n/g,' '));}
test('signed identity: reject absent, forged, wrong email, audience, issuer and expired tokens',async()=>{
 for(const t of ['', 'forged',await token({email:'other@example.test'}),await token({audience:'wrong'}),await token({iss:'https://wrong.cloudflareaccess.com'}),await token({expired:true})])assert.equal((await call('/api/session',{auth:t})).status,401);
 assert.equal((await call('/api/session')).status,200);assert.equal((await call('/api/session',{}, {ALLOWED_UID:''})).status,503);
});
test('D1 persistence, exact retry, cross-device conflict and append-only restore',async()=>{
 await reset();const initial=await(await call('/api/data')).json();assert.equal(initial.version,0);
 const id=crypto.randomUUID();assert.equal((await call('/api/data',put(0,[record],id))).status,200);
 assert.equal((await(await call('/api/data',put(0,[record],id))).json()).replayed,true);
 assert.equal((await call('/api/data',put(0,[{...record,memo:'other'}],id))).status,409);
 assert.equal((await call('/api/data',put(0,[record]))).status,409);
 assert.equal((await call('/api/data',put(1,[]))).status,409);
 assert.equal((await call('/api/data',put(1,[{...record,memo:'overwrite'}]))).status,409);
 const newer={...record,id:'two',memo:'second device'};
 assert.equal((await call('/api/data',put(1,[record,newer]))).status,200);
 const backup=await(await call('/api/backups/1')).json();assert.deepEqual(backup.records,[record]);
 const current=await(await call('/api/data')).json();assert.equal(current.version,2);assert.equal(current.records.length,2);
 assert.equal((await(await call('/api/backups')).json()).backups.length,2);
});
test('simultaneous guarded writes allow exactly one revision',async()=>{
 await reset();const responses=await Promise.all([call('/api/data',put(0,[record])),call('/api/data',put(0,[{...record,id:'two'}]))]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal((await(await call('/api/data')).json()).version,1);
});
test('deletion wins over stale writes and restore, and stays within the verified owner',async()=>{
 await reset();assert.equal((await call('/api/data',put(0))).status,200);
 const newer={...record,id:'newer'};
 const removal=(version,records=[])=>{const options=put(version,records);options.body.deletedIds=[record.id];return options;};
 const other=await token({sub:'another-user'}), otherEnv={ALLOWED_UID:'another-user'};
 assert.equal((await call('/api/data',{...removal(1),auth:other})).status,401);
 assert.equal((await call('/api/data',{...put(0),auth:other},otherEnv)).status,200);
 const remove=removal(1);
 const concurrent=await Promise.all([call('/api/data',remove),call('/api/data',put(1,[record,newer]))]);
 assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
 const afterRace=await (await call('/api/data')).json();
 const finish=removal(afterRace.version,[newer]);assert.equal((await call('/api/data',finish)).status,200);
 assert.equal((await (await call('/api/data',finish)).json()).replayed,true);
 const current=await (await call('/api/data')).json();
 assert.deepEqual(current.records,[newer]);assert.deepEqual(current.deletedIds,[record.id]);
 assert.equal((await call('/api/data',put(current.version,[record,newer]))).status,409);
 assert.equal((await call('/api/data',removal(current.version,[record,newer]))).status,409);
 assert.deepEqual((await (await call('/api/backups/1')).json()).records,[]);
 assert.deepEqual((await (await call('/api/backups/1',{auth:other},otherEnv)).json()).records,[record]);
});
test('CSRF, method, invalid input, and missing binding protections',async()=>{
 await reset();assert.equal((await call('/api/data',{...put(0),origin:'https://evil.test'})).status,403);
 assert.equal((await call('/api/data',{...put(0),headers:{'X-Notebook-Request':''}})).status,403);
 assert.equal((await call('/api/data',{...put(0),headers:{'Content-Type':'text/plain'}})).status,403);
 assert.equal((await call('/api/data',{method:'DELETE'})).status,404);
 assert.equal((await call('/api/data',put(0,[{...record,balls:[{n:1,x:5,y:5}]}]))).status,400);
 assert.equal((await call('/api/data',{method:'PUT',body:' '.repeat(1024*1024+1)})).status,413);
 assert.equal((await call('/api/session',{}, {DB:undefined})).status,503);
});
test('owner isolation and production hard stop',async()=>{
 await reset();await call('/api/data',put(0));const other=await token({sub:'another-user'});
 assert.equal((await call('/api/data',{auth:other})).status,401);
 assert.equal((await call('/api/backups/1',{auth:other})).status,401);
 assert.equal((await call('/health',{}, {APP_ENV:'production'})).status,503);
 assert.equal((await call('/health')).status,200);
});
test('API errors do not reveal tokens, database messages, or user details',async()=>{
 const bad={prepare(){throw new Error('SECRET SQL customer@example.test');}};
 const result=await call('/api/data',{}, {DB:bad});assert.equal(result.status,503);const text=await result.text();assert.ok(!text.includes('SECRET'));assert.ok(!text.includes('customer@'));assert.equal(result.headers.get('Cache-Control'),'no-store');
});

test('public configuration excludes private allow-list; blocked legacy Access token cannot log in',async()=>{
 const r=await call('/api/auth/config');assert.equal(r.status,200);const c=await r.json();assert.equal(c.projectId,project);assert.equal(c.ALLOWED_EMAIL,undefined);assert.equal(c.ALLOWED_UID,undefined);
 const request=new Request('https://test.invalid/api/session',{headers:{'Cf-Access-Jwt-Assertion':'legacy-token'}});assert.equal((await handler.fetch(request,{...base,DB:db})).status,401);
});
test('reject unverified email, non-Google provider, future authentication and revoked tokens',async()=>{
 for(const extra of [{email_verified:false},{firebase:{sign_in_provider:'password'}},{auth_time:Math.floor(Date.now()/1000)+3600}]){
 const jwt=await new SignJWT({email:'customer@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Math.floor(Date.now()/1000),...extra}).setProtectedHeader({alg:'RS256',kid:'test'}).setSubject('one').setIssuer(issuer).setAudience(aud).setIssuedAt().setExpirationTime('1h').sign(privateKey);
 assert.equal((await call('/api/session',{auth:jwt})).status,401);
 }
 assert.equal((await call('/api/session',{}, {AUTH_VALID_AFTER:String(Math.floor(Date.now()/1000)+100)})).status,401);
});
