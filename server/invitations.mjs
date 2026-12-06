export const validInvitation=token=>typeof token==='string'&&/^[a-f0-9]{64}$/.test(token);
export async function invitationHash(token){
 if(!validInvitation(token))throw Error('invalid-invitation');
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,'0')).join('');
}
export const primaryDatabase=db=>db.withSession?db.withSession('first-primary'):db;
export async function checkInvitation(db,token){
 const hash=await invitationHash(token);
 const row=await primaryDatabase(db).prepare(`SELECT expires_at FROM invitation_slot WHERE slot=1 AND token_hash=? AND revoked_at IS NULL AND expires_at>unixepoch() AND NOT EXISTS(SELECT 1 FROM customer_registration WHERE slot=1)`).bind(hash).first();
 return row?{expiresAt:new Date(row.expires_at*1000).toISOString()}:null;
}
export async function claimInvitation(db,token,user){
 if(user.authTime<Math.floor(Date.now()/1000)-300)throw Error('recent-login-required');
 const hash=await invitationHash(token),session=primaryDatabase(db);
 // A single guarded INSERT is the consumption boundary; the singleton key is final protection.
 const result=await session.prepare(`INSERT INTO customer_registration(slot,project_id,uid,email,invitation_hash,registered_at)
 SELECT 1,?,?,?,?,unixepoch() FROM invitation_slot WHERE slot=1 AND token_hash=? AND revoked_at IS NULL AND expires_at>unixepoch()
 AND NOT EXISTS(SELECT 1 FROM customer_registration WHERE slot=1) ON CONFLICT(slot) DO NOTHING`).bind(user.projectId,user.uid,user.email,hash,hash).run();
 const row=await session.prepare('SELECT project_id,uid,email,invitation_hash FROM customer_registration WHERE slot=1').first();
 if(!row||row.project_id!==user.projectId||row.uid!==user.uid||row.email!==user.email||row.invitation_hash!==hash)return null;
 return {registered:true,replayed:result.meta.changes!==1};
}
export const issueInvitationSQL=`INSERT INTO invitation_slot(slot,token_hash,generation,issued_at,expires_at,revoked_at)
 SELECT 1,?,1,unixepoch(),unixepoch()+?,NULL WHERE NOT EXISTS(SELECT 1 FROM customer_registration WHERE slot=1)
 ON CONFLICT(slot) DO UPDATE SET token_hash=excluded.token_hash,generation=invitation_slot.generation+1,issued_at=excluded.issued_at,expires_at=excluded.expires_at,revoked_at=NULL
 WHERE NOT EXISTS(SELECT 1 FROM customer_registration WHERE slot=1)`;
export const revokeInvitationSQL='UPDATE invitation_slot SET revoked_at=unixepoch() WHERE slot=1 AND revoked_at IS NULL';
