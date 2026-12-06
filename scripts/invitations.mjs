import './require-node24.mjs';
import {randomBytes,createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createD1Admin} from './cloudflare-admin.mjs';
import {issueInvitationSQL,revokeInvitationSQL} from '../server/invitations.mjs';
const args=process.argv.slice(2),action=args[0],get=key=>args[args.indexOf(key)+1];
const environment=args.includes('--environment')?get('--environment'):null;
if(!['status','issue','revoke','migrate'].includes(action)||!['staging','production'].includes(environment))throw Error('Use status|issue|revoke|migrate --environment staging|production');
if(environment==='production'&&action!=='status'&&!args.includes('--confirm-production'))throw Error('Explicit production operation required');
const db=createD1Admin(environment);
if(environment==='production'){const marker=await db.query('SELECT environment FROM environment_info WHERE singleton=1');if(marker.results[0]?.environment!=='production')throw Error('Wrong production database');}
if(action==='migrate'){
 const {readFileSync}=await import('node:fs');const before=(await db.query('SELECT COUNT(*) AS n FROM snapshots')).results[0].n;await db.query(readFileSync('migrations/0002_invitations.sql','utf8'));const after=(await db.query('SELECT COUNT(*) AS n FROM snapshots')).results[0].n;if(before!==after)throw Error('Unexpected notebook change');console.log(JSON.stringify({environment,invitationSchemaReady:true,existingSnapshotCountUnchanged:true}));
}else if(action==='status'){
 const member=await db.query('SELECT COUNT(*) AS n FROM customer_registration');
 const slot=await db.query('SELECT generation,expires_at,revoked_at FROM invitation_slot WHERE slot=1');
 const row=slot.results[0];console.log(JSON.stringify({environment,registered:member.results[0].n===1,invitationPresent:!!row,generation:row?.generation,expiresAt:row?new Date(row.expires_at*1000).toISOString():null,revoked:!!row?.revoked_at}));
}else if(action==='revoke'){
 const r=await db.query(revokeInvitationSQL);console.log(JSON.stringify({environment,revoked:r.meta.changes===1,registeredUserUnaffected:true}));
}else{
 const hours=args.includes('--expires-hours')?Number(get('--expires-hours')):168;
 if(!Number.isInteger(hours)||hours<1||hours>168)throw Error('Expiry must be 1..168 hours');
 const token=randomBytes(32).toString('hex'),hash=createHash('sha256').update(token).digest('hex');
 const r=await db.query(issueInvitationSQL,[hash,hours*3600]);if(r.meta.changes!==1)throw Error('A user is already registered; reissue would not replace them');
 const row=(await db.query('SELECT generation,expires_at FROM invitation_slot WHERE slot=1 AND token_hash=?',[hash])).results[0];if(!row)throw Error('Concurrent issue superseded this link; no link was output');
 const origin=new URL(db.appUrl).origin;if(!origin.startsWith('https://')||!origin.endsWith('.workers.dev'))throw Error('Review the HTTPS app origin before issuing invitations');
 mkdirSync('.wrangler/invitations',{recursive:true});const file=`.wrangler/invitations/${environment}-${row.generation}.json`;
 writeFileSync(file,JSON.stringify({environment,url:origin+'/#invite='+token,expiresAt:new Date(row.expires_at*1000).toISOString(),generation:row.generation}),{flag:'wx',mode:0o600});
 console.log(JSON.stringify({environment,issued:true,generation:row.generation,expiresAt:new Date(row.expires_at*1000).toISOString(),privateDeliveryFile:file,oldLinksInvalidated:true}));
}
