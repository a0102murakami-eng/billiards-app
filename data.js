/* Shared browser/Worker validation; no authentication data is stored here. */
(function(root){
  const MAX_BYTES=32*1024*1024, CLOUD_MAX_BYTES=1024*1024, MAX_RECORDS=1000;
  const validId=id=>typeof id==='string' && /^[A-Za-z0-9_-]{1,100}$/.test(id);
  function cleanRecord(r){
    if(!r || !validId(r.id) || typeof r.title!=='string' || r.title.length>100 || typeof r.memo!=='string' || r.memo.length>5000 || typeof r.date!=='string' || r.date.length>40 || !Number.isFinite(Date.parse(r.date)) || !Array.isArray(r.balls) || r.balls.length>16) throw new Error('invalid-record');
    const balls=[];
    for(const b of r.balls){
      if(!b || !Number.isInteger(b.n) || b.n<0 || b.n>15 || !Number.isFinite(b.x) || !Number.isFinite(b.y) || b.x<.018 || b.x>.982 || b.y<.018 || b.y>.482 || balls.some(a=>a.n===b.n || Math.hypot(a.x-b.x,a.y-b.y)<.0361)) throw new Error('invalid-ball');
      balls.push({n:b.n,x:b.x,y:b.y});
    }
    return {id:r.id,title:r.title,memo:r.memo,date:r.date,balls};
  }
  function cleanRecords(list){
    if(!Array.isArray(list) || list.length>MAX_RECORDS) throw new Error('invalid-records');
    const records=list.map(cleanRecord);
    if(new Set(records.map(r=>r.id)).size!==records.length) throw new Error('duplicate-id');
    return records;
  }
  function decode(text){
    if(typeof text!=='string' || new TextEncoder().encode(text).length>MAX_BYTES) throw new Error('file-too-large');
    const data=JSON.parse(text);
    if(!Array.isArray(data) && (!data || data.format!=='billiards-notebook' || data.version!==1)) throw new Error('unsupported-format');
    return cleanRecords(Array.isArray(data)?data:data.records);
  }
  function encode(records){return JSON.stringify({format:'billiards-notebook',version:1,exportedAt:new Date().toISOString(),records:cleanRecords(records)},null,2);}
  function fingerprint(r){const x=cleanRecord({...r,id:'content'});return JSON.stringify(x);}
  function cleanDeletedIds(list){
    if(!Array.isArray(list) || !list.every(validId)) throw new Error('invalid-deleted-ids');
    return [...new Set(list)].sort();
  }
  function readSnapshot(payload){
    const data=JSON.parse(payload);
    return Array.isArray(data)?{records:cleanRecords(data),deletedIds:[]}:
      {records:cleanRecords(data.records),deletedIds:cleanDeletedIds(data.deletedIds)};
  }
  function merge(primary,additional,deletedIds=[]){
    const deleted=new Set(deletedIds);
    const result=cleanRecords(primary).filter(r=>!deleted.has(r.id)), ids=new Map(result.map(r=>[r.id,r]));
    for(const record of cleanRecords(additional)){
      if(deleted.has(record.id))continue;
      let r=record;
      if(ids.has(r.id)){
        if(fingerprint(ids.get(r.id))===fingerprint(r)) continue;
        // Preserve both versions, with deterministic IDs so retries do not duplicate them.
        let h=2166136261;for(const c of fingerprint(r))h=Math.imul(h^c.charCodeAt(0),16777619);
        const base=r.id.slice(0,70)+'-copy-'+(h>>>0).toString(16);let id=base,index=0;
        while(ids.has(id) && fingerprint(ids.get(id))!==fingerprint(r))id=base+'-'+(++index);
        if(ids.has(id) || deleted.has(id))continue;
        r={...r,id};
      }
      result.push(r);ids.set(r.id,r);
    }
    return cleanRecords(result);
  }
  const api={MAX_BYTES,CLOUD_MAX_BYTES,MAX_RECORDS,cleanRecord,cleanRecords,cleanDeletedIds,readSnapshot,decode,encode,merge,fingerprint};
  if(typeof module==='object' && module.exports)module.exports=api;else root.NotebookData=api;
})(globalThis);
