"use strict";
(() => {
 const hash=new URLSearchParams(location.hash.slice(1));
 const raw=hash.get('invite');
 if(raw!==null){history.replaceState(null,'',location.pathname+location.search);}
 // Fragment is removed before Firebase is loaded; invite stays only in memory.
 window.addEventListener('hashchange',()=>{if(new URLSearchParams(location.hash.slice(1)).has('invite'))location.reload();});
 globalThis.NotebookInvitation={token:raw!==null&&/^[a-f0-9]{64}$/.test(raw)?raw:null,provided:raw!==null};
})();
