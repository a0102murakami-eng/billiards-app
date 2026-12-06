import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateEnvironments} from '../scripts/environments.mjs';
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
test('deployment targets have separate named databases and production requires invitation authorization',()=>{assert.doesNotThrow(()=>validateEnvironments(config));assert.equal(config.env.production.vars.AUTH_MODE,'invitation');assert.ok(['false','true'].includes(config.env.production.vars.CUSTOMER_ACCESS_ENABLED));});
test('deployment validation rejects shared database, changed target and invalid access flag',()=>{for(const change of [c=>c.env.production.d1_databases[0].database_id=c.env.staging.d1_databases[0].database_id,c=>c.env.production.name='yell-cloudflare-test',c=>c.env.staging.name='other',c=>c.env.production.vars.CUSTOMER_ACCESS_ENABLED='yes']){const c=structuredClone(config);change(c);assert.throws(()=>validateEnvironments(c));}});
