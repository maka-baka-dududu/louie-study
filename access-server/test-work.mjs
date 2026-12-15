import assert from 'node:assert/strict';import fs from 'node:fs/promises';import vm from 'node:vm';import {visitorDocument,lockedOwnerDocument} from './visitor-data.mjs';
const source=await fs.readFile(new URL('../private-ui/work-ui.js',import.meta.url),'utf8'),status={textContent:''},button={disabled:false},form={querySelector:()=>button};let saved=0,closed=0;
const c={window:{LouieAccessRole:'edit'},db:{personal:{tracks:[{id:'work'}]},materials:[]},validData:()=>true,trackView:()=> 'other',projectNavItems:()=>['track','library'],personalTrackId:'work',navigationProject:'work',page:'track',labels:{},navGlyph:{},go(){},projectNavLabel:k=>k,activeNavigationPage:()=> 'track',render(){},show(){},uid:()=> 'test-note',today:()=> '2026-11-30',esc:String,closeModal(){closed++},toast(){},confirm:()=>true,structuredClone,URL,Blob,setTimeout,document:{querySelector:s=>s==='#workNoteForm'?form:status,createElement:()=>({}),head:{append(){}}},FormData:class{get(k){return {kind:'meeting',date:'2026-11-30',title:'Customer meeting',content:'Private meeting content',actions:'Follow up tomorrow'}[k]}},save:async()=>++saved>1};vm.createContext(c);vm.runInContext(source,c);
assert(c.trackView().includes('选择公司进入工作空间'));assert.deepEqual(Array.from(c.projectNavItems()),['workOverview']);c.window.workOpenCompany('cudy');assert.deepEqual(Array.from(c.projectNavItems()),['workCompanyHome','workMyClients','workCustomers','workOdm','workCatalog','workStudy','workKnowledge','workFiles','workMeetings','workTrash']);c.window.workOpenCompany('les-nanjing');assert.deepEqual(Array.from(c.projectNavItems()),['workCompanyHome','workStudy','workKnowledge','workFiles','workMeetings','workTrash']);c.window.workOpenCompany('');c.window.workNoteForm(undefined,'meeting');await form.onsubmit({preventDefault(){},target:form});assert(!c.db.personal.workSpace,'failed save rolls back');assert.equal(closed,0);await form.onsubmit({preventDefault(){},target:form});assert.equal(c.db.personal.workSpace.notes.length,1);assert.equal(closed,1);assert(c.validData(c.db));await c.window.archiveWorkNote('test-note',true);assert(c.db.personal.workSpace.notes[0].archived);await c.window.archiveWorkNote('test-note',false);assert(!c.db.personal.workSpace.notes[0].archived);const prior=JSON.stringify(c.db);c.window.LouieAccessRole='read';await c.window.archiveWorkNote('test-note',true);assert.equal(JSON.stringify(c.db),prior);
const doc={data:{materials:[{id:'doc',trackId:'work',fileId:'private-work-file'},{id:'alias',trackId:'exam',fileId:'alias-file'}],personal:{tracks:[{id:'work',subjects:['工作学习']}],workSpace:{notes:[{content:'secret'}]}}},files:{'private-work-file':{driveId:'same-drive'},'alias-file':{driveId:'same-drive'}}};const guest=visitorDocument(doc);assert(!guest.data.personal.workSpace);assert.equal(guest.data.personal.tracks.length,0);assert.equal(guest.data.materials.length,0);assert.equal(Object.keys(guest.files).length,0);assert(lockedOwnerDocument(doc).data.personal.workSpace);console.log('Work: record save/rollback/retry, archive/restore, read-only mutation guard, visitor record/file/alias filtering, owner access passed');
// Company filtering, legacy notes and explicit reassignment are independent of record type.
c.window.LouieAccessRole='edit';const base=c.db.personal.workSpace.notes[0];c.db.personal.workSpace.notes=[{...base,id:'legacy',title:'Legacy unclassified'},{...base,id:'les-note',title:'Les meeting',companyId:'les-nanjing'},{...base,id:'cudy-note',title:'Cudy meeting',companyId:'cudy'}];c.window.workTab('meeting');c.window.workCompany('cudy');assert(c.trackView().includes('Cudy meeting'));assert(!c.trackView().includes('Les meeting'));assert(!c.trackView().includes('Legacy unclassified'));c.window.workCompany('_unassigned');assert(c.trackView().includes('Legacy unclassified'));assert(!c.trackView().includes('Cudy meeting'));c.window.workCompany('all');assert(c.trackView().includes('Les meeting'));assert(c.validData(c.db));const bad=structuredClone(c.db);bad.personal.workSpace.notes[0].companyId='unknown';assert(!c.validData(bad));
let puts=0,attempts=0,n=0;const file={size:64,type:'application/pdf',name:'meeting.pdf'};form.elements={file:{disabled:false}};c.uid=()=> 'file-test-'+(++n);c.document.querySelector=s=>s==='#workFileForm'?form:status;c.FormData=class{get(k){return {companyId:'cudy',title:'Cudy document',note:'Important',file}[k]}};c.fileOp=async(mode,id,value)=>{assert.equal(mode,'put');assert.equal(value,file);puts++};c.save=async()=>++attempts>1;c.window.workFileForm();await form.onsubmit({preventDefault(){},target:form});assert.equal(c.db.materials.length,0,'failed metadata save rolls back material');assert.equal(puts,1);await form.onsubmit({preventDefault(){},target:form});assert.equal(puts,1,'retry reuses staged uploaded bytes');assert.equal(c.db.materials.length,1);assert.equal(c.db.materials[0].companyId,'cudy');assert.equal(c.db.materials[0].fileName,'meeting.pdf');
c.FormData=class{get(k){return {companyId:'les-nanjing',title:'Renamed',note:'Moved'}[k]}};c.window.workFileForm(c.db.materials[0].id);await form.onsubmit({preventDefault(){},target:form});assert.equal(puts,1,'reclassification never replaces original file');assert.equal(c.db.materials[0].companyId,'les-nanjing');assert.equal(c.db.materials[0].fileName,'meeting.pdf');console.log('Companies: filter by company/unclassified, legacy compatibility, invalid ID rejection, staged upload retry and file reclassification without content change passed');
// Self-service experience editing keeps stable IDs and rolls back a failed save.
let companySaves=0;c.document.querySelector=s=>s==='#workCompanyForm'?form:status;c.uid=()=> 'experience-test';c.FormData=class{get(k){return {name:'New workplace',role:'任职',position:'Engineer',startMonth:'2030-01',endMonth:''}[k]}};c.save=async()=>++companySaves>1;const notesBefore=JSON.stringify(c.db.personal.workSpace.notes),filesBefore=JSON.stringify(c.db.materials);c.window.workCompanyForm();await form.onsubmit({preventDefault(){},target:form});assert(!c.db.personal.workSpace.companies,'failed experience save rolls back');await form.onsubmit({preventDefault(){},target:form});assert.equal(c.db.personal.workSpace.companies[0].name,'New workplace');assert(c.validData(c.db));assert(c.trackView().includes('New workplace'));assert.equal(JSON.stringify(c.db.personal.workSpace.notes),notesBefore);assert.equal(JSON.stringify(c.db.materials),filesBefore);
c.FormData=class{get(k){return {name:'Renamed workplace',role:'实习',position:'Intern',startMonth:'2030-01',endMonth:'2030-03'}[k]}};c.window.workCompanyForm('experience-test');await form.onsubmit({preventDefault(){},target:form});assert.equal(c.db.personal.workSpace.companies.length,1);assert.equal(c.db.personal.workSpace.companies[0].id,'experience-test');assert.equal(c.db.personal.workSpace.companies[0].name,'Renamed workplace');
const imported=structuredClone(c.db);imported.personal.workSpace.companies.push({id:'imported-company',name:'Imported',startMonth:'2031-01',endMonth:'',role:'任职'});imported.personal.workSpace.notes[0].companyId='imported-company';assert(c.validData(imported),'validation resolves company references within the candidate backup, not only the current page');const inverted=structuredClone(imported);inverted.personal.workSpace.companies[0].endMonth='2029-01';assert(!c.validData(inverted));c.window.LouieAccessRole='read';const beforeReadonly=JSON.stringify(c.db);c.window.workCompanyForm();assert.equal(JSON.stringify(c.db),beforeReadonly);console.log('Experience editor: add/edit, failure rollback and retry, stable IDs, candidate-backup references, invalid dates and visitor guard passed');
c.window.LouieAccessRole='edit';const beforeNavigation=JSON.stringify(c.db);c.go('workFiles');assert.equal(c.activeNavigationPage(),'workFiles');assert(c.trackView().includes('work-filter-row'));assert(!c.trackView().includes('aria-label="工作栏目"'),'duplicate content tabs are removed');c.go('workMeetings');assert.equal(c.activeNavigationPage(),'workMeetings');assert.equal(c.projectNavLabel('workMeetings'),'会议记录');assert.equal(JSON.stringify(c.db),beforeNavigation,'sidebar navigation never mutates saved records');console.log('Work sidebar: project entries including unified trash, active section, retained company filter, no duplicate tabs and no data writes passed');

// One unified trash view spans record categories without touching saved content.
c.window.workCompany('all');const existing=c.db.personal.workSpace.notes[0];c.db.personal.workSpace.notes.push({...existing,id:'archived-study',kind:'study',title:'Archived study',archived:true},{...existing,id:'archived-reflection',kind:'reflection',title:'Archived reflection',archived:true});c.go('workStudy');assert(!c.trackView().includes('<summary>回收站</summary>'));assert(!c.trackView().includes('Archived study'));c.go('workTrash');assert.equal(c.activeNavigationPage(),'workTrash');assert(c.trackView().includes('Archived study')&&c.trackView().includes('Archived reflection'));assert(!c.trackView().includes('workNoteForm(undefined'));c.window.workSearch('Archived reflection');assert(status.innerHTML.includes('Archived reflection')&&!status.innerHTML.includes('Archived study'));await c.window.archiveWorkNote('archived-study',false);c.window.workSearch('');assert(!c.trackView().includes('Archived study'));c.go('workStudy');c.window.workOpenNotebook('_unfiled');assert(c.trackView().includes('Archived study'));assert(c.trackView().includes('work-filter-row')&&!c.trackView().includes('class="card work-search"'));console.log('Unified trash: cross-category list, search, restore to original section and combined filter bar passed');

// Notebook creation is transactional; old notes stay unfiled until explicitly moved.
c.window.workCompany('all');c.go('workStudy');let bookSaves=0;c.document.querySelector=s=>['#workNotebookForm','#workNoteForm'].includes(s)?form:status;c.uid=()=> 'book-mtk';c.FormData=class{get(k){return {title:'MTK'}[k]}};c.save=async()=>++bookSaves>1;c.window.workNotebookForm();await form.onsubmit({preventDefault(){},target:form});assert(!c.db.personal.workSpace.notebooks);await form.onsubmit({preventDefault(){},target:form});assert.equal(c.db.personal.workSpace.notebooks[0].title,'MTK');assert(c.trackView().includes('<h2>MTK</h2>'));c.FormData=class{get(k){return {title:'MTK chips'}[k]}};c.window.workNotebookForm('book-mtk');await form.onsubmit({preventDefault(){},target:form});assert.equal(c.db.personal.workSpace.notebooks[0].id,'book-mtk');c.FormData=class{get(k){return {kind:'study',companyId:'cudy',notebookId:'book-mtk',title:'Chip platform',date:'2026-11-30',content:'Network architecture',actions:''}[k]}};c.window.workNoteForm('archived-study');await form.onsubmit({preventDefault(){},target:form});assert(c.validData(c.db));assert(c.trackView().includes('Chip platform'));c.window.workOpenNotebook('');assert(c.trackView().includes('MTK chips')&&!c.trackView().includes('Chip platform'));c.window.workSearch('architecture');assert(status.innerHTML.includes('MTK chips'));const invalidBook=structuredClone(c.db);invalidBook.personal.workSpace.notes[0].notebookId='missing';assert(!c.validData(invalidBook));const invalidTitle=structuredClone(c.db);invalidTitle.personal.workSpace.notebooks[0].title='';assert(!c.validData(invalidTitle));c.window.LouieAccessRole='read';const bookBefore=JSON.stringify(c.db);c.window.workNotebookForm();assert.equal(JSON.stringify(c.db),bookBefore);console.log('Notebooks: creation rollback/retry, rename stable ID, legacy note assignment, content search and validation passed');

c.window.LouieAccessRole='edit';
c.go('workOverview');
assert(c.trackView().includes("workOpenCompany('cudy')"));
c.window.workOpenCompany('cudy');
for(const key of ['workCustomers','workStudy','workKnowledge','workFiles','workMeetings','workTrash'])assert(c.trackView().includes("go('"+key+"')"));
c.go('workCustomers');
assert.equal(c.activeNavigationPage(),'workCustomers');
const editor={querySelector:selector=>selector==='[type=submit]'?button:status};
c.document.querySelector=selector=>selector==='#workCustomerEditor'?editor:null;
let customerFields={name:'Test Distributor',country:'Singapore',contact:'Alex',stage:'新询盘',website:'https://example.com',followUp:'2026-12-05'};
c.FormData=class{get(key){return customerFields[key]}};
c.uid=()=> 'test-customer';
let customerSaves=0;
c.save=async()=>++customerSaves>1;
c.window.workCustomerForm();
await editor.onsubmit({preventDefault(){}});
assert(!c.db.personal.workSpace.customers,'failed save rolls back a new customer');
await editor.onsubmit({preventDefault(){}});
assert.equal(c.db.personal.workSpace.customers.length,1);
assert(c.trackView().includes('Test Distributor'));
c.uid=()=> 'test-inquiry';
customerFields={date:'2026-12-03',kind:'客户来信',subject:'Router inquiry',summary:'Asked about a sample',source:'https://example.com/mail',body:'Original message'};
c.window.workContactForm();
await editor.onsubmit({preventDefault(){}});
assert(c.trackView().includes('Router inquiry'));
assert(c.validData(c.db));
const badCustomer=structuredClone(c.db);
badCustomer.personal.workSpace.customers[0].history[0].source='javascript:alert(1)';
assert(!c.validData(badCustomer));
c.window.workOpenCustomer();
c.window.workSearch('Singapore');
assert(c.trackView().includes('Test Distributor'));
c.window.workSearch('Japan');
assert(!c.trackView().includes('Test Distributor'));
assert(!visitorDocument({data:c.db,files:{}}).data.personal.workSpace);
console.log('PASS: overview entrances, customer save rollback, inquiry timeline, country search, safe links and visitor data isolation.');

// The AI workflow only archives after confirmation, and a repeat cannot add a second record.
c.window.workSearch('');
let modalHTML='';
c.show=html=>{modalHTML=html};
const inquiryButton={disabled:false},inquiryStatus={textContent:''};
const destination={value:'deepseek'},exportButton={after(link){this.link=link}};
const controls={
 '[type=submit]':inquiryButton,'[role=status]':inquiryStatus,
 '[data-ai-destination]':destination,'[data-ai-export]':exportButton,'[data-ai-note]':{}
};
const inquiryForm={isConnected:true,closest:()=>({open:true}),querySelector:key=>controls[key]??null};
c.document.querySelector=key=>key==='#workInquiryEditor'?inquiryForm:null;
const fingerprint='a'.repeat(64);
const aiDraft={name:'Example Dist',contact:'Alex',country:'Singapore',email:'alex@example.com',
 background:'Distributor',subject:'Sample request',answer:'Asked for two samples',nextStep:'Confirm model',kind:'客户来信',date:''};
const body='Sample inquiry text';
let requests=0;
c.fetch=async(url,options)=>{
 requests++;
 assert.equal(url,'/api/work/inquiry-assist');
 assert.deepEqual(JSON.parse(options.body),{mail:body,allowDeepSeek:true});
 return Response.json({draft:aiDraft,fingerprint});
};
let inquiryFields={mail:body};
c.FormData=class{get(key){return inquiryFields[key]}has(key){return Object.hasOwn(inquiryFields,key)}};
let id=0;
c.uid=()=> 'generated-'+(++id);
const customersBefore=c.db.personal.workSpace.customers.length;
c.window.workInquiryForm();
assert(modalHTML.includes('data-ai-destination'));
assert(modalHTML.includes('data-ai-export'));
destination.value='chatgpt';
destination.onchange();
assert(inquiryButton.hidden && !exportButton.hidden && !exportButton.link.hidden);
await inquiryForm.onsubmit({preventDefault(){}});
assert.equal(requests,0,'ChatGPT mode must not submit to DeepSeek');
destination.value='deepseek';
destination.onchange();
assert(!inquiryButton.hidden && exportButton.hidden && exportButton.link.hidden);
await inquiryForm.onsubmit({preventDefault(){}});
assert(modalHTML.includes('Asked for two samples'));
assert.equal(c.db.personal.workSpace.customers.length,customersBefore,'draft does not write');
inquiryFields={target:'test-customer'};
await inquiryForm.onsubmit({preventDefault(){}});
const importedHistory=c.db.personal.workSpace.customers.find(row=>row.id==='test-customer').history;
assert(importedHistory.some(entry=>entry.inquiryFingerprint===fingerprint&&entry.body===''&&entry.summary.includes('Asked for two samples')));
assert.equal(c.db.personal.workSpace.customers.length,customersBefore);
assert.equal(requests,1);
await inquiryForm.onsubmit({preventDefault(){}});
assert.equal(inquiryStatus.textContent,'这份邮件已归档。');
assert(c.validData(c.db));
console.log('PASS: AI preview, explicit confirmation, existing customer routing, no original body persisted and duplicate rejection.');

c.window.LouieAccessRole='edit';
c.db.personal.workSpace.knowledgeCards=[{id:'card-fw',term:'FW',definition:'Firmware',usage:'确认设备版本',example:'更新后核对版本',companyId:'cudy',noteId:''}];
c.window.workOpenCompany('');c.window.workTab('knowledgeCards');
assert(c.trackView().includes('Firmware')&&c.trackView().includes('更新后核对版本'));
assert(c.validData(c.db));
const invalidCard=structuredClone(c.db);invalidCard.personal.workSpace.knowledgeCards[0].definition='';
assert(!c.validData(invalidCard));
assert(!visitorDocument({data:c.db,files:{}}).data.personal.workSpace);
console.log('Knowledge cards render, validate and remain owner-only.');
