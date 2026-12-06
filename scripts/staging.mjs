import './require-node24.mjs';
import {publicAuthConfig} from '../server/auth.mjs';
import {dirname,join} from 'node:path';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const cli=join(dirname(require.resolve('wrangler/package.json')),'bin','wrangler.js');
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
if(config.env.staging.name!=='billiards-notebook-staging'||config.env.production)throw new Error('Unexpected deployment target');
const dry=process.argv.includes('--dry-run');
const locked=process.argv.includes('--bootstrap-locked');
if(!dry){
 if(!process.argv.includes('--confirm-staging'))throw new Error('Explicit staging confirmation required');
 const {vars:v,d1_databases:db}=config.env.staging;
 if(!db[0].database_id||db[0].database_id.startsWith('00000000'))throw new Error('Staging authentication and database must be configured first');
 if(!locked){const settings=JSON.parse(readFileSync('.wrangler/staging-secrets.json','utf8'));publicAuthConfig(settings);if(!settings.ALLOWED_UID||!settings.ALLOWED_EMAIL)throw new Error('Single-user authentication settings required');}
 if(locked && (v.FIREBASE_PUBLIC_CONFIG || v.ALLOWED_UID))throw new Error('Locked bootstrap requires unconfigured authentication');
 // Authentication values are read only from ignored local files, never logged.
}
process.exitCode=spawnSync(process.execPath,[cli,'deploy','--env','staging',...(dry?['--dry-run']:[])],{stdio:'inherit'}).status??1;
