import {initializeApp} from 'firebase/app';
import {getAuth,setPersistence,inMemoryPersistence,GoogleAuthProvider,signInWithPopup,signOut} from 'firebase/auth';
const button=document.getElementById('login-google'),logout=document.getElementById('logout-google'),status=document.getElementById('cloud-status');
let auth=null;
const notify=()=>window.dispatchEvent(new Event('notebook-auth'));
globalThis.NotebookAuth={async getToken(){return auth?.currentUser?auth.currentUser.getIdToken():null;}};
button.addEventListener('click',async()=>{
 if(!auth)return;
 button.disabled=true;
 try{
  const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  await signInWithPopup(auth,provider);
  notify();logout.disabled=false;status.textContent='Googleログインが完了しました。初回はJSONを書き出してから「同期する」を押してください。';
 }catch{status.textContent='ログインできませんでした。Googleアカウント・ポップアップ許可・通信を確認してください。端末の記録は残っています。';}
 finally{button.disabled=false;}
});
logout.addEventListener('click',async()=>{
 try{await signOut(auth);logout.disabled=true;notify();status.textContent='ログアウトしました。この端末の記録は残っています。';}
 catch{status.textContent='ログアウトできませんでした。ページを閉じると、このアプリの認証情報は破棄されます。';}
});
try{
 const response=await fetch('/api/auth/config',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('unconfigured');
 const config=await response.json();auth=getAuth(initializeApp(config));
 // Login credentials never enter localStorage, sessionStorage, or the JSON backup.
 await setPersistence(auth,inMemoryPersistence);button.disabled=false;
 status.textContent='クラウドを使うにはGoogleでログインしてください。端末内の保存はログインせず利用できます。';
}catch{status.textContent='クラウド認証は準備中または通信できません。端末内の保存とJSONバックアップは利用できます。';}
