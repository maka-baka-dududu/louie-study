// Cache only encrypted-file metadata for an immutable snapshot, never file bodies or keys.
export function privateFileIndexCache({ttl=60000,max=2,now=Date.now}={}){
 const entries=new Map();
 return async function get(scope,reference,load){
  const key=JSON.stringify([scope,reference.driveId,reference.revision]);
  for(const [k,e] of entries)if(e.until<=now())entries.delete(k);
  let entry=entries.get(key);
  if(!entry){
   while(entries.size>=max)entries.delete(entries.keys().next().value);
   entry={until:now()+ttl,promise:null};
   entry.promise=Promise.resolve().then(load).then(doc=>Object.fromEntries(Object.entries(doc.vault?.files||{}).filter(([,v])=>v?.encrypted===true).map(([id,v])=>[id,{driveId:v.driveId,size:v.size,mime:v.mime,name:v.name,encrypted:true}]))).catch(e=>{if(entries.get(key)===entry)entries.delete(key);throw e});
   entries.set(key,entry);
  }
  return entry.promise;
 };
}
