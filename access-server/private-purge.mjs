// Deletes only a detached, registered encrypted attachment after an explicit confirmation.
export async function privatePurge(request,env,identity,fileId,H){
 if(identity.role!=='edit'||!identity.privateRoute)return H.fail('请先解锁私密空间',403);
 if(request.method!=='POST')return H.fail('无效请求',405);
 if(!/^[\w-]{1,100}$/.test(fileId))return H.fail('文件信息无效');
 const body=await H.readJSON(request,1024);if(body.confirm!=='permanently-delete')return H.fail('请确认永久删除');
 const leaseId=crypto.randomUUID(),lease=await(await H.stateCall(env,'/file-purge-begin',{id:leaseId})).json();
 if(!lease.acquired)return H.fail('正在保存或整理资料，请稍后重试',409);
 try{
  const doc=await H.document(env,lease.head);
  if(!doc.vault)return H.fail('仅支持已加密的私密附件',409);
  if(doc.vault.fileIds?.includes(fileId)||doc.vault.files?.[fileId]||doc.files?.[fileId]||doc.data.materials?.some(m=>m.fileId===fileId))return H.fail('文件仍有关联，请先保存删除状态',409);
  const info=await(await H.stateCall(env,'/file-get',{id:fileId})).json();
  if(!info?.encrypted||info.name!==fileId+'.lvault'||info.mime!=='application/octet-stream'||!/^[\w-]{1,160}$/.test(info.driveId))return H.fail('无法核实私密文件，未执行删除',409);
  if(info.deleted)return H.json({removed:true});
  const response=await H.drive(env,'files/'+encodeURIComponent(info.driveId)+'?fields=id,name,mimeType,parents,ownedByMe,permissions(role),sha256Checksum');
  if(response.status===404&&!info.purgeVerified)return H.fail('原文件无法核实，未确认永久删除',409);
  if(response.status!==404){
   if(!response.ok)return H.fail('文件核验失败，尚未删除',502);
   const meta=await response.json();
   if(meta.id!==info.driveId||!meta.ownedByMe||!meta.parents?.includes(env.DRIVE_ROOT_ID)||meta.permissions?.some(p=>p.role!=='owner')||meta.name!==info.name||meta.mimeType!==info.mime||meta.sha256Checksum!==info.sha256)return H.fail('文件归属或内容不一致，未执行删除',409);
   if(Date.now()>lease.until-35000)return H.fail('核验用时较长，请重新尝试删除',409);
   const verified=await H.stateCall(env,'/file-purge-verified',{id:leaseId,fileId});if(!verified.ok)return H.fail('删除状态已过期，请重试',409);
   const result=await H.drive(env,'files/'+encodeURIComponent(info.driveId),{method:'DELETE',signal:AbortSignal.timeout(30000)});
   if(!result.ok&&result.status!==404)return H.fail('云端文件尚未删除，请重试',502);
  }
  const marked=await H.stateCall(env,'/file-purge-done',{id:leaseId,fileId});if(!marked.ok)return H.fail('删除确认未保存，请重试',409);
  return H.json({removed:true});
 }finally{await H.stateCall(env,'/file-purge-end',{id:leaseId})}
}
