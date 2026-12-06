import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {dirname} from 'node:path';
import './require-node24.mjs';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {validateEnvironments} from './environments.mjs';
export function createD1Admin(environment){
 if(!['staging','production'].includes(environment))throw Error('Explicit environment required');
 const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'));validateEnvironments(config);
 const account=process.env.CLOUDFLARE_ACCOUNT_ID||JSON.parse(readFileSync('.wrangler/production-resource.json','utf8')).account_id;
 if(!/^[a-f0-9]{32}$/.test(account))throw Error('Invalid account');
 const oauthFile=join(process.env.APPDATA,'xdg.config/.wrangler/config/default.toml');
 const readOAuth=()=>readFileSync(oauthFile,'utf8').match(/^oauth_token\s*=\s*"([^"]+)"/m)?.[1];
 let token=process.env.CLOUDFLARE_API_TOKEN,refreshed=false;
 if(!token)token=readOAuth();
 if(!token)throw Error('Cloudflare login required');
 const database=config.env[environment].d1_databases[0];
 return {name:database.database_name,appUrl:config.env[environment].vars.APP_URL,async query(sql,params=[]){
  const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database.database_id}/query`,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({sql,params}),signal:AbortSignal.timeout(30000)});
  const b=await r.json();
  // Retry only a rejected OAuth request; never replay an ambiguous timed-out write.
  if(r.status===401&&!process.env.CLOUDFLARE_API_TOKEN&&!refreshed){
   refreshed=true;const require=createRequire(import.meta.url),cli=join(dirname(require.resolve('wrangler/package.json')),'bin','wrangler.js');
   const refreshedLogin=spawnSync(process.execPath,[cli,'whoami'],{encoding:'utf8',windowsHide:true,timeout:30000});
   if(refreshedLogin.status!==0)throw Error('Cloudflare login needs owner attention; output suppressed');
   token=readOAuth();return this.query(sql,params);
  }
  if(!r.ok||!b.success)throw Error('D1 request failed ('+r.status+'); credentials and response were suppressed');return b.result[0];
 }};
}
