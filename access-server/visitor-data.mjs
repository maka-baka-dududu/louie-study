const visitorIds=new Set(['savings','selfdiscipline','privateSpace','work']);
const vaultIds=new Set(['selfdiscipline','privateSpace']);
function boundary(doc,ids){
 const visitor=ids===visitorIds;
 const ownedWorks=new Set(visitor?(doc.data.studio?.comparisons||[]).filter(item=>item.ownerOnly===true).map(item=>item.id):[]);
 const ownerOnly=x=>visitor&&(x.ownerOnly===true||ownedWorks.has(x.studio?.comparisonId));
 const protectedIds=new Set(ids.has('privateSpace')?doc.data.personal?.privateSpace?.protectedMaterialIds||[]:[]);const tracks=(doc.data.personal?.tracks||[]).filter(t=>ids.has(t.id)),subjects=new Set(tracks.flatMap(t=>t.subjects||[])),files=new Set((doc.data.materials||[]).filter(x=>ownerOnly(x)||protectedIds.has(x.id)||ids.has(x.trackId)||ids.has(x.projectId)||(!x.trackId&&subjects.has(x.subject))).map(x=>x.fileId).filter(Boolean)),driveIds=new Set([...files].map(id=>doc.files?.[id]?.driveId).filter(Boolean));for(const [id,f]of Object.entries(doc.files||{}))if(driveIds.has(f.driveId))files.add(id);return x=>x&&typeof x==='object'&&(ownerOnly(x)||files.has(x.fileId)||protectedIds.has(x.id)||ids.has(x.trackId)||ids.has(x.projectId)||(!x.trackId&&subjects.has(x.subject)))}
function filtered(doc,ids,fields){const data=structuredClone(doc.data),hidden=boundary(doc,ids);function prune(v){if(Array.isArray(v))return v.filter(x=>!hidden(x)).map(prune);if(v&&typeof v==='object')for(const k of Object.keys(v))v[k]=prune(v[k]);return v}prune(data);const personal=data.personal||{};for(const field of fields)delete personal[field];personal.tracks=(personal.tracks||[]).filter(t=>!ids.has(t.id));if(ids.has(personal.activeTrack))personal.activeTrack='exam';data.personal=personal;const allowed=new Set((data.materials||[]).map(m=>m.fileId).filter(Boolean));return {...doc,data,files:Object.fromEntries(Object.entries(doc.files||{}).filter(([id])=>allowed.has(id)))} }
export const visitorDocument=doc=>filtered(doc,visitorIds,['finance','disciplineEntries','privateSpace','workSpace','dailyChecklist','aiCompany']);
export const lockedOwnerDocument=doc=>filtered(doc,vaultIds,['disciplineEntries','privateSpace']);
export function mergeLockedOwnerWrite(proposed,doc,visible=lockedOwnerDocument(doc)){const hidden=boundary(doc,vaultIds);if(JSON.stringify(lockedOwnerDocument({data:proposed,files:doc.files}).data)!==JSON.stringify(proposed))throw Error('PRIVATE_FIELDS');
 // Preserve first-match semantics, including duplicate ids and positional rows.
 function indexRows(rows){
  const index=new Map();
  for(const row of rows)if(row?.id&&!index.has(row.id))index.set(row.id,row);
  return index;
 }
 function merge(original,shown,next){
  if(Array.isArray(original)&&Array.isArray(shown)&&Array.isArray(next)){
   const visibleOld=original.filter(x=>!hidden(x));
   const byId=indexRows(visibleOld),shownById=indexRows(shown);
   const merged=next.map((x,i)=>{
    const id=x&&typeof x==='object'&&x.id;
    const o=id?byId.get(id):visibleOld[i],v=id?shownById.get(id):shown[i];
    return o!==undefined&&v!==undefined?merge(o,v,x):structuredClone(x);
   });
   return merged.concat(original.filter(hidden).map(x=>structuredClone(x)));
  }
  if(original&&shown&&next&&typeof original==='object'&&typeof shown==='object'&&typeof next==='object'&&!Array.isArray(next)){
   const result=structuredClone(next);
   for(const k of Object.keys(original)){
    if(!(k in shown))result[k]=structuredClone(original[k]);
    else if(k in next)result[k]=merge(original[k],shown[k],next[k]);
   }
   return result;
  }
  return next&&typeof next==='object'?structuredClone(next):next;
 }
 const result=merge(doc.data,visible.data,proposed);result.personal.tracks=[...(result.personal.tracks||[]).filter(t=>!vaultIds.has(t.id)),...(doc.data.personal?.tracks||[]).filter(t=>vaultIds.has(t.id)).map(x=>structuredClone(x))];return result;
}
