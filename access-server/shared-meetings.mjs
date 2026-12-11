import {canReadTeamRepo} from './team-attachment.mjs';
const origin='https://maka-baka-dududu.github.io';
const cors={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'private, no-store'};
const prefix='odm-minute:';
export async function sharedStorage(body,storage,json){
 if(body.op==='list'){
  const entries=await storage.list({prefix});
  return json({meetings:[...entries.values()].sort((a,b)=>b.date.localeCompare(a.date)||b.published.localeCompare(a.published))});
 }
 if(typeof body.id!=='string'||!/^[-\w]{1,100}$/.test(body.id))return json({error:'会议编号无效'},400);
 const key=prefix+body.id;
 if(body.op==='remove'){await storage.delete(key);return json({ok:true})}
 const {id,title,date,content,actions}=body;
 if(body.op!=='publish'||typeof title!=='string'||!title.trim()||title.length>160||typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||typeof content!=='string'||!content.trim()||content.length>30000||typeof actions!=='string'||actions.length>5000)return json({error:'请先填写会议标题、日期和正文'},400);
 const copy={id,title,date,content,actions,published:new Date().toISOString()};
 if(new TextEncoder().encode(JSON.stringify(copy)).length>120000)return json({error:'会议记录过长，请精简后分享'},400);
 await storage.put(key,copy);
 return json({ok:true});
}
export async function manageMeetings(request,identity,env,{fail,stateCall,readJSON}){
 if(identity.role!=='edit')return fail('仅个人模式可管理分享',403);
 if(request.method==='GET')return stateCall(env,'/shared-minutes',{op:'list'});
 if(request.method!=='POST')return fail('仅支持查看或提交',405);
 const body=await readJSON(request,250000).catch(()=>null);
 if(!body?.confirmed||body.confirmed!==true||!['remove','publish'].includes(body.op))return fail('请确认分享操作',400);
 return stateCall(env,'/shared-minutes',body);
}
export async function teamMeetings(request,env,{stateCall,json}){
 if(request.headers.get('Origin')!==origin)return json({error:'来源不可用'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Headers':'Authorization','Access-Control-Allow-Methods':'GET, OPTIONS'}});
 if(request.method!=='GET')return json({error:'此入口仅供查看'},405,cors);
 try{
  if(!await canReadTeamRepo(request.headers.get('Authorization')))return json({error:'请重新登录团队工作台'},403,cors);
  const result=await stateCall(env,'/shared-minutes',{op:'list'});
  if(result.ok)return json(await result.json(),200,cors);
 }catch{}
 return json({error:'会议记录暂时无法读取'},503,cors);
}
