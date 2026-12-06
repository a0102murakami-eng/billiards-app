import './require-node24.mjs';
import assert from 'node:assert/strict';
import {checkUrl} from './check-url.mjs';
const base='https://billiards-notebook-production.a0102murakami.workers.dev';
const restricted=process.argv.includes('--expect-restricted');
await checkUrl(base);
const health=await fetch(base+'/health',{signal:AbortSignal.timeout(10000),redirect:'error'});assert.equal(health.status,200);const state=await health.json();assert.equal(state.app,'billiards-notebook-production');assert.equal(state.access,restricted?'restricted':'locked');
for(const path of ['/api/session','/api/data','/api/backups']){
 const r=await fetch(base+path,{signal:AbortSignal.timeout(10000),redirect:'error'});assert.equal(r.status,restricted?401:503);await r.body?.cancel();
}
const forged=await fetch(base+'/api/data',{method:'PUT',headers:{Authorization:'Bearer invalid-test-token',Origin:base,'Content-Type':'application/json','X-Notebook-Request':'1'},body:'{}',signal:AbortSignal.timeout(10000)});assert.equal(forged.status,restricted?401:503);await forged.body?.cancel();
for(const path of ['/.dev.vars','/wrangler.jsonc','/migrations-production/0001_production.sql']){const r=await fetch(base+path,{signal:AbortSignal.timeout(10000)});assert.equal(r.status,404);await r.body?.cancel();}
const home=await fetch(base,{signal:AbortSignal.timeout(10000)});assert.equal(home.headers.get('Cache-Control'),'no-store');assert.equal(home.headers.get('X-Content-Type-Options'),'nosniff');assert.ok(home.headers.get('Content-Security-Policy').includes("frame-ancestors 'none'"));
if(restricted){const c=await fetch(base+'/api/auth/config',{signal:AbortSignal.timeout(10000)});assert.equal(c.status,200);assert.equal((await c.json()).projectId,'billiards-notebook-prod-a0102');}
if(!restricted){assert.ok((await home.text()).includes('ご利用開始の設定中'));const c=await fetch(base+'/api/auth/config',{signal:AbortSignal.timeout(10000)});assert.equal(c.status,503);await c.body?.cancel();}
console.log('Production health, access lock, forged write rejection and configuration protection passed.');
