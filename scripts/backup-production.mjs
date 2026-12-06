import './require-node24.mjs';
import {readFileSync,mkdirSync,existsSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {validateEnvironments} from './environments.mjs';
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'));validateEnvironments(config);
if(!process.argv.includes('--confirm-production-backup'))throw Error('Explicit backup confirmation required');
mkdirSync('.wrangler/production-backups',{recursive:true});
const file=resolve('.wrangler/production-backups/'+new Date().toISOString().replace(/[:.]/g,'-')+'.sql');
if(existsSync(file))throw Error('Existing backup must never be overwritten');
const require=createRequire(import.meta.url),cli=join(dirname(require.resolve('wrangler/package.json')),'bin','wrangler.js');
// Wrangler export prints a signed download URL; capture all output and never log it.
const result=spawnSync(process.execPath,[cli,'d1','export','billiards-notebook-production','--env','production','--remote','--output',file],{encoding:'utf8',windowsHide:true,maxBuffer:1024*1024});
if(result.status!==0||!existsSync(file))throw Error('Production backup failed; raw CLI output was suppressed');
console.log('Production backup saved in ignored .wrangler/production-backups. Temporary download URLs were not displayed.');
