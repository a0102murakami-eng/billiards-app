import './require-node24.mjs';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {validateEnvironments,productionProject} from './environments.mjs';
import {publicAuthConfig} from '../server/auth.mjs';
const require=createRequire(import.meta.url),config=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
validateEnvironments(config);
const dry=process.argv.includes('--dry-run'),locked=process.argv.includes('--bootstrap-locked'),invitation=process.argv.includes('--invite-only');
if(!dry){
 if(!process.argv.includes('--confirm-production'))throw Error('Explicit production confirmation required');
 if(locked){if(config.env.production.vars.CUSTOMER_ACCESS_ENABLED!=='false')throw Error('Locked release must keep customer access disabled');}
 else if(invitation){
  if(config.env.production.vars.AUTH_MODE!=='invitation'||config.env.production.vars.CUSTOMER_ACCESS_ENABLED!=='true')throw Error('Invitation-only authorization required');
  const publicConfig=JSON.parse(readFileSync('.wrangler/production-firebase-config.json','utf8'));
  if(publicAuthConfig({FIREBASE_PUBLIC_CONFIG:JSON.stringify(publicConfig)}).projectId!==productionProject)throw Error('Wrong production Firebase project');
 }else{
  throw Error('Use the explicit --invite-only release; manual customer pinning is disabled');
 }
}
const cli=join(dirname(require.resolve('wrangler/package.json')),'bin','wrangler.js');
process.exitCode=spawnSync(process.execPath,[cli,'deploy','--env','production',...(dry?['--dry-run']:[])],{stdio:'inherit'}).status??1;
