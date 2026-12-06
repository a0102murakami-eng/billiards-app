import './require-node24.mjs';
import {checkUrl} from './check-url.mjs';
const base='https://billiards-notebook-staging.a0102murakami.workers.dev';
await checkUrl(base);
await checkUrl(base+'/health',{validateResponse:async response=>{const data=await response.json();if(data.status!=='ok'||data.app!=='billiards-notebook-staging')throw new Error('Unexpected app');}});
for(const path of ['/api/session','/api/data','/api/backups']){
 const response=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(10000)});
 if(response.status!==401)throw new Error('Unauthenticated access was not rejected');
 await response.body?.cancel();
}
const configResponse=await fetch(base+'/api/auth/config',{redirect:'error',signal:AbortSignal.timeout(10000)});
if(configResponse.status!==200)throw new Error('Public auth configuration unavailable');
const config=await configResponse.json();
if(config.projectId!=='billiards-notebook-dev-a0102'||Object.keys(config).some(key=>!['apiKey','authDomain','projectId','appId'].includes(key)))throw new Error('Unexpected auth configuration');
const forged=await fetch(base+'/api/data',{headers:{Authorization:'Bearer invalid-test-token'},signal:AbortSignal.timeout(10000)});
if(forged.status!==401)throw new Error('Forged authentication was not rejected');
await forged.body?.cancel();
for(const path of ['/.dev.vars','/wrangler.jsonc','/migrations/0001_snapshots.sql']){
 const response=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(10000)});
 if(response.status!==404)throw new Error('Unexpected configuration file exposure');
 await response.body?.cancel();
}
console.log('Staging public health and unauthenticated access checks passed. Authenticated user flow is a separate check.');
