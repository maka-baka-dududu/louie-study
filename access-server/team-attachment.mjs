import {b64,unb64} from './auth.mjs';

const teamOrigin='https://maka-baka-dududu.github.io';
const teamRepo='https://api.github.com/repos/maka-baka-dududu/cudy-work-data';
const encode=new TextEncoder();
const decode=new TextDecoder();
const idOK=id=>typeof id==='string'&&/^[\w-]{1,160}$/.test(id);
const cors={'Access-Control-Allow-Origin':teamOrigin,'Vary':'Origin'};
const security={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{...security,...headers}});

function attachment(doc,{customerId,mailId,fileId}){
 const customer=doc.data.personal?.workSpace?.customers?.find(row=>row.id===customerId&&!row.archived);
 const mail=customer?.history?.find(row=>row.id===mailId&&!row.archived);
 if(!mail?.attachments?.some(file=>file.fileId===fileId))return null;
 const material=doc.data.materials?.find(row=>row.fileId===fileId&&row.trackId==='work'&&row.companyId==='cudy'&&!row.archived);
 const info=Object.hasOwn(doc.files,fileId)?doc.files[fileId]:null;
 if(!material||!info||info.encrypted||info.deleted||doc.vault?.blockedPlainFileIds?.includes(fileId)||!idOK(info.driveId))return null;
 return info;
}

async function key(env,usage){
 if(typeof env.SESSION_SECRET!=='string'||env.SESSION_SECRET.length<32)throw Error('Missing signing key');
 return crypto.subtle.importKey('raw',encode.encode(env.SESSION_SECRET),{name:'HMAC',hash:'SHA-256'},false,[usage]);
}

const signedMessage=payload=>encode.encode('team-mail-attachment/v1:'+payload);
async function issueTicket(ids,env){
 const payload=b64(encode.encode(JSON.stringify({...ids,exp:Date.now()+90_000})));
 const signature=await crypto.subtle.sign('HMAC',await key(env,'sign'),signedMessage(payload));
 return payload+'.'+b64(signature);
}

async function verifyTicket(ticket,env){
 if(!ticket||ticket.length>1200)return null;
 try{
  const [payload,signature,extra]=ticket.split('.');
  if(extra!==undefined||!signature||!await crypto.subtle.verify('HMAC',await key(env,'verify'),unb64(signature),signedMessage(payload)))return null;
  const ids=JSON.parse(decode.decode(unb64(payload)));
  return ids.exp>Date.now()&&[ids.customerId,ids.mailId,ids.fileId].every(idOK)?ids:null;
 }catch{return null}
}

export async function canReadTeamRepo(bearer){
 const matched=/^Bearer (?:github_pat_|gh[op]_)[A-Za-z0-9_]{10,240}$/.test(bearer||'');
 if(!matched)return false;
 const options={redirect:'manual',headers:{Authorization:bearer,Accept:'application/vnd.github+json','User-Agent':'Cudy-Work-Attachments','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(8000)};
 const [repo,content]=await Promise.all([fetch(teamRepo,options),fetch(teamRepo+'/contents/data.json',{...options,method:'HEAD'})]);
 if(!repo.ok||!content.ok){await repo.body?.cancel();return false}
 return (await repo.json()).private===true;
}

export async function teamAttachmentRoute(request,env,{head,document,drive,readJSON}){
 const url=new URL(request.url);
 if(url.pathname==='/api/team-mail-attachments/ticket'){
  if(request.headers.get('Origin')!==teamOrigin)return json({error:'来源不可用'},403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'}});
  if(request.method!=='POST')return json({error:'请求方法不可用'},405,cors);
  try{
   const body=await readJSON(request,2048).catch(()=>null);
   if(![body?.customerId,body?.mailId,body?.fileId].every(idOK))return json({error:'附件信息无效'},400,cors);
   if(!await canReadTeamRepo(request.headers.get('Authorization')))return json({error:'团队登录凭证已失效或无权限，请重新登录工作台。'},403,cors);
   const ids={customerId:body.customerId,mailId:body.mailId,fileId:body.fileId};
   if(!attachment(await document(env,await head(env)),ids))return json({error:'附件已移除或尚未归档到小站。'},404,cors);
   return json({downloadPath:'/team-mail-attachment?ticket='+await issueTicket(ids,env)},200,cors);
  }catch{return json({error:'暂时无法验证团队权限或读取附件，请稍后重试。'},503,cors)}
 }
 if(url.pathname!=='/team-mail-attachment')return null;
 if(request.method!=='GET')return json({error:'请求方法不可用'},405);
 const ids=await verifyTicket(url.searchParams.get('ticket'),env);
 if(!ids)return json({error:'下载链接已失效，请回工作台重新点击。'},403);
 const info=attachment(await document(env,await head(env)),ids);
 if(!info)return json({error:'附件已移除或尚未归档到小站。'},404);
 const file=await drive(env,'files/'+encodeURIComponent(info.driveId)+'?alt=media');
 if(!file.ok){await file.body?.cancel();return json({error:'云盘暂时无法读取附件。'},502)}
 const name=String(info.name||'附件').toWellFormed();
 const encoded=encodeURIComponent(name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16));
 return new Response(file.body,{headers:{...security,'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename="attachment"; filename*=UTF-8''${encoded}`,'Content-Security-Policy':"sandbox; default-src 'none'"}});
}
