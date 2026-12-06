import './require-node24.mjs';
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
// Optional official Playwright package, installed separately or supplied from npm cache.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const localPort=process.env.BILLIARDS_TEST_LOCAL_PORT;
if(localPort && !/^\d{1,5}$/.test(localPort))throw new Error('Invalid local test port');
const url=localPort?`http://127.0.0.1:${localPort}/`:'https://billiards-notebook-staging.a0102murakami.workers.dev/';
const directory=resolve('.wrangler/browser-check');await mkdir(directory,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,chromiumSandbox:true});
const results=[];
try {
 for(const [name,width,height,touch] of (process.argv.includes('--invitation-only')?[]:[['phone',390,844,true],['phone-landscape',844,390,true],['tablet',820,1180,true],['tablet-landscape',1180,820,true],['pc',1440,1000,false],['small-phone',320,740,true]])){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,locale:'ja-JP'});
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',()=>errors.push('page-error'));
   const response=await page.goto(url);assert.equal(response.status(),200);
   await page.locator('#palette button').first().waitFor();
   const layout=await page.evaluate(()=>{
    const table=document.getElementById('table'),frame=document.querySelector('.table-frame').getBoundingClientRect();
    return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,ratio:table.clientWidth/table.clientHeight,
     spots:document.querySelectorAll('.spot').length,sights:document.querySelectorAll('.rail-sight').length,
     sightsInside:[...document.querySelectorAll('.rail-sight')].every(el=>{const r=el.getBoundingClientRect();return r.x>=frame.x-1&&r.right<=frame.right+1&&r.y>=frame.y-1&&r.bottom<=frame.bottom+1;})};
   });
   assert.equal(layout.width,width);assert.equal(layout.overflow,false,'horizontal overflow');assert.ok(Math.abs(layout.ratio-2)<.02);assert.equal(layout.spots,3);assert.equal(layout.sights,18);assert.ok(layout.sightsInside);
   await page.getByRole('button',{name:'白球を選ぶ',exact:true}).click();
   await page.locator('#table').scrollIntoViewIfNeeded();
   const box=await page.locator('#table').boundingBox();
   const dims=await page.locator('#table').evaluate(el=>({border:el.clientLeft,w:el.clientWidth,h:el.clientHeight}));
   const x=box.x+dims.border+dims.w*.25,y=box.y+dims.border+dims.h*.5;
   if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
   assert.equal(await page.locator('.table-ball').count(),1);
   const ball=await page.locator('.table-ball').boundingBox();await page.mouse.move(ball.x+ball.width/2,ball.y+ball.height/2);await page.mouse.down();await page.mouse.move(box.x+dims.border+dims.w*.6,y,{steps:6});await page.mouse.up();
   assert.ok(Math.abs(parseFloat(await page.locator('.table-ball').evaluate(el=>el.style.left))-60)<1,'drag movement');
   await page.locator('#title').fill('専用画面テスト-'+name);await page.locator('#memo').fill('架空の検証データ。お客様の記録ではありません。');await page.getByRole('button',{name:'この配置を保存',exact:true}).click();
   assert.equal(await page.locator('.saved-item').count(),1);
   await page.reload();await page.locator('.saved-actions button').first().click();assert.equal(await page.locator('#memo').inputValue(),'架空の検証データ。お客様の記録ではありません。');assert.equal(await page.locator('.table-ball').count(),1);
   await page.locator('.table-ball').focus();await page.keyboard.press('Delete');assert.equal(await page.locator('.table-ball').count(),0);assert.equal(await page.locator('.saved-item').count(),1);
   await page.locator('#settings summary').click();
   const downloading=page.waitForEvent('download');await page.locator('#export-json').click();const download=await downloading;const file=resolve(directory,name+'-backup.json');await download.saveAs(file);
   await page.locator('#import-json').setInputFiles(file);await page.locator('#confirm-panel:not([hidden])').waitFor();await page.locator('#confirm-accept').click();
   await page.waitForFunction(()=>document.getElementById('confirm-panel').hidden);assert.equal(await page.locator('.saved-item').count(),1,'re-import must not duplicate');
   await page.locator('#settings summary').click();await page.screenshot({path:resolve(directory,name+'.png'),fullPage:true});
   await page.locator('.saved-actions .danger').click();await page.locator('#confirm-cancel').click();
   assert.equal(await page.locator('.saved-item').count(),1);
   await page.locator('.saved-actions .danger').click();await page.locator('#confirm-accept').click();
   await page.locator('.saved-item').waitFor({state:'hidden'});
   await page.reload();await page.locator('#settings summary').click();
   await page.locator('#import-json').setInputFiles(file);await page.locator('#confirm-panel:not([hidden])').waitFor();await page.locator('#confirm-accept').click();
   await page.waitForFunction(()=>document.getElementById('cloud-status').textContent.includes('バックアップを取り込みました'));
   assert.equal(await page.locator('.saved-item').count(),0,'old JSON must not resurrect a deletion');
   assert.equal(errors.length,0,'page script errors');
   results.push({name,width,height,touchEmulation:touch,layout:true,localSaveReload:true,ballAddMoveDelete:true,backupRoundTrip:true,recordDeletion:true,serverWrites:false});
   console.log(name+': layout and local operations passed');
  }finally{await context.close();}
 }
 const invitationResults=[];
 if(process.env.BILLIARDS_TEST_INVITATION_FILE){
  const invitation=JSON.parse(await readFile(process.env.BILLIARDS_TEST_INVITATION_FILE,'utf8'));
  if(invitation.environment!=='staging'||new URL(invitation.url).origin!==new URL(url).origin)throw Error('Only a staging invitation may be used in browser tests');
  const secret=new URL(invitation.url).hash.slice('#invite='.length);
  try{for(const [name,width,height] of [['phone',390,844],['small-phone',320,740],['pc',1440,1000]]){
   const context=await browser.newContext({viewport:{width,height},locale:'ja-JP'});
   try{const page=await context.newPage();let claimRequests=0,leaked=false;
    page.on('request',r=>{if(r.url().includes(secret))leaked=true;if(r.url().endsWith('/api/invitations/claim'))claimRequests++;});
    await page.goto(url);await page.locator('#palette button').first().waitFor();
    await page.evaluate(fragment=>{location.hash=fragment;},new URL(invitation.url).hash);
    await page.locator('#invite-status').filter({hasText:'招待を確認しました'}).waitFor();
    assert.equal(new URL(page.url()).hash,'');assert.equal(claimRequests,0);assert.equal(leaked,false);assert.equal(await page.locator('#claim-invite').isDisabled(),true);
    assert.equal(await page.evaluate(token=>JSON.stringify(localStorage).includes(token)||JSON.stringify(sessionStorage).includes(token),secret),false);
    await page.locator('#invite-account').evaluate(el=>el.textContent='登録するアカウント：'+'x'.repeat(30)+'@gmail.com');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'long account address must wrap');
    await page.screenshot({path:resolve(directory,'invitation-'+name+'.png'),fullPage:true});
    invitationResults.push({name,width,height,fragmentRemoved:true,tokenNotStored:true,googleLoginRequired:true,claimNotAutomaticallySubmitted:true});
    console.log(name+': invitation UI and fragment privacy passed');
   }finally{await context.close();}
  }}catch{throw Error('Invitation browser check failed; private URL suppressed');}
  await writeFile(resolve(directory,'invitation-report.json'),JSON.stringify({environment:'staging',realGoogleLoginTested:false,results:invitationResults},null,2));
 }
 if(results.length)
 await writeFile(resolve(directory,'report.json'),JSON.stringify({url,isolatedStorage:true,realGoogleLoginTested:false,physicalDevicesTested:false,results},null,2));
}finally{await browser.close();}
