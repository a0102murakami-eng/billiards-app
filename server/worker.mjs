import {checkInvitation,claimInvitation,validInvitation} from './invitations.mjs';
import {productionProject} from '../scripts/environments.mjs';
import Data from '../data.js';
import {identity,googleIdentity,publicAuthConfig} from './auth.mjs';
const encoder=new TextEncoder();
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
const fail=(code,status)=>json({error:code},status);
async function readLimited(request,limit=Data.CLOUD_MAX_BYTES){
  if(Number(request.headers.get('Content-Length'))>limit)throw new Error('too-large');
  if(!request.body)throw new Error('invalid');
  const reader=request.body.getReader();let size=0;const chunks=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw new Error('too-large');}chunks.push(value);}}finally{reader.releaseLock();}
  const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));
}
const latest=async(db,owner)=>await db.prepare('SELECT version, payload, created_at FROM snapshots WHERE owner=? ORDER BY version DESC LIMIT 1').bind(owner).first();
const readSnapshot=row=>row?Data.readSnapshot(row.payload):{records:[],deletedIds:[]};
export function createHandler(verify=identity,verifyGoogle=googleIdentity){
 return {async fetch(request,env){
  try{
   const url=new URL(request.url);
   const production=env.APP_ENV==='production';
   if(env.APP_ENV!=='staging'&&!(production&&env.PRODUCTION_RESOURCE_NAME==='billiards-notebook-production'))return fail('environment-disabled',503);
   if(production){
    if(!env.DB)return fail('database-unconfigured',503);
    const marker=await env.DB.prepare('SELECT environment FROM environment_info WHERE singleton=1').first();
    if(marker?.environment!=='production')return fail('environment-mismatch',503);
   }
   let customerReady=!production;
   if(production && env.CUSTOMER_ACCESS_ENABLED==='true' && (env.AUTH_MODE==='invitation'||(env.ALLOWED_UID && env.ALLOWED_EMAIL))){
    try{customerReady=publicAuthConfig(env).projectId===productionProject;}catch{}
   }
   if(url.pathname==='/health' && request.method==='GET'){
    if(!env.DB)return fail('database-unconfigured',503);
    await env.DB.prepare('SELECT 1 AS ok').first();
    return json({status:'ok',app:production?'billiards-notebook-production':'billiards-notebook-staging',...(production?{access:customerReady?'restricted':'locked'}:{})});
   }
   if(production && !customerReady){
    if((url.pathname==='/'||url.pathname==='/index.html')&&['GET','HEAD'].includes(request.method))return new Response(request.method==='HEAD'?null:'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ビリヤードノート</title><main><h1>ビリヤードノート</h1><p>ご利用開始の設定中です。</p><p>お客様のGoogleアカウントの登録が完了すると、このURLからご利用いただけます。</p><p>第三者からの記録の閲覧・保存は受け付けていません。</p></main></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
    return fail(url.pathname.startsWith('/api/')?'customer-not-configured':'not-found',url.pathname.startsWith('/api/')?503:404);
   }
   if(url.pathname==='/api/auth/config'  && request.method==='GET'){
    try{return json(publicAuthConfig(env));}catch{return fail('auth-unconfigured',503);}
   }
   if(!url.pathname.startsWith('/api/')){
    if(!['GET','HEAD'].includes(request.method))return fail('method-not-allowed',405);
    const allowed=['/','/index.html','/style.css','/script.js','/data.js','/auth-client.js','/invite.js'];
    if(!allowed.includes(url.pathname))return fail('not-found',404);
    const response=await env.ASSETS.fetch(request);const headers=new Headers(response.headers);
    let domain='';try{domain='https://'+publicAuthConfig(env).authDomain;}catch{}
    headers.set('Content-Security-Policy',`default-src 'self'; script-src 'self' https://apis.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' blob: https://*.googleusercontent.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com; frame-src ${domain||"'none'"}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`);
    headers.set('Cross-Origin-Opener-Policy','same-origin-allow-popups');
    headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('Cache-Control','no-store');headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    return new Response(response.body,{status:response.status,headers});
   }
   if(env.AUTH_MODE==='invitation' && ['/api/invitations/check','/api/invitations/claim'].includes(url.pathname)){
    if(request.method!=='POST')return fail('method-not-allowed',405);
    if(request.headers.get('Origin')!==url.origin||request.headers.get('X-Notebook-Request')!=='1'||!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return fail('request-rejected',403);
    let body;try{body=await readLimited(request,1024);}catch{return fail('invalid-invitation',400);}
    if(!validInvitation(body?.token))return fail('invalid-invitation',400);
    if(url.pathname.endsWith('/check')){const found=await checkInvitation(env.DB,body.token);return found?json({available:true,...found}):fail('invitation-unavailable',410);}
    let google;try{google=await verifyGoogle(request,env);}catch{return fail('unauthenticated',401);}
    try{const claimed=await claimInvitation(env.DB,body.token,google);return claimed?json(claimed):fail('invitation-unavailable',410);}catch(e){return fail(e.message==='recent-login-required'?'recent-login-required':'registration-unavailable',e.message==='recent-login-required'?401:503);}
   }
   let user;try{user=await verify(request,env);}catch(e){return fail(e.message==='auth-unconfigured'?'auth-unconfigured':'unauthenticated',e.message==='auth-unconfigured'?503:401);}
   if(!env.DB)return fail('database-unconfigured',503);
   const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB;
   if(request.method!=='GET'){
    if(request.headers.get('Origin')!==url.origin || request.headers.get('X-Notebook-Request')!=='1' || !/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return fail('request-rejected',403);
   }
   if(url.pathname==='/api/session' && request.method==='GET')return json({authenticated:true,owner:user.owner});
   if(url.pathname==='/api/data' && request.method==='GET'){
    const row=await latest(db,user.owner);return json({version:row?.version||0,...readSnapshot(row)});
   }
   if(url.pathname==='/api/backups' && request.method==='GET'){
    const {results}=await db.prepare('SELECT version, created_at FROM snapshots WHERE owner=? ORDER BY version DESC LIMIT 100').bind(user.owner).all();return json({backups:results});
   }
   const match=url.pathname.match(/^\/api\/backups\/([1-9][0-9]{0,8})$/);
   if(match && request.method==='GET'){
    const row=await db.prepare('SELECT version,payload,created_at FROM snapshots WHERE owner=? AND version=?').bind(user.owner,Number(match[1])).first();
    if(!row)return fail('not-found',404);
    const deleted=new Set(readSnapshot(await latest(db,user.owner)).deletedIds);
    return json({version:row.version,records:readSnapshot(row).records.filter(r=>!deleted.has(r.id)),created_at:row.created_at});
   }
   if(url.pathname==='/api/data' && request.method==='PUT'){
    let body;try{body=await readLimited(request);}catch(e){return fail('invalid-or-too-large',e.message==='too-large'?413:400);}
    if(!body || typeof body!=='object' || !Number.isSafeInteger(body.baseVersion)||body.baseVersion<0||!/^[-A-Za-z0-9_]{16,100}$/.test(body.requestId||''))return fail('invalid-request',400);
    let records,deletedIds;
    try{
      records=Data.cleanRecords(body.records);
      deletedIds=Data.cleanDeletedIds(body.deletedIds===undefined?[]:body.deletedIds);
    }catch{return fail('invalid-records-or-deletions',400);}
    const deleted=new Set(deletedIds);
    if(records.some(r=>deleted.has(r.id)))return fail('deleted-record-included',409);
    const payload=JSON.stringify(deletedIds.length?{records,deletedIds}:records);
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(payload))),n=>n.toString(16).padStart(2,'0')).join('');
    const prior=await db.prepare('SELECT version,digest FROM snapshots WHERE owner=? AND request_id=?').bind(user.owner,body.requestId).first();
    if(prior)return prior.digest===digest?json({version:prior.version,replayed:true}):fail('request-id-reused',409);
    const current=await latest(db,user.owner);
    if((current?.version||0)!==body.baseVersion)return fail('conflict',409);
    // The same versioned write commits removals and their permanent deletion IDs.
    const previous=readSnapshot(current);
    if(previous.deletedIds.some(id=>!deleted.has(id)))return fail('would-forget-deletions',409);
    const ids=new Map(records.map(r=>[r.id,r]));
    if(previous.records.some(r=>!deleted.has(r.id) && (!ids.has(r.id)||Data.fingerprint(ids.get(r.id))!==Data.fingerprint(r))))return fail('would-remove-data',409);
    if(current?.payload===payload || (!current && !records.length && !deletedIds.length))return json({version:current?.version||0,unchanged:true});
    // One guarded INSERT is the concurrency boundary. No read-then-unconditional-write.
    const result=await db.prepare(`INSERT INTO snapshots(owner,version,request_id,digest,payload)
      SELECT ?,?,?,?,? WHERE COALESCE((SELECT MAX(version) FROM snapshots WHERE owner=?),0)=?
      AND (SELECT COALESCE(SUM(length(CAST(payload AS BLOB))),0) FROM snapshots)+? <= 268435456`).bind(user.owner,body.baseVersion+1,body.requestId,digest,payload,user.owner,body.baseVersion,encoder.encode(payload).length).run();
    if(result.meta.changes!==1){const replay=await db.prepare('SELECT version,digest FROM snapshots WHERE owner=? AND request_id=?').bind(user.owner,body.requestId).first();if(replay?.digest===digest)return json({version:replay.version,replayed:true});const now=await latest(db,user.owner);return fail((now?.version||0)!==body.baseVersion?'conflict':'backup-capacity-reached',(now?.version||0)!==body.baseVersion?409:507);}
    return json({version:body.baseVersion+1});
   }
   return fail('not-found-or-method',404);
  }catch{return fail('temporarily-unavailable',503);}
 }};
}
export default createHandler();
