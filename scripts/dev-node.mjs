import './require-node24.mjs';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {sqliteD1} from '../server/local-db.mjs';
import worker from '../server/worker.mjs';
await mkdir('.wrangler',{recursive:true});
const DB=sqliteD1('.wrangler/notebook-local.sqlite');
DB.exec(await readFile('migrations/0001_snapshots.sql','utf8'));
DB.exec(await readFile('migrations/0002_invitations.sql','utf8'));
let config={},user={};
try{config=JSON.parse(await readFile('.wrangler/firebase-config.json','utf8'));}catch{}
try{user=JSON.parse(await readFile('.wrangler/allowed-user.json','utf8'));}catch{}
let stageSecrets={};try{stageSecrets=JSON.parse(await readFile('.wrangler/staging-secrets.json','utf8'));}catch{}
if(!config.projectId&&stageSecrets.FIREBASE_PUBLIC_CONFIG)config=JSON.parse(stageSecrets.FIREBASE_PUBLIC_CONFIG);
user={email:user.email||stageSecrets.ALLOWED_EMAIL,uid:user.uid||stageSecrets.ALLOWED_UID};
const env={APP_ENV:'staging',AUTH_MODE:'invitation',DB,FIREBASE_PUBLIC_CONFIG:JSON.stringify(config),ALLOWED_EMAIL:user.email,ALLOWED_UID:user.uid,ASSETS:{async fetch(request){
 const name=new URL(request.url).pathname.slice(1)||'index.html';
 try{const bytes=await readFile('public/'+name);return new Response(bytes,{headers:{'Content-Type':name.endsWith('.css')?'text/css':name.endsWith('.js')?'text/javascript':'text/html; charset=utf-8'}});}catch{return new Response('Not found',{status:404});}
}}};
const server=createServer(async(req,res)=>{
 try{
  if(!['localhost:8788','127.0.0.1:8788'].includes(req.headers.host)){res.writeHead(400);res.end();return;}
  const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});
  const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));
  if(response.body)for await(const chunk of response.body)res.write(chunk);res.end();
 }catch{res.writeHead(503);res.end('Temporarily unavailable');}
});
server.listen(8788,'127.0.0.1',()=>console.log('Local staging server: http://localhost:8788 (authentication is never bypassed)'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{DB.close();process.exit(0);}));
