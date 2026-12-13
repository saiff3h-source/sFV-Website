(()=>{
 'use strict';
 const escText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const panelTitle=panel=>panel.querySelector('h2,h3')?.textContent?.trim()||panel.id;
 let activePanel=null;
 function installStyles(){
  if(document.getElementById('sfvElectronicScreenStyles'))return;
  const style=document.createElement('style');style.id='sfvElectronicScreenStyles';
  style.textContent=`
   .sfv-electronic-launch{display:inline-flex;align-items:center;gap:8px;margin:0 0 14px;padding:10px 15px;border:1px solid #b89a56;border-radius:10px;background:linear-gradient(135deg,#18232b,#25343b);color:#f3d58a;font-weight:700;cursor:pointer}
   .sfv-electronic-launch:before{content:'▣';font-size:17px}
   .sfv-electronic-stats{margin:14px 0;padding:14px;border:1px solid rgba(184,154,86,.45);border-radius:12px;background:rgba(18,29,36,.72)}
   .sfv-electronic-stats h3{margin:0 0 10px;color:#f3d58a}
   .sfv-electronic-stat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px}
   .sfv-electronic-stat{padding:10px;border-radius:9px;background:rgba(255,255,255,.045)}
   .sfv-electronic-stat b{display:block;font-size:20px;color:#f3d58a}
   .sfv-electronic-screen{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.82);display:none;align-items:center;justify-content:center;padding:14px}
   .sfv-electronic-screen.is-open{display:flex}
   .sfv-electronic-window{width:min(1100px,100%);max-height:92vh;overflow:auto;background:#111b22;color:#f4f5f6;border:1px solid #a98d51;border-radius:16px;padding:16px;box-shadow:0 20px 70px #000}
   .sfv-electronic-toolbar{position:sticky;top:-16px;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0 12px;background:#111b22;border-bottom:1px solid #34434b}
   .sfv-electronic-toolbar h2{margin:0;color:#f3d58a;font-size:20px}
   .sfv-electronic-toolbar button{border:1px solid #9c8148;border-radius:8px;padding:8px 12px;background:#24333b;color:#fff}
   .sfv-electronic-copy{display:block!important;visibility:visible!important;max-height:none!important;overflow:visible!important;padding:10px 0}
   .sfv-electronic-copy .sfv-profile-tools{display:none!important}
   .sfv-electronic-copy img{max-width:100%;object-fit:contain}
   @media(max-width:600px){.sfv-electronic-screen{padding:5px}.sfv-electronic-window{max-height:96vh;padding:10px}.sfv-electronic-toolbar h2{font-size:16px}}
  `;
  document.head.appendChild(style);
 }
 function ensureScreen(){
  if(document.getElementById('sfvElectronicScreen'))return;
  const root=document.createElement('div');root.id='sfvElectronicScreen';root.className='sfv-electronic-screen';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','الشاشة الإلكترونية');
  root.innerHTML='<div class="sfv-electronic-window"><div class="sfv-electronic-toolbar"><h2 id="sfvElectronicTitle">الشاشة الإلكترونية</h2><div><button type="button" data-screen-refresh>تحديث الشاشة</button> <button type="button" data-screen-close>إغلاق</button></div></div><div id="sfvElectronicContent"></div></div>';
  root.addEventListener('click',e=>{if(e.target===root||e.target.closest('[data-screen-close]'))closeScreen();else if(e.target.closest('[data-screen-refresh]'))renderScreen()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeScreen()});
  document.body.appendChild(root);
 }
 function makeSnapshot(panel){
  const copy=panel.cloneNode(true);
  copy.className='sfv-electronic-copy';
  copy.removeAttribute('id');
  copy.querySelectorAll('.sfv-electronic-launch,.sfv-electronic-screen,script,style,button,input,select,textarea,form').forEach(n=>n.remove());
  copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
  copy.querySelectorAll('[onclick],[onerror],[onload]').forEach(n=>{n.removeAttribute('onclick');n.removeAttribute('onerror');n.removeAttribute('onload')});
  copy.querySelectorAll('[contenteditable="true"]').forEach(n=>n.removeAttribute('contenteditable'));
  copy.querySelectorAll('a').forEach(a=>{a.removeAttribute('href');a.removeAttribute('target')});
  copy.querySelectorAll('.hidden').forEach(n=>{if(n!==copy)n.remove()});
  return copy;
 }
 function renderScreen(){
  if(!activePanel)return;
  const title=panelTitle(activePanel);
  document.getElementById('sfvElectronicTitle').textContent='الشاشة الإلكترونية — '+title;
  const content=document.getElementById('sfvElectronicContent');content.replaceChildren(makeSnapshot(activePanel));
 }
 function openScreen(panel){
  if(!panel||panel.classList.contains('hidden'))return;
  activePanel=panel;ensureScreen();renderScreen();
  const root=document.getElementById('sfvElectronicScreen');root.classList.add('is-open');document.body.style.overflow='hidden';
 }
 function closeScreen(){const root=document.getElementById('sfvElectronicScreen');if(root)root.classList.remove('is-open');document.body.style.overflow='';activePanel=null}
 function addLaunchers(){
  document.querySelectorAll('main section.panel[id]').forEach(panel=>{
   if(panel.querySelector(':scope > .sfv-electronic-launch'))return;
   const btn=document.createElement('button');btn.type='button';btn.className='sfv-electronic-launch';btn.textContent='الشاشة الإلكترونية';btn.addEventListener('click',()=>openScreen(panel));
   panel.insertBefore(btn,panel.firstChild);
  });
 }
 function renderTaskStats(){
  const panel=document.getElementById('tasks'),list=document.getElementById('taskList');
  if(!panel||!list||typeof data==='undefined'||!Array.isArray(data.tasks))return;
  let box=document.getElementById('sfvElectronicTaskStats');
  if(!box){box=document.createElement('div');box.id='sfvElectronicTaskStats';box.className='sfv-electronic-stats';panel.insertBefore(box,list)}
  const tasks=data.tasks,staff=(data.staff||[]).filter(s=>s.active&&!s.terminated_at);
  const done=tasks.filter(t=>t.status==='مكتملة').length,waiting=tasks.filter(t=>t.status==='بانتظار اعتماد الإنجاز').length,cancelled=tasks.filter(t=>t.status==='ملغاة').length,open=tasks.length-done-waiting-cancelled;
  const people=staff.map(p=>{const own=tasks.filter(t=>t.assignee_id===p.id);return {...p,total:own.length,done:own.filter(t=>t.status==='مكتملة').length,waiting:own.filter(t=>t.status==='بانتظار اعتماد الإنجاز').length,open:own.filter(t=>!['مكتملة','بانتظار اعتماد الإنجاز','ملغاة'].includes(t.status)).length}}).filter(p=>p.total>0);
  box.innerHTML='<h3>ملخص توزيع المهام</h3><div class="sfv-electronic-stat-grid"><div class="sfv-electronic-stat">إجمالي المهام<b>'+tasks.length+'</b></div><div class="sfv-electronic-stat">قيد التنفيذ<b>'+open+'</b></div><div class="sfv-electronic-stat">بانتظار الاعتماد<b>'+waiting+'</b></div><div class="sfv-electronic-stat">مكتملة<b>'+done+'</b></div><div class="sfv-electronic-stat">ملغاة<b>'+cancelled+'</b></div></div><h3 style="margin-top:14px">عدد المهام لكل موظف</h3>'+(people.map(p=>'<div class="task"><b>'+escText(p.name)+'</b><p>الرتبة: '+escText(typeof roleName==='function'?roleName(p.role):p.role)+' · إجمالي المهام: <b>'+p.total+'</b></p><small>قيد التنفيذ: '+p.open+' · بانتظار الاعتماد: '+p.waiting+' · مكتملة: '+p.done+'</small></div>').join('')||'<p class="muted">لا توجد مهام مسندة للموظفين الظاهرين في هذا الحساب.</p>')+(tasks.some(t=>!t.assignee_id)?'<p class="muted">مهام غير مسندة: '+tasks.filter(t=>!t.assignee_id).length+'</p>':'');
 }
 function start(){
  installStyles();ensureScreen();addLaunchers();
  const main=document.querySelector('main')||document.body;
  new MutationObserver(()=>addLaunchers()).observe(main,{childList:true,subtree:true});
  const taskList=document.getElementById('taskList');
  if(taskList)new MutationObserver(renderTaskStats).observe(taskList,{childList:true,subtree:true});
  renderTaskStats();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 window.sfvOpenElectronicScreen=id=>openScreen(document.getElementById(id));
})();