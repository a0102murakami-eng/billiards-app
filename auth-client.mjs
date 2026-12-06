import {initializeApp} from 'firebase/app';
import {getAuth,setPersistence,inMemoryPersistence,GoogleAuthProvider,signInWithPopup,signOut} from 'firebase/auth';
const button=document.getElementById('login-google'),logout=document.getElementById('logout-google'),status=document.getElementById('cloud-status');
let auth=null,invitationAvailable=false;
const invitation=globalThis.NotebookInvitation||{token:null,provided:false};delete globalThis.NotebookInvitation;
const inviteCard=document.getElementById('invite-card'),inviteStatus=document.getElementById('invite-status'),inviteAccount=document.getElementById('invite-account'),claimButton=document.getElementById('claim-invite');
if(invitation.provided){inviteCard.hidden=false;inviteCard.insertBefore(button,inviteAccount);button.textContent='Googleでログインする';inviteCard.scrollIntoView?.({block:'start'});}
async function invitationRequest(path,body,token){
 const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Notebook-Request':'1',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok){const error=new Error('invite-request');error.status=response.status;throw error;}return response.json();
}
function showAccount(){inviteAccount.textContent=auth?.currentUser?.email?`登録するアカウント：${auth.currentUser.email}`:'';claimButton.disabled=!invitationAvailable||!auth?.currentUser;}
claimButton.addEventListener('click',async()=>{
 if(!auth?.currentUser||!invitation.token||!invitationAvailable)return;
 claimButton.disabled=true;inviteStatus.textContent='ご利用登録を行っています…';
 try{await invitationRequest('/api/invitations/claim',{token:invitation.token},await auth.currentUser.getIdToken());invitation.token=null;invitationAvailable=false;inviteStatus.textContent='ご利用登録が完了しました。記録を自動で共有します。';claimButton.hidden=true;notify();document.getElementById('table-title')?.scrollIntoView?.({block:'start'});}
 catch(error){inviteStatus.textContent=error.status===410?'この招待は期限切れ、無効、または使用済みです。担当者へご連絡ください。':error.status===401?'Googleログインをやり直してから登録してください。':'通信できませんでした。もう一度押してください。';if(error.status===401)button.hidden=false;claimButton.disabled=error.status===410;}
});
const notify=()=>window.dispatchEvent(new Event('notebook-auth'));
globalThis.NotebookAuth={async getToken(){return auth?.currentUser?auth.currentUser.getIdToken():null;}};
button.addEventListener('click',async()=>{
 if(!auth)return;
 button.disabled=true;
 try{
  const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  await signInWithPopup(auth,provider);
  logout.disabled=false;button.hidden=true;showAccount();if(invitation.token&&invitationAvailable){status.textContent='Googleログインを確認しました。上のご利用登録ボタンを押してください。';}else notify();
 }catch{status.textContent='ログインできませんでした。Googleアカウント・ポップアップ許可・通信を確認してください。端末の記録は残っています。';}
 finally{button.disabled=false;}
});
logout.addEventListener('click',async()=>{
 try{await signOut(auth);logout.disabled=true;button.hidden=false;showAccount();notify();status.textContent='ログアウトしました。この端末の記録は残っています。';}
 catch{status.textContent='ログアウトできませんでした。ページを閉じると、このアプリの認証情報は破棄されます。';}
});
try{
 const response=await fetch('/api/auth/config',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('unconfigured');
 const config=await response.json();auth=getAuth(initializeApp(config));
 // Login credentials never enter localStorage, sessionStorage, or the JSON backup.
 await setPersistence(auth,inMemoryPersistence);button.disabled=false;
 status.textContent='クラウドを使うにはGoogleでログインしてください。端末内の保存はログインせず利用できます。';
}catch{status.textContent='クラウド認証は準備中または通信できません。端末内の保存とバックアップは利用できます。';}

if(invitation.provided){
 if(!invitation.token)inviteStatus.textContent='招待リンクを確認できません。担当者から届いたリンクをもう一度開いてください。';
 else try{const found=await invitationRequest('/api/invitations/check',{token:invitation.token});invitationAvailable=true;inviteStatus.textContent=`招待を確認しました。Googleログインして登録してください。有効期限：${new Date(found.expiresAt).toLocaleString('ja-JP')}`;showAccount();}
 catch{inviteStatus.textContent='この招待は期限切れ、無効、使用済み、または通信できません。登録済みの方は通常のURLからログインできます。';}
}
