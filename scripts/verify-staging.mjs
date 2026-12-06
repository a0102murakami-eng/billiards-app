import './require-node24.mjs';
import {checkUrl} from './check-url.mjs';
const base='https://billiards-notebook-staging.a0102murakami.workers.dev';
await checkUrl(base);
await checkUrl(base+'/health',{validateResponse:async response=>{const data=await response.json();if(data.status!=='ok'||data.app!=='billiards-notebook-staging')throw new Error('Unexpected app');}});
for(const path of ['/api/session','/api/data','/api/backups']){
 const response=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(10000)});
 if(![401,503].includes(response.status))throw new Error('Unauthenticated access was not rejected');
 await response.body?.cancel();
}
for(const path of ['/.dev.vars','/wrangler.jsonc','/migrations/0001_snapshots.sql']){
 const response=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(10000)});
 if(response.status!==404)throw new Error('Unexpected configuration file exposure');
 await response.body?.cancel();
}
console.log('Staging public health and unauthenticated access checks passed. Authenticated user flow is a separate check.');
