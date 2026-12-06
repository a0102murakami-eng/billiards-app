import {primaryDatabase} from './invitations.mjs';
import {createRemoteJWKSet,jwtVerify} from 'jose';
const publicKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),{timeoutDuration:5000});
export function publicAuthConfig(env){
  let config;try{config=JSON.parse(env.FIREBASE_PUBLIC_CONFIG||'{}');}catch{throw new Error('auth-unconfigured');}
  if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(config.projectId||'') || !/^[A-Za-z0-9_-]{20,100}$/.test(config.apiKey||'') || config.authDomain!==config.projectId+'.firebaseapp.com' || !/^1:[0-9]+:web:[a-f0-9]+$/.test(config.appId||''))throw new Error('auth-unconfigured');
  return {projectId:config.projectId,apiKey:config.apiKey,authDomain:config.authDomain,appId:config.appId};
}
export async function googleIdentity(request,env,keys=publicKeys){
  const {projectId}=publicAuthConfig(env);
  const header=request.headers.get('Authorization')||'';
  if(!header.startsWith('Bearer ') || header.length>8192)throw new Error('unauthenticated');
  const {payload}=await jwtVerify(header.slice(7),keys,{
    issuer:'https://securetoken.google.com/'+projectId,audience:projectId,algorithms:['RS256'],
    requiredClaims:['sub','exp','iat','auth_time','email','email_verified'],clockTolerance:5,maxTokenAge:'1h',
  });
  const now=Math.floor(Date.now()/1000);
  if(typeof payload.sub!=='string' || !payload.sub || payload.sub.length>128 || typeof payload.email!=='string' || payload.email.length>320 || payload.email_verified!==true || payload.firebase?.sign_in_provider!=='google.com' || !Number.isFinite(payload.auth_time) || payload.auth_time>now+5 || payload.exp-payload.iat>3605 || payload.iat<Number(env.AUTH_VALID_AFTER||0))throw new Error('forbidden');
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(projectId+'\0'+payload.sub));
  return {owner:Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join(''),projectId,uid:payload.sub,email:payload.email.toLowerCase(),authTime:payload.auth_time};
}

export async function identity(request,env,keys=publicKeys){
 if(env.AUTH_MODE!=='invitation'&&(!env.ALLOWED_UID||!env.ALLOWED_EMAIL))throw Error('auth-unconfigured');
 const user=await googleIdentity(request,env,keys);
 const legacy=user.uid===env.ALLOWED_UID&&user.email===(env.ALLOWED_EMAIL||'').toLowerCase();
 if(env.AUTH_MODE==='invitation'){
  if(!env.DB)throw Error('auth-unconfigured');
  const member=await primaryDatabase(env.DB).prepare('SELECT project_id,uid,email FROM customer_registration WHERE slot=1').first();
  // Existing authenticated staging operator retains only their existing staging data access.
  if(!(member&&member.project_id===user.projectId&&member.uid===user.uid&&member.email===user.email)&&!(env.APP_ENV==='staging'&&legacy))throw Error('not-registered');
 }else if(!legacy)throw Error('forbidden');
 return {owner:user.owner};
}
