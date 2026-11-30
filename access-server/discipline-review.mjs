import {completeTeacher,getAIKey} from './teacher.mjs';
export function reviewSummary(body){
 const s=body?.summary;if(!s||typeof s!=='object')throw Error('SUMMARY');
 const result={};for(const k of ['count7','count30','recordedDays30','intervalSamples']){if(!Number.isInteger(s[k])||s[k]<0||s[k]>500000)throw Error('SUMMARY');result[k]=s[k]}
 for(const k of ['averageGap','longestGap','sinceLast']){if(s[k]!==null&&(typeof s[k]!=='number'||!Number.isFinite(s[k])||s[k]<0||s[k]>100000))throw Error('SUMMARY');result[k]=s[k]}
 for(const k of ['discomfort','lifeImpact']){if(!['unknown','no','yes'].includes(s[k]))throw Error('SUMMARY');result[k]=s[k]}
 return result;
}
export async function disciplineReviewRoute(request,env,identity,H){
 if(identity.role!=='edit')return H.fail('仅个人模式可使用',403);if(!identity.privateRoute)return H.fail('请先解锁私密空间',423);if(request.method!=='POST')return H.fail('不支持的请求',405);
 let lease;try{const summary=reviewSummary(await H.readJSON(request,4096));lease=crypto.randomUUID();const lock=await(await H.stateCall(env,'/teacher-lock',{id:lease})).json();if(!lock.acquired)return H.fail('AI正在处理其他请求，请稍后重试',409);const key=await getAIKey(env,H);if(!key)return H.fail('请先在智能问答中配置 DeepSeek',400);
 const {answer}=await completeTeacher({key,model:'deepseek-flash',thinking:false,messages:[{role:'system',content:'你提供简短、非诊断性的性健康记录反馈。只输出JSON对象，含answer字符串，中文最多100字、一到两句。无统一正常自慰频率，不得凭次数或间隔断言健康/不健康，不鼓励禁欲挑战、羞耻或越久越健康，不声称掉肌肉、伤肾或激素耗尽。数据只是本人填写统计，不等于实际全部行为。若主观情况unknown，明确仅频率不足判断，建议关注疼痛、失控或生活影响。若discomfort=yes，建议暂停刺激恢复，持续或明显疼痛/出血应就医；若lifeImpact=yes，温和建议调整习惯，持续失控困扰可咨询专业人员。可引用一项统计。勿索要私密照片或更多身份信息，不推算未来疾病。'},{role:'user',content:JSON.stringify(summary)}]});return H.json({text:answer.slice(0,240),model:'DeepSeek',createdAt:new Date().toISOString()});
 }catch(e){return H.fail(e.message==='SUMMARY'?'统计格式无效':e.teacherStatus?e.message:'简评暂时不可用，记录已保存',e.teacherStatus||400)}finally{if(lease)await H.stateCall(env,'/teacher-unlock',{id:lease}).catch(()=>{})}
}
