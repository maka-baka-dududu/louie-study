export async function pendingUploads(request,env,identity,path,H){
 const verify=/^\/api\/upload-recovery\/([\w-]{1,100})$/.exec(path);if(path!=='/api/upload-recovery'&&!verify)return null;
 if(identity.role!=='edit'||!identity.privateRoute)return H.fail('请先解锁私密空间',423);
 if(request.method!=='GET')return H.fail('无效请求',405);
 if(verify){const id=verify[1],info=await(await H.stateCall(env,'/file-get',{id})).json();if(!info?.encrypted||info.deleted||info.name!==id+'.lvault'||info.mime!=='application/octet-stream')return H.fail('未找到可恢复的加密上传',404);const response=await H.drive(env,'files/'+encodeURIComponent(info.driveId)+'?fields=size,sha256Checksum,ownedByMe,parents,permissions(role)');if(!response.ok)return H.fail('暂时无法核验云端文件',502);const value=await response.json();if(!value.ownedByMe||!value.parents?.includes(env.DRIVE_ROOT_ID)||value.permissions?.some(p=>p.role!=='owner')||Number(value.size)!==info.size||value.sha256Checksum!==info.sha256)return H.fail('文件内容或私有权限已变化，未登记也未删除原文件',409);return H.json({id,size:info.size})}
 const after=new URL(request.url).searchParams.get('after')||'';if(after&&!/^file:[\w-]{1,160}$/.test(after))return H.fail('无效位置',400);
 const doc=await H.document(env,H.current);if(!doc.vault)return H.json({items:[],after:null});
 const linked=new Set(doc.vault.fileIds||[]),r=await H.stateCall(env,'/file-staged-list',{after,exclude:[...linked]});if(!r.ok)return H.fail('暂时无法检查未登记上传',502);
 const result=await r.json();return H.json({items:(result.items||[]).filter(x=>!linked.has(x.id)&&/^[\w-]{1,100}$/.test(x.id)&&Number.isSafeInteger(x.size)&&x.size>0).map(({id,size})=>({id,size})),after:result.after||null});
}
