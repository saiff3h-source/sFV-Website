(()=> {
 'use strict';
 const escText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const panelTitle=panel=>panel.querySelector('h2,h3')?.textContent?.trim()||panel.id||'القسم';
 let activePanel=null,activeView='home',metricSources={};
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
   .sfv-electronic-screen{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.86);display:none;align-items:center;justify-content:center;padding:14px}
   .sfv-electronic-screen.is-open{display:flex}
   .sfv-electronic-window{width:min(1400px,100%);height:min(96vh,900px);overflow:auto;background:#101a22;color:#f4f5f6;border:1px solid #a98d51;border-radius:18px;padding:16px;box-shadow:0 20px 70px #000}
   .sfv-electronic-toolbar{position:sticky;top:-16px;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0 12px;background:#101a22;border-bottom:1px solid #34434b}
   .sfv-electronic-toolbar h2{margin:0;color:#f3d58a;font-size:20px}
   .sfv-electronic-toolbar button,.sfv-screen-nav button{border:1px solid #9c8148;border-radius:9px;padding:9px 13px;background:#24333b;color:#fff;cursor:pointer}
   .sfv-screen-nav{display:flex;gap:8px;flex-wrap:wrap;padding:12px 0}
   .sfv-screen-nav button[aria-current="page"]{background:#b89a56;color:#111;font-weight:800}
   .sfv-electronic-screen{padding:0}
   .sfv-electronic-window{width:min(1080px,92vw);height:min(82vh,720px);max-width:1080px;border-radius:16px;padding:12px 16px}
   .sfv-screen-home{grid-template-columns:minmax(230px,.75fr) minmax(0,1.8fr);min-height:calc(100dvh - 130px)}
   .sfv-metric-board{margin:14px 0;padding:16px;border:1px solid #b89a5666;border-radius:16px;background:linear-gradient(145deg,#172630,#101820)}
   .sfv-metric-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;color:#f3d58a;font-weight:800}
   .sfv-metric-heading small{font-size:11px;color:#aebdc5;font-weight:400}
   .sfv-metric-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
   .sfv-metric-card{position:relative;overflow:hidden;min-height:105px;padding:13px;border:1px solid #47606c;border-radius:12px;background:linear-gradient(145deg,#223844,#15232c)}
   .sfv-metric-card small{display:block;color:#c1cdd2;font-size:12px}
   .sfv-metric-card b{display:block;margin-top:8px;color:#f4d58c;font-size:22px;overflow-wrap:anywhere}
   .sfv-metric-icon{float:left;color:#e5c477;font-size:20px}

   .sfv-metric-card{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;min-height:132px;perspective:600px}
   .sfv-metric-shape{width:70px;height:70px;display:grid;place-items:center;position:relative;transform-style:preserve-3d;animation:sfvMetricFloat 4.8s ease-in-out infinite}
   .sfv-metric-shape:before{content:'';position:absolute;inset:6px;border:1px solid #f0d58e;background:linear-gradient(145deg,#d6b66b55,#2b829066);box-shadow:inset 0 0 18px #d6b66b33,0 0 20px #d6b66b22}
   .sfv-metric-shape span{position:relative;z-index:1;max-width:64px;color:#fff1c7;font-size:13px;font-weight:900;overflow-wrap:anywhere;text-shadow:0 2px 8px #000}
   .sfv-metric-sphere .sfv-metric-shape:before{border-radius:50%;transform:rotateY(25deg) rotateX(25deg)}
   .sfv-metric-cube .sfv-metric-shape:before{transform:rotateX(28deg) rotateY(38deg)}
   .sfv-metric-diamond .sfv-metric-shape:before{transform:rotate(45deg) scale(.82);border-radius:8px}
   .sfv-metric-prism .sfv-metric-shape:before{clip-path:polygon(50% 0,100% 100%,0 100%);border-radius:8px}
   .sfv-metric-ring .sfv-metric-shape:before{border-radius:50%;border-width:8px;background:transparent;box-shadow:0 0 16px #d6b66b66}
   .sfv-metric-card small{font-weight:700;color:#f1dfb5}
   @keyframes sfvMetricFloat{0%,100%{transform:translateY(0) rotateY(-8deg)}50%{transform:translateY(-7px) rotateY(12deg)}}
   @media(prefers-reduced-motion:reduce){.sfv-metric-shape{animation:none!important}}
   @media(max-width:700px){.sfv-electronic-window{padding:8px}.sfv-screen-home{grid-template-columns:minmax(155px,.7fr) minmax(0,1.3fr);min-height:calc(100dvh - 110px);gap:8px}.sfv-screen-stage{min-height:300px;grid-row:auto}.sfv-screen-identity{grid-row:auto;padding:10px}.sfv-screen-identity img{width:70px;height:70px}.sfv-screen-identity h2{font-size:18px}.sfv-metric-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sfv-metric-card{min-height:82px;padding:9px}.sfv-metric-card b{font-size:17px}.sfv-screen-nav{flex-wrap:nowrap;overflow-x:auto}.sfv-screen-nav button{white-space:nowrap}}
   .sfv-screen-home{text-align:center;padding:18px 12px 12px;display:grid;grid-template-columns:minmax(220px,.85fr) minmax(0,1.7fr);align-items:center;gap:18px;direction:rtl;min-height: min(66vh,620px)}
   .sfv-screen-identity{padding:18px;border:1px solid rgba(197,164,93,.45);border-radius:18px;background:linear-gradient(145deg,#1b2b35,#111a22);box-shadow:0 12px 34px #0007}
   .sfv-screen-stage{position:relative;min-height:390px;overflow:hidden;border:1px solid rgba(197,164,93,.4);border-radius:20px;background:radial-gradient(ellipse at 50% 45%,#294553 0%,#15252f 45%,#0c141b 100%);perspective:900px;isolation:isolate}
   .sfv-screen-stage:before,.sfv-screen-stage:after{content:'';position:absolute;inset:12% 18%;border:1px solid rgba(207,177,111,.22);border-radius:50%;transform:rotateX(68deg) rotateZ(-18deg);animation:sfvOrbit 16s linear infinite;pointer-events:none}
   .sfv-screen-stage:after{inset:20% 10%;transform:rotateX(72deg) rotateZ(35deg);animation-duration:22s;animation-direction:reverse}
   .sfv-3d-object{position:absolute;left:50%;top:44%;transform-style:preserve-3d;filter:drop-shadow(0 20px 20px #0008)}
   .sfv-3d-cube{width:112px;height:112px;margin:-56px;animation:sfvCube 12s linear infinite}
   .sfv-3d-cube i{position:absolute;inset:0;border:1px solid #f2d28a;background:linear-gradient(135deg,#d1a64e55,#2b829066);box-shadow:inset 0 0 24px #d6b56a33}
   .sfv-3d-cube i:nth-child(1){transform:translateZ(56px)}.sfv-3d-cube i:nth-child(2){transform:rotateY(180deg) translateZ(56px)}.sfv-3d-cube i:nth-child(3){transform:rotateY(90deg) translateZ(56px)}.sfv-3d-cube i:nth-child(4){transform:rotateY(-90deg) translateZ(56px)}.sfv-3d-cube i:nth-child(5){transform:rotateX(90deg) translateZ(56px)}.sfv-3d-cube i:nth-child(6){transform:rotateX(-90deg) translateZ(56px)}
   .sfv-3d-ring{width:230px;height:230px;margin:-115px;border:2px solid #d4b46e99;border-radius:50%;transform:rotateX(68deg) rotateY(-12deg);animation:sfvRing 10s linear infinite}
   .sfv-3d-ring.ring-two{width:290px;height:290px;margin:-145px;border-color:#65b8c477;transform:rotateY(72deg) rotateX(18deg);animation-duration:15s;animation-direction:reverse}
   .sfv-3d-orb{width:24px;height:24px;margin:-12px;border-radius:50%;background:radial-gradient(circle at 30% 25%,#fff2bf,#d0a64f 38%,#805b20 78%);box-shadow:0 0 32px #d6b56a99;animation:sfvFloat 4s ease-in-out infinite}
   .sfv-scene-caption{position:absolute;bottom:14px;right:16px;left:16px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;color:#e8d6aa;font-size:12px}
   .sfv-scene-caption span{padding:7px 10px;border:1px solid #b89a5655;border-radius:20px;background:#0b151dcc}
   @keyframes sfvCube{0%{transform:rotateX(-20deg) rotateY(0) rotateZ(0)}100%{transform:rotateX(340deg) rotateY(360deg) rotateZ(180deg)}}
   @keyframes sfvRing{0%{rotate:0deg}100%{rotate:360deg}}
   @keyframes sfvOrbit{0%{rotate:0deg}100%{rotate:360deg}}
   @keyframes sfvFloat{0%,100%{translate:0 -16px}50%{translate:0 18px}}
   @media(prefers-reduced-motion:reduce){.sfv-3d-cube,.sfv-3d-ring,.sfv-screen-stage:before,.sfv-screen-stage:after,.sfv-3d-orb{animation:none!important}}
   @media(max-width:700px){.sfv-screen-home{grid-template-columns:minmax(135px,.7fr) minmax(0,1.3fr);gap:8px;min-height:calc(100dvh - 110px)}.sfv-screen-stage{min-height:260px;grid-row:auto}.sfv-screen-identity{grid-row:auto;padding:9px}.sfv-screen-identity img{width:66px;height:66px}.sfv-screen-identity h2{font-size:17px}.sfv-3d-ring{width:180px;height:180px;margin:-90px}.sfv-3d-ring.ring-two{width:230px;height:230px;margin:-115px}.sfv-metric-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sfv-screen-nav{flex-wrap:nowrap;overflow-x:auto}.sfv-screen-nav button{white-space:nowrap}}
   .sfv-screen-identity img{width:112px;height:112px;border-radius:50%;object-fit:cover;border:3px solid #c5a45d;background:#173345}
   .sfv-screen-identity h2{margin:14px 0 5px;color:#f3d58a;font-size:25px}
   .sfv-screen-identity p{margin:5px 0;color:#c5d0d7}
   .sfv-screen-data{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:12px 0}
   .sfv-screen-data article{padding:14px;border:1px solid #34434b;border-radius:12px;background:#192630}
   .sfv-screen-data small{display:block;color:#aebdc5;margin-bottom:6px}
   .sfv-screen-data b{overflow-wrap:anywhere;color:#f3d58a}
   .sfv-electronic-copy{display:block!important;visibility:visible!important;max-height:none!important;overflow:visible!important;padding:10px 0}
   .sfv-electronic-copy .sfv-profile-tools{display:none!important}
   .sfv-electronic-copy img{max-width:100%;object-fit:contain}
   @media(max-width:700px){.sfv-electronic-screen{padding:0}.sfv-electronic-window{width:94vw;height:82vh;max-width:94vw;border-radius:14px;padding:9px}.sfv-electronic-toolbar{top:-9px}.sfv-electronic-toolbar h2{font-size:15px}.sfv-screen-home{padding:10px 5px;min-height:0}.sfv-screen-stage{min-height:210px}.sfv-screen-identity img{width:72px;height:72px}.sfv-screen-identity h2{font-size:17px}.sfv-metric-board{padding:9px;margin:8px 0}.sfv-metric-card{min-height:70px;padding:7px}.sfv-metric-card b{font-size:15px}}
  `;
  document.head.appendChild(style);
 }
 function ensureScreen(){
  if(document.getElementById('sfvElectronicScreen'))return;
  const root=document.createElement('div');root.id='sfvElectronicScreen';root.className='sfv-electronic-screen';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','الشاشة الإلكترونية');
  root.innerHTML='<div class="sfv-electronic-window"><div class="sfv-electronic-toolbar"><h2 id="sfvElectronicTitle">الشاشة الإلكترونية</h2><button type="button" data-screen-close>إغلاق</button></div><nav class="sfv-screen-nav" aria-label="التنقل داخل الشاشة"><button type="button" data-screen-view="home">الرئيسية</button><button type="button" data-screen-view="profile">بياناتك</button><button type="button" data-screen-view="section">محتوى القسم</button><button type="button" data-screen-refresh>تحديث</button></nav><div id="sfvElectronicContent"></div></div>';
  root.addEventListener('click',e=>{const view=e.target.closest('[data-screen-view]');if(view){activeView=view.dataset.screenView;renderScreen()}else if(e.target.closest('[data-screen-close]')||e.target===root)closeScreen();else if(e.target.closest('[data-screen-refresh]'))renderScreen()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeScreen()});
  document.body.appendChild(root);
 }
 function currentPerson(){
  if(typeof me==='undefined'||!me)return {};
  const staff=typeof data!=='undefined'&&Array.isArray(data.staff)?data.staff:[];
  return staff.find(x=>x.id===me.id)||me;
 }
 function photoFor(person){
  const value=person.profile_photo_data||'';
  if(typeof sfvSafePhotoSrc==='function')return sfvSafePhotoSrc(value);
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value)?value:'';
 }
 function profileView(){
  const p=currentPerson(),rank=typeof roleName==='function'?roleName(p.role||me?.role):(p.role||me?.role||'—');
  const image=photoFor(p);
  const rows=[
   ['الاسم الكامل',p.name||me?.name],
   ['الرتبة',rank],
   ['القسم',p.department_name||me?.department_name||'كل الأقسام'],
   ['البريد الإلكتروني',p.email||me?.email],
   ['رقم واتساب',p.whatsapp_phone||me?.whatsapp_phone],
   ['الرقم الوظيفي',p.employee_number],
   ['حالة الحساب',p.terminated_at?'مفصول نهائياً':p.active===false?'موقوف':'نشط']
  ].filter(x=>x[1]!==undefined&&x[1]!==null&&x[1]!=='');
  return '<div class="sfv-screen-data">'+rows.map(x=>'<article><small>'+escText(x[0])+'</small><b>'+escText(x[1])+'</b></article>').join('')+'</div>';
 }
 function makeSnapshot(panel){
  const copy=panel.cloneNode(true);copy.className='sfv-electronic-copy';copy.removeAttribute('id');
  copy.querySelectorAll('.sfv-electronic-launch,.sfv-electronic-screen,script,style,button,input,select,textarea,form').forEach(n=>n.remove());
  copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
  copy.querySelectorAll('[onclick],[onerror],[onload]').forEach(n=>{n.removeAttribute('onclick');n.removeAttribute('onerror');n.removeAttribute('onload')});
  copy.querySelectorAll('[contenteditable="true"]').forEach(n=>n.removeAttribute('contenteditable'));
  copy.querySelectorAll('a').forEach(a=>{a.removeAttribute('href');a.removeAttribute('target')});
  copy.querySelectorAll('.hidden').forEach(n=>{if(n!==copy)n.remove()});
  return copy;
 }
 function metricCards(panel){
  const d=typeof data!=='undefined'&&data&&typeof data==='object'?data:{};
  const person=currentPerson(),role=me?.role||person.role||'employee';
  const title=(panelTitle(panel)+' '+(person.department_name||'')).toLowerCase();
  const allStaff=Array.isArray(d.staff)?d.staff:[];
  const allTasks=Array.isArray(d.tasks)?d.tasks:[];
  const sameDepartment=(x)=>(
   (person.department_id&&x.department_id===person.department_id)||
   (person.department_name&&x.department_name===person.department_name)
  );
  const owner=role==='owner',executive=['owner','deputy_ceo'].includes(role);
  const departmentManager=['manager'].includes(role);
  const scopedStaff=owner||role==='deputy_ceo'?allStaff:
   departmentManager?allStaff.filter(sameDepartment):[];
  const scopedTasks=owner||role==='deputy_ceo'?allTasks:
   departmentManager?allTasks.filter(t=>sameDepartment(t)||t.department_id===person.department_id):
   allTasks.filter(t=>String(t.assignee_id)===String(me?.id));
  const activeStaff=scopedStaff.filter(s=>s.active!==false&&!s.terminated_at);
  const done=scopedTasks.filter(t=>t.status==='مكتملة'||/completed|done/i.test(String(t.status||'')));
  const cancelled=scopedTasks.filter(t=>t.status==='ملغاة'||/cancel/i.test(String(t.status||'')));
  const inProgress=scopedTasks.filter(t=>!done.includes(t)&&!cancelled.includes(t));
  const cards=[];
  const add=(label,value,shape)=>cards.push({label,value,shape});
  if(/إيراد|ايراد|مالية|حساب|محاسب|فاتور|ميزان|دخل|مصروف|ربح|خسار/.test(title)){
   if(owner){
    const totals=metricSources.finance?.totals||{};
    add('عدد الإيرادات',Array.isArray(metricSources.finance?.entries)?String(metricSources.finance.entries.filter(x=>x.kind==='إيراد').length):'غير متاح','sphere');
    add('إجمالي الإيرادات',totals.income!=null?new Intl.NumberFormat('ar-SA',{maximumFractionDigits:2}).format(Number(totals.income))+' ر.س':'غير متاح','diamond');
    add('عدد المصروفات',Array.isArray(metricSources.finance?.entries)?String(metricSources.finance.entries.filter(x=>x.kind==='مصروف').length):'غير متاح','cube');
    add('إجمالي المصروفات',totals.expenses!=null?new Intl.NumberFormat('ar-SA',{maximumFractionDigits:2}).format(Number(totals.expenses))+' ر.س':'غير متاح','prism');
    add('الفواتير',Array.isArray(metricSources.invoices?.invoices)?String(metricSources.invoices.invoices.length):'غير متاح','ring');
    add('الرصيد المالي',totals.current_balance!=null?new Intl.NumberFormat('ar-SA',{maximumFractionDigits:2}).format(Number(totals.current_balance))+' ر.س':'غير متاح','sphere');
   }else add('المؤشرات المالية','غير متاح','diamond');
  }else if(/متجر|تسوق|مخزون|منتج|مبيعات|بيع|شراء/.test(title)){
   const orders=Array.isArray(metricSources.orders?.orders)?metricSources.orders.orders:[];
   const completed=orders.filter(x=>['مكتمل','تم التسليم'].includes(x.status));
   add('عدد المبيعات',owner?String(completed.length):'غير متاح','cube');
   add('قيمة الطلبات المسجلة',owner&&metricSources.summary?.order_total!=null?new Intl.NumberFormat('ar-SA',{maximumFractionDigits:2}).format(Number(metricSources.summary.order_total))+' ر.س':'غير متاح','diamond');
   add('الطلبات',owner?String(orders.length):'غير متاح','sphere');
   add('المنتجات','غير متاح','prism');
   add('المرتجعات','غير متاح','ring');
  }else if(/تسويق|إعلان|اعلان|محتو|دعاية/.test(title)){
   add('الحملات الإعلانية','غير متاح','prism');
   add('طلبات الإعلان','غير متاح','cube');
   add('المحتوى المنشور','غير متاح','diamond');
   add('الزيارات','غير متاح','sphere');
  }else{
   add('الموظفون النشطون',owner||role==='deputy_ceo'||departmentManager?String(activeStaff.length):'غير متاح','sphere');
   add('إجمالي المهام',String(scopedTasks.length),'cube');
   add('المهام المكتملة',String(done.length),'diamond');
   add('المهام قيد التنفيذ',String(inProgress.length),'prism');
   if(owner||role==='deputy_ceo'||departmentManager)add('موظفو القسم',String(activeStaff.length),'ring');
  }
  const shapeNames=['sphere','cube','diamond','prism','ring'];
  return '<div class="sfv-metric-board"><div class="sfv-metric-heading"><span>المجسمات والمؤشرات — '+escText(panelTitle(panel))+'</span><small>تُعرض البيانات المسموح بها والمتاحة فقط</small></div><div class="sfv-metric-grid">'+cards.map((x,i)=>'<article class="sfv-metric-card sfv-metric-'+(shapeNames.includes(x.shape)?x.shape:'sphere')+'"><div class="sfv-metric-shape" aria-hidden="true"><span>'+escText(x.value)+'</span></div><small>'+escText(x.label)+'</small></article>').join('')+'</div></div>';
 }
 async function loadMetricSources(){
  if(me?.role!=='owner')return;
  try{
   const [finance,invoices,orders,summary]=await Promise.all([api('finance'),api('invoices'),api('orders'),api('owner-summary')]);
   metricSources={finance,invoices,orders,summary};
   if(activePanel&&activeView!=='profile')renderScreen();
  }catch(error){metricSources={};console.warn('تعذر تحميل مؤشرات الإدارة:',error?.message||error)}
 }
 function renderScreen(){
  if(!activePanel)return;
  const p=currentPerson(),title=panelTitle(activePanel);
  document.getElementById('sfvElectronicTitle').textContent='الشاشة الإلكترونية — '+title;
  document.querySelectorAll('#sfvElectronicScreen [data-screen-view]').forEach(b=>{if(b.dataset.screenView===activeView)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  const content=document.getElementById('sfvElectronicContent');
  if(activeView==='profile'){content.innerHTML='<h3>بياناتك الشخصية والوظيفية</h3>'+profileView();return}
  if(activeView==='section'){content.innerHTML=metricCards(activePanel)+'<p class="muted" style="margin:10px 2px">ملخص مؤشرات هذا القسم فقط؛ لا يعرض صفحات الموقع أو محتواها الكامل.</p>';return}
  const image=photoFor(p),name=escText(p.name||me?.name||'الموظف'),rank=escText(typeof roleName==='function'?roleName(p.role||me?.role):(p.role||me?.role||'')),department=p.department_name||me?.department_name||'كل الأقسام';
  const context=(title+' '+department).toLowerCase();
  const category=/مال|محاسب|فاتور|ميزان/.test(context)?'المالية والتحليل':/مهم|تنفيذ|عملي|task/.test(context)?'إدارة المهام والتنفيذ':/مراقب|رقاب|أمن|صلاح/.test(context)?'الرقابة والامتثال':/تسويق|إعلان|محتو/.test(context)?'الإبداع والتسويق':/متجر|مخزون|منتج|بيع/.test(context)?'التجارة والمنتجات':'الإدارة والتنسيق';
  const visual=/مال|محاسب|فاتور|ميزان/.test(context)?'◈':/مهم|تنفيذ|عملي|task/.test(context)?'▦':/مراقب|رقاب|أمن|صلاح/.test(context)?'⬡':/تسويق|إعلان|محتو/.test(context)?'✧':'⬢';
  content.innerHTML=metricCards(activePanel)+'<div class="sfv-screen-home"><div class="sfv-screen-stage" aria-label="مشهد هندسي ثلاثي الأبعاد متحرك"><div class="sfv-3d-object sfv-3d-ring"></div><div class="sfv-3d-object sfv-3d-ring ring-two"></div><div class="sfv-3d-object sfv-3d-cube"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="sfv-3d-object sfv-3d-orb"></div><div class="sfv-scene-caption"><span>'+visual+' '+escText(category)+'</span><span>المجال: '+escText(department)+'</span><span>لوحة القسم</span></div></div><div class="sfv-screen-identity">'+(image?'<img alt="الصورة الشخصية" src="'+image+'">':'<div aria-label="لا توجد صورة شخصية" style="width:112px;height:112px;margin:auto;border-radius:50%;border:3px solid #c5a45d;background:#203744;display:grid;place-items:center;font-size:40px">👤</div>')+'<h2>'+name+'</h2><p>'+rank+'</p><p>'+escText(department)+'</p><p style="margin-top:20px;color:#d4bd86">واجهة تفاعلية ثلاثية الأبعاد</p><button type="button" data-screen-view="profile" style="margin-top:12px;border:1px solid #c5a45d;border-radius:10px;padding:12px 24px;background:#b89a56;color:#111;font-weight:800">بياناتك</button></div></div>';
 }
 function openScreen(panel){if(!panel||panel.classList.contains('hidden'))return;activePanel=panel;activeView='home';metricSources={};ensureScreen();renderScreen();document.getElementById('sfvElectronicScreen').classList.add('is-open');document.body.style.overflow='hidden';void loadMetricSources()}
 function closeScreen(){const root=document.getElementById('sfvElectronicScreen');if(root)root.classList.remove('is-open');document.body.style.overflow='';activePanel=null}
 function addLaunchers(){document.querySelectorAll('main section.panel[id]').forEach(panel=>{if(panel.querySelector(':scope > .sfv-electronic-launch'))return;const btn=document.createElement('button');btn.type='button';btn.className='sfv-electronic-launch';btn.textContent='الشاشة الإلكترونية';btn.addEventListener('click',()=>openScreen(panel));panel.insertBefore(btn,panel.firstChild)})}
 function renderTaskStats(){
  const panel=document.getElementById('tasks'),list=document.getElementById('taskList');
  if(!panel||!list||typeof data==='undefined'||!Array.isArray(data.tasks))return;
  let box=document.getElementById('sfvElectronicTaskStats');if(!box){box=document.createElement('div');box.id='sfvElectronicTaskStats';box.className='sfv-electronic-stats';panel.insertBefore(box,list)}
  const tasks=data.tasks,staff=(data.staff||[]).filter(s=>s.active&&!s.terminated_at);
  const done=tasks.filter(t=>t.status==='مكتملة').length,waiting=tasks.filter(t=>t.status==='بانتظار اعتماد الإنجاز').length,cancelled=tasks.filter(t=>t.status==='ملغاة').length,open=tasks.length-done-waiting-cancelled;
  const people=staff.map(p=>{const own=tasks.filter(t=>t.assignee_id===p.id);return {...p,total:own.length,done:own.filter(t=>t.status==='مكتملة').length,waiting:own.filter(t=>t.status==='بانتظار اعتماد الإنجاز').length,open:own.filter(t=>!['مكتملة','بانتظار اعتماد الإنجاز','ملغاة'].includes(t.status)).length}}).filter(p=>p.total>0);
  box.innerHTML='<h3>ملخص توزيع المهام</h3><div class="sfv-electronic-stat-grid"><div class="sfv-electronic-stat">إجمالي المهام<b>'+tasks.length+'</b></div><div class="sfv-electronic-stat">قيد التنفيذ<b>'+open+'</b></div><div class="sfv-electronic-stat">بانتظار الاعتماد<b>'+waiting+'</b></div><div class="sfv-electronic-stat">مكتملة<b>'+done+'</b></div><div class="sfv-electronic-stat">ملغاة<b>'+cancelled+'</b></div></div><h3 style="margin-top:14px">عدد المهام لكل موظف</h3>'+(people.map(p=>'<div class="task"><b>'+escText(p.name)+'</b><p>الرتبة: '+escText(typeof roleName==='function'?roleName(p.role):p.role)+' · إجمالي المهام: <b>'+p.total+'</b></p><small>قيد التنفيذ: '+p.open+' · بانتظار الاعتماد: '+p.waiting+' · مكتملة: '+p.done+'</small></div>').join('')||'<p class="muted">لا توجد مهام مسندة للموظفين الظاهرين في هذا الحساب.</p>')+(tasks.some(t=>!t.assignee_id)?'<p class="muted">مهام غير مسندة: '+tasks.filter(t=>!t.assignee_id).length+'</p>':'');
 }
 function start(){installStyles();ensureScreen();addLaunchers();const main=document.querySelector('main')||document.body;new MutationObserver(addLaunchers).observe(main,{childList:true,subtree:true});const taskList=document.getElementById('taskList');if(taskList)new MutationObserver(renderTaskStats).observe(taskList,{childList:true,subtree:true});renderTaskStats()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 window.sfvOpenElectronicScreen=id=>openScreen(document.getElementById(id));
})();