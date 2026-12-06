"use strict";
(() => {
  const KEY = "billiards-notebook-v1";
  const Data = globalThis.NotebookData;
  const R = 0.018; // 台の幅を1、高さを0.5として扱う。
  const colors = ["#fff", "#edc32b", "#2460ad", "#cf353b", "#764492", "#e27c26", "#27815b", "#873d39", "#202827", "#edc32b", "#2460ad", "#cf353b", "#764492", "#e27c26", "#27815b", "#873d39"];
  const $ = id => document.getElementById(id);
  const table = $("table");
  let balls = [], selected = null, active = null, records = [], drag = null, dirty = false, lastSave = null;
  // touch-action に加え、球のドラッグ中だけブラウザのタッチスクロールを抑止する。
  // document で受けることで、指が台の外へ移動しても抑止を継続する。
  document.addEventListener("touchmove", e => {
    if (drag && e.cancelable) e.preventDefault();
  }, { passive: false });
  let storageHealthy = true;
  let storedRaw = null, deletedIds = [], deletionOwner = null;
  function message(text, error = false) { $("status").textContent = text; $("status").classList.toggle("error", error); }
  function ballLabel(n) { return n === 0 ? "白球" : `${n}番`; }
  function makeBall(n) {
    const el = document.createElement("span");
    el.className = "ball" + (n > 8 ? " striped" : "");
    el.style.setProperty("--color", colors[n]);
    if (n) { const number = document.createElement("span"); number.className = "ball-number"; number.textContent = n; el.append(number); }
    return el;
  }
  function validPosition(x, y, ignore = -1, list = balls) {
    return Number.isFinite(x) && Number.isFinite(y) && x >= R && x <= 1-R && y >= R && y <= .5-R && list.every(b => b.n === ignore || Math.hypot(b.x-x, b.y-y) >= 2*R + .0001);
  }
  function validateRecord(item) {
    if (!item || typeof item.id !== "string" || item.id.length > 100 || typeof item.title !== "string" || item.title.length > 100 || typeof item.memo !== "string" || item.memo.length > 5000 || typeof item.date !== "string" || !Array.isArray(item.balls) || item.balls.length > 16) return false;
    const seen = new Set(), checked = [];
    for (const b of item.balls) {
      if (!b || !Number.isInteger(b.n) || b.n < 0 || b.n > 15 || seen.has(b.n) || !validPosition(b.x, b.y, -1, checked)) return false;
      seen.add(b.n); checked.push(b);
    }
    return true;
  }
  function loadStorage() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return;
      const data = JSON.parse(raw);
      const saved = Array.isArray(data) ? {records:data,deletedIds:[],deletionOwner:null} : data;
      if (!Array.isArray(saved.records) || saved.records.length > 1000 || !saved.records.every(validateRecord) || new Set(saved.records.map(r=>r.id)).size !== saved.records.length) throw new Error("invalid");
      if(saved.deletionOwner!==null && !/^[a-f0-9]{64}$/.test(saved.deletionOwner))throw new Error("invalid-owner");
      deletedIds=Data.cleanDeletedIds(saved.deletedIds);
      deletionOwner=saved.deletionOwner;
      const deleted=new Set(deletedIds);
      records=saved.records.filter(r=>!deleted.has(r.id));
      storedRaw=raw;
    } catch (_) {
      storageHealthy = false;
      message("保存データを読み込めませんでした。配置の編集は可能です。保存データの上書きを防ぐため、この画面での保存は停止しています。", true);
    }
  }
  function persist(next, nextDeleted = deletedIds, owner = deletionOwner) {
    if (!storageHealthy) { message("保存先を読み込めないため保存できません。ブラウザの保存設定・既存データを確認してください。", true); return false; }
    try {
      if(localStorage.getItem(KEY)!==storedRaw){storageChanged();return false;}
      const raw=JSON.stringify(nextDeleted.length?{records:next,deletedIds:nextDeleted,deletionOwner:owner}:next);
      if(raw!==storedRaw)localStorage.setItem(KEY,raw);
      storedRaw=raw;records=next;deletedIds=nextDeleted;deletionOwner=owner;
      renderRecords();queueSync();return true;
    }
    catch (_) { message("保存できませんでした。保存容量やブラウザの設定を確認してください。現在の配置は画面に残っています。", true); return false; }
  }
  function renderPalette() {
    $("palette").replaceChildren();
    for (let n = 0; n <= 15; n++) {
      const used = balls.some(b => b.n === n), button = document.createElement("button");
      button.type = "button"; button.className = "palette-item" + (selected === n ? " selected" : "") + (used ? " used" : "");
      button.setAttribute("aria-label", `${ballLabel(n)}${used ? "・使用中" : "を選ぶ"}`);
      button.setAttribute("aria-pressed", String(selected === n)); button.disabled = used;
      const caption = document.createElement("span"); caption.textContent = used ? "使用中" : ballLabel(n);
      button.append(makeBall(n), caption);
      button.addEventListener("click", () => { selected = n; active = null; render(); message(`${ballLabel(n)}を選択中。台の置きたい位置をタップしてください。`); });
      $("palette").append(button);
    }
  }
  function placeElement(el, b) { el.style.left = `${b.x*100}%`; el.style.top = `${b.y*200}%`; }
  function render() {
    table.querySelectorAll(".table-ball").forEach(el => el.remove());
    for (const b of balls) {
      const el = makeBall(b.n); el.classList.add("table-ball"); el.classList.toggle("active", b.n === active);
      el.tabIndex = 0; el.setAttribute("role", "button"); el.setAttribute("aria-label", `${ballLabel(b.n)}。矢印キーで移動、Deleteキーで削除`); el.dataset.number = b.n;
      placeElement(el, b);
      el.addEventListener("pointerdown", e => {
        if (e.button !== 0 || drag) return;
        e.preventDefault(); e.stopPropagation(); active = b.n; selected = null;
        table.querySelectorAll(".table-ball").forEach(node=>node.classList.toggle("active", node === el));
        renderPalette(); $("delete-ball").disabled = false;
        const p = point(e); drag = {id:e.pointerId, ball:b, el, dx:b.x-p.x, dy:b.y-p.y, invalid:false};
        el.setPointerCapture(e.pointerId); el.focus({preventScroll:true}); message(`${ballLabel(b.n)}を選択しました。ドラッグで移動、ボタンで削除できます。`);
      });
      el.addEventListener("pointermove", e => {
        if (!drag || drag.id !== e.pointerId) return;
        if (e.cancelable) e.preventDefault();
        const p=point(e), x=Math.max(R,Math.min(1-R,p.x+drag.dx)), y=Math.max(R,Math.min(.5-R,p.y+drag.dy));
        if (validPosition(x,y,b.n)) { b.x=x;b.y=y;placeElement(el,b);dirty=true;drag.invalid=false;message(`${ballLabel(b.n)}を移動中です。`); }
        else { drag.invalid=true; message("球が重なる位置には移動できません。最後に置けた位置を保っています。",true); }
      }, { passive: false });
      const finish = e => { if (drag && drag.id === e.pointerId) { const invalid=drag.invalid; drag=null; if (!invalid) message(`${ballLabel(b.n)}の位置を設定しました。`); } };
      el.addEventListener("pointerup",finish);el.addEventListener("pointercancel",finish);el.addEventListener("lostpointercapture",finish);
      el.addEventListener("keydown", e => {
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault();active=b.n;removeActive();return; }
        const moves={ArrowLeft:[-.005,0],ArrowRight:[.005,0],ArrowUp:[0,-.005],ArrowDown:[0,.005]};
        if (!moves[e.key]) return; e.preventDefault();const [dx,dy]=moves[e.key];
        if(validPosition(b.x+dx,b.y+dy,b.n)){b.x+=dx;b.y+=dy;placeElement(el,b);dirty=true;}else message("台の外や、球と重なる位置には移動できません。",true);
      });
      table.append(el);
    }
    renderPalette(); $("ball-count").textContent = `${balls.length} / 16 球`; $("delete-ball").disabled = active === null;
  }
  function point(e) { const rect=table.getBoundingClientRect(); const x0=rect.left+table.clientLeft,y0=rect.top+table.clientTop;return {x:(e.clientX-x0)/table.clientWidth,y:(e.clientY-y0)/table.clientHeight*.5}; }
  table.addEventListener("pointerdown", e => {
    if (e.button !== 0 || drag || e.target.closest(".table-ball")) return;
    if(selected === null){message("一覧から配置する球を選んでください。");return;}
    const p=point(e);
    if(!validPosition(p.x,p.y)){message("ここには置けません。台の内側で、ほかの球と重ならない位置を選んでください。",true);return;}
    const n=selected;balls.push({n,x:p.x,y:p.y});selected=null;active=n;dirty=true;render();message(`${ballLabel(n)}を配置しました。続けて一覧から球を選べます。`);
  });
  function removeActive(){if(active===null)return;const n=active;balls=balls.filter(b=>b.n!==n);active=null;dirty=true;render();message(`${ballLabel(n)}を削除しました。`);}
  $("delete-ball").addEventListener("click",removeActive);
  $("clear-balls").addEventListener("click",()=>{if(!balls.length)return;if(!confirm("台の上の球をすべて削除しますか？保存済みの記録は残ります。"))return;balls=[];active=null;dirty=true;render();message("台の上の球をすべて削除しました。");});
  for(const id of ["title","memo"])$(id).addEventListener("input",()=>dirty=true);
  function mayReplace(){return !dirty || confirm("まだ保存していない変更があります。現在の編集内容を破棄しますか？");}
  $("new-layout").addEventListener("click",()=>{if(!mayReplace())return;balls=[];active=null;selected=null;$("title").value="";$("memo").value="";dirty=false;render();message("新しい配置を作成しました。");});
  $("save-form").addEventListener("submit",e=>{
    e.preventDefault();if(records.length>=1000){message("保存件数の上限（1,000件）です。バックアップを保存して管理者へご連絡ください。",true);return;}
    const record={id:Date.now().toString(36)+Math.random().toString(36).slice(2),title:$("title").value.trim()||"無題の配置",memo:$("memo").value,date:new Date().toISOString(),balls:balls.map(b=>({...b}))};
    const content=JSON.stringify([record.title,record.memo,record.balls]), now=Date.now();
    if(lastSave && lastSave.content===content && now-lastSave.time<1500){message("この配置は保存済みです。");return;}
    if(persist([record,...records])){lastSave={content,time:now};dirty=false;message("配置とメモを保存しました。");}
  });
  function renderRecords(){
    $("saved-list").replaceChildren();$("saved-count").textContent=`${records.length} 件`;
    if(!records.length){const p=document.createElement("p");p.className="empty";p.textContent="保存した配置がここに並びます。";$("saved-list").append(p);return;}
    for(const record of records){
      const item=document.createElement("article");item.className="saved-item";
      const title=document.createElement("h3");title.textContent=record.title;
      const meta=document.createElement("span");meta.className="saved-meta";const date=new Date(record.date);meta.textContent=`${record.balls.length} 球 · ${Number.isNaN(date.getTime()) ? "日時不明" : date.toLocaleString("ja-JP")}`;
      const memo=document.createElement("p");memo.textContent=record.memo;
      const actions=document.createElement("div");actions.className="saved-actions";
      const load=document.createElement("button");load.textContent="読み込む";load.addEventListener("click",()=>{if(!mayReplace())return;balls=record.balls.map(b=>({...b}));$("title").value=record.title;$("memo").value=record.memo;active=null;selected=null;dirty=false;render();message(`「${record.title}」を読み込みました。`);});
      const remove=document.createElement("button");remove.type="button";remove.className="danger";remove.textContent="記録を削除";
      remove.setAttribute("aria-label",`「${record.title}」の記録を削除`);
      remove.addEventListener("click",async()=>{
        if(!await confirmAction(`「${record.title}」を削除しますか？ 同期後は他の端末でも一覧から消え、バックアップから取り込んでも復元されません。`))return;
        if(!records.some(r=>r.id===record.id))return;
        const nextDeleted=Data.cleanDeletedIds([...deletedIds,record.id]);
        if(persist(records.filter(r=>r.id!==record.id),nextDeleted,deletionOwner??cloudOwner)){
          $("saved-records-heading").focus();
          message(`「${record.title}」を削除しました。`);
        }
      });
      actions.append(load,remove);item.append(title,meta,memo,actions);$("saved-list").append(item);
    }
  }
  window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
  function storageChanged(){storageHealthy=false;message("別のタブで保存データが変更されました。保存を続ける前に、このページを再読み込みしてください。未保存の内容は先に控えてください。",true);}
  window.addEventListener("storage", e=>{if(e.key===KEY || e.key===null)storageChanged();});

  let cloudOwner = null, syncing = false, syncEnabled = false, syncTimer = null, authEpoch = 0, retryCount = 0, reconnectTimer = null;
  const cloudMessage = (text, state = "local") => { $("cloud-status").textContent = text; $("cloud-status").dataset.state = state; };
  let confirmation = null, previousFocus = null;
  function confirmAction(text) {
    if (confirmation) return Promise.resolve(false);
    previousFocus = document.activeElement; $("confirm-text").textContent = text; $("confirm-panel").hidden = false; $("confirm-cancel").focus();
    return new Promise(resolve => { confirmation = resolve; });
  }
  function finishConfirmation(accepted) {
    const resolve = confirmation; confirmation = null; $("confirm-panel").hidden = true; previousFocus?.focus(); resolve?.(accepted);
  }
  $("confirm-cancel").addEventListener("click",()=>finishConfirmation(false));
  $("confirm-accept").addEventListener("click",()=>finishConfirmation(true));
  $("confirm-panel").addEventListener("keydown",e=>{
    if(e.key==="Escape"){e.preventDefault();finishConfirmation(false);}
    if(e.key==="Tab"){e.preventDefault();(document.activeElement===$("confirm-cancel")?$("confirm-accept"):$("confirm-cancel")).focus();}
  });
  function downloadBackup() {
    const blob = new Blob([Data.encode(records)], { type: "application/json" });
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = "billiards-backup-" + new Date().toISOString().slice(0,10) + ".json";
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  $("export-json").addEventListener("click", () => {
    if (!storageHealthy) { cloudMessage("保存データが正常に読み込めないため書き出しを停止しています。元データを保全して確認してください。"); return; }
    try { downloadBackup(); cloudMessage("バックアップを保存しました。ダウンロード先を確認してください。"); } catch { cloudMessage("書き出せませんでした。端末内の記録は変更していません。"); }
  });
  async function importFile(file) {
    if (!file || !storageHealthy) return;
    if (file.size > Data.MAX_BYTES) { cloudMessage("バックアップファイルは32MB以下にしてください。記録は変更していません。"); return; }
    try {
      const imported = Data.decode(await file.text());
      if (!await confirmAction(`${imported.length}件を取り込みます。今ある記録は消しません。内容が違う記録は両方残します。`)) return;
      if (!storageHealthy) return;
      const currentMerged = Data.merge(records, imported, deletedIds);
      if (persist(currentMerged)) cloudMessage("バックアップを取り込みました。削除済みの記録は戻りません。");
    } catch { cloudMessage("取り込めません。ファイルの形式・容量・件数を確認してください。元の記録は変更していません。"); }
  }
  $("import-json").addEventListener("change", async e => { await importFile(e.target.files[0]); e.target.value = ""; });
  async function api(path, options = {}) {
    const epoch=authEpoch;
    const headers = { ...options.headers };
    if (options.method) { headers["Content-Type"] = "application/json"; headers["X-Notebook-Request"] = "1"; }
    let last;
    for (let attempt=0; attempt<3; attempt++) {
      try {
        const token=await globalThis.NotebookAuth?.getToken();
        if(epoch!==authEpoch)throw new Error("login-changed");
        if(!token){const error=new Error("login-required");error.status=401;throw error;}
        headers.Authorization="Bearer "+token;
        const response = await fetch(path, { ...options, headers, credentials:"same-origin", redirect:"error", cache:"no-store", signal:AbortSignal.timeout(10000) });
        if (!response.ok) { const err = new Error("http"); err.status=response.status; throw err; }
        return await response.json();
      } catch (error) {
        last=error;
        if (epoch!==authEpoch || error.status && error.status<500 || attempt===2) break;
        await new Promise(done=>setTimeout(done,500*(attempt+1)));
      }
    }
    throw last;
  }
  async function session() {
    const epoch=authEpoch;
    const user = await api("/api/session");
    if(epoch!==authEpoch)throw new Error("login-changed");
    if (!user.authenticated || typeof user.owner !== "string" || !/^[a-f0-9]{64}$/.test(user.owner)) throw new Error("identity");
    if(deletionOwner && deletionOwner!==user.owner)throw new Error("deletion-owner-changed");
    if (cloudOwner && cloudOwner !== user.owner) { syncEnabled=false; throw new Error("identity-changed"); }
    cloudOwner=user.owner; $("sync-cloud").disabled=syncing;
    return user;
  }
  async function backups() {
    const epoch=authEpoch;
    const result=await api("/api/backups");
    if(epoch!==authEpoch)return;
    const select=$("cloud-backup"); select.replaceChildren();
    for (const item of result.backups) {
      const option=document.createElement("option"); option.value=String(item.version);
      option.textContent=`版 ${item.version} · ${new Date(item.created_at).toLocaleString("ja-JP")}`; select.append(option);
    }
    $("restore-cloud").disabled=!result.backups.length;
  }
  function queueSync() {
    if (!syncEnabled) { cloudMessage("この端末に保存しました。Googleでログインすると他の端末にも保存できます。"); return; }
    if (syncing) return;
    cloudMessage("この端末に保存しました。他の端末にも保存しています…", "saving");
    clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncCloud(),800);
  }
  async function syncCloud(extra = []) {
    if (syncing || !storageHealthy) return;
    syncing=true; clearTimeout(reconnectTimer); $("sync-cloud").disabled=true; $("restore-cloud").disabled=true;
    cloudMessage("記録を保存・確認しています… この端末の記録も残ります。", "saving");
    let sentRecords=null, committed=false, retry=false;
    const epoch=authEpoch;
    try {
      await session();
      const remote=await api("/api/data");
      if(epoch!==authEpoch)throw new Error("login-changed");
      const nextDeleted=Data.cleanDeletedIds([...deletedIds,...Data.cleanDeletedIds(remote.deletedIds===undefined?[]:remote.deletedIds)]);
      const combined=Data.merge(remote.records,Data.merge(records,extra,nextDeleted),nextDeleted);
      // Make the recovered/merged records durable locally before any network write.
      if (!persist(combined,nextDeleted,cloudOwner)) throw new Error("local-save-failed");
      sentRecords=combined;
      const requestId=crypto.randomUUID();
      const body=JSON.stringify({baseVersion:remote.version,requestId,records:combined,deletedIds:nextDeleted});
      if (new TextEncoder().encode(body).length>Data.CLOUD_MAX_BYTES) throw new Error("too-large");
      await api("/api/data",{method:"PUT",body});
      if(epoch!==authEpoch)throw new Error("login-changed");
      syncEnabled=true; committed=true; retryCount=0;
      cloudMessage("保存完了。他の端末と同じ記録になりました。", "saved");
      try { await backups(); } catch { /* 保存成功と履歴一覧の取得失敗を区別する。 */ }
    } catch (error) {
      if(epoch!==authEpoch)return;
      if(error.message==="deletion-owner-changed"){syncEnabled=false;cloudOwner=null;cloudMessage("このブラウザでは、記録を同期した元のGoogleアカウントでログインしてください。", "error");}
      else if(error.message==="local-save-failed")cloudMessage("端末に保存できなかったため、同期を停止しました。", "error");
      else if(error.status===401 || error.status===403){syncEnabled=false;cloudOwner=null;$("login-google").hidden=false;cloudMessage("ログインし直してください。この端末の記録は残っています。", "error");}
      else if(error.status===409) { retry=true; cloudMessage("別の端末でも保存されました。両方の記録を自動でまとめています…", "saving"); }
      else if(error.status===413 || error.message==="too-large") cloudMessage("共有できる容量（1MB）に達しました。端末内の記録は残っています。設定からバックアップを保存して管理者へご連絡ください。", "error");
      else if(error.status===507) cloudMessage("バックアップの容量に達しました。端末内の記録は残っています。管理者へご連絡ください。", "error");
      else { retry=true; cloudMessage("通信できません。この端末に記録を残しています。通信が戻ると自動で保存します。", "offline"); }

    } finally {
      syncing=false;$("sync-cloud").disabled=!cloudOwner;
      if(epoch===authEpoch && committed && records!==sentRecords) queueSync();
      if(epoch===authEpoch && retry && syncEnabled) {
        const delay=Math.min(300000, 2000 * 2 ** Math.min(retryCount++,8));
        reconnectTimer=setTimeout(()=>{if(document.visibilityState!=="hidden")syncCloud();},delay);
      }
      $("restore-cloud").disabled=!cloudOwner || !$("cloud-backup").options.length;
      if(epoch!==authEpoch && syncEnabled)queueSync();
    }
  }
  $("sync-cloud").addEventListener("click",()=>syncCloud());
  $("restore-cloud").addEventListener("click",async()=>{
    const version=$("cloud-backup").value;
    if (!/^[1-9][0-9]*$/.test(version) || syncing || !storageHealthy) return;
    const epoch=authEpoch;
    if(!await confirmAction("選んだ以前の記録を追加します。削除済みの記録は戻りません。"))return;
    if(epoch!==authEpoch || syncing)return;
    try { await session();const old=await api("/api/backups/"+version);if(epoch!==authEpoch)return;await syncCloud(Data.cleanRecords(old.records)); }
    catch { cloudMessage("バックアップを取得できません。ログイン・通信を確認してください。記録は消していません。"); }
  });
  const refresh=()=>{if(syncEnabled && document.visibilityState!=="hidden")syncCloud();};
  window.addEventListener("online",refresh);
  window.addEventListener("offline",()=>{if(syncEnabled)cloudMessage("通信が切れました。この端末に保存できます。通信が戻ると自動で共有します。", "offline");});
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")refresh();});
  window.addEventListener("focus",refresh);
  setInterval(refresh,60000);
  async function connect() {
    const epoch=authEpoch;
    try {
      await session();if(epoch!==authEpoch)return;
      syncEnabled=true;await syncCloud();
    } catch (error) {
      if(epoch!==authEpoch)return;
      if(error.message==="deletion-owner-changed")cloudMessage("このブラウザでは、記録を同期した元のGoogleアカウントでログインしてください。", "error");
      else if(error.status===401 || error.status===403)cloudMessage("未ログイン、または利用が許可されていません。この端末の記録は残っています。");
      else {
        syncEnabled=true;
        cloudMessage("通信できません。この端末に保存できます。通信が戻ると自動で共有します。", "offline");
        reconnectTimer=setTimeout(refresh,2000);
      }
    }
  }
  window.addEventListener("notebook-auth",()=>{
    authEpoch++;cloudOwner=null;syncEnabled=false;clearTimeout(syncTimer);clearTimeout(reconnectTimer);retryCount=0;
    if(confirmation)finishConfirmation(false);
    $("sync-cloud").disabled=true;$("restore-cloud").disabled=true;$("cloud-backup").replaceChildren();
    connect();
  });
  if (typeof fetch === "function") connect();

  loadStorage();render();renderRecords();
})();
