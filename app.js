const $=id=>document.getElementById(id);
const SFV_ROLE_AREAS={
 owner:['controlCenter','home','staff','tasks','departments','rooms','orders','prices','rewardsSettings','customers','reviews','suggestions','accounts','attendance','leaves','finance','files','invoices','reports','audit','assistant','ownerGuidance','ownerDashboard','staffMonitor','businessAnalytics','secretAgent','secretStaff','marketPrices','secretRoom','ownerData','roleLab','customerSuggestions','customerEngagement','customerFeatureRequests'],
 deputy_ceo:['home','staff','tasks','departments','rooms','attendance','leaves','files','reports','customerSuggestions','customerEngagement','customerFeatureRequests'],
 manager:['home','staff','tasks','departments','rooms','attendance','leaves','files','reports'],
 deputy_manager:['home','staff','tasks','rooms','attendance','leaves','files'],
 assistant_manager:['home','tasks','rooms','attendance','leaves','files'],
 employee:['home','tasks','rooms','attendance','leaves','files'],
 secret_agent:['home','prices','secretAgent','secretStaff','marketPrices','secretRoom']
};

function updateSFVClock(){const now=new Date();const time=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Riyadh',hour:'numeric',minute:'2-digit',hourCycle:'h12'}).format(now).replace(' AM',' ص').replace(' PM',' م');const date=new Intl.DateTimeFormat('ar-SA',{timeZone:'Asia/Riyadh',weekday:'long',year:'numeric',month:'long',day:'numeric'}).format(now);const t=$('clockTime'),d=$('clockDate');if(t)t.textContent=time;if(d)d.textContent=date+' · توقيت السعودية (الرياض)'}
let me=null, data={}, staffAreaPermissionData=null, adminAssistantData=null, adminAssistantReplyCount=0, miceAdminItems=[];
let pendingAdminAssistantCommand=null;
const SFV_MENU_LABELS={controlCenter:'مركز القيادة التنفيذي',home:'الرئيسية',staff:'الموظفون والصلاحيات',tasks:'المهام',departments:'الأقسام',rooms:'قاعات الفريق',orders:'طلبات العملاء',prices:'أسعار الباقات',rewardsSettings:'إعدادات النقاط',customers:'إدارة العملاء',reviews:'التقييمات',suggestions:'الاقتراحات',accounts:'إدارة الحسابات',attendance:'الحضور والانصراف',leaves:'الإجازات',finance:'الخزنة المالية',files:'ملفات الموظفين',invoices:'الفواتير',reports:'تقارير الأداء',audit:'سجل الرقابة',assistant:'مساعد الإدارة',ownerGuidance:'سجل توجيه الرئيس التنفيذي',ownerDashboard:'لوحة أداء الشركة',staffMonitor:'متابعة الموظفين',businessAnalytics:'التوقعات والأرباح',secretAgent:'وحدة المتابعة الخاصة',secretStaff:'الموظفون السريون',marketPrices:'مراجعة أسعار السوق',ownerData:'السجل التنفيذي السري',roleLab:'مختبر صلاحيات الرتب',secretRoom:'الغرفة السرية العليا',customerSuggestions:'اقتراحات العملاء',customerEngagement:'تفاعل العملاء',customerFeatureRequests:'طلبات أدوات العملاء'};
updateSFVClock();setInterval(updateSFVClock,30000);
const sfvPerformance={samples:[],slow:[],failures:[],lastApiMs:0,requests:0};
function sfvPerformanceSensor(path,elapsed,ok,status=0){
 sfvPerformance.lastApiMs=Math.round(elapsed);sfvPerformance.requests++;
 if(!ok){
  sfvPerformance.failures.unshift({path:String(path||'طلب').slice(0,70),status:Number(status)||0,at:Date.now()});
  if(sfvPerformance.failures.length>8)sfvPerformance.failures.pop();
 }
 sfvPerformance.samples.push(elapsed);if(sfvPerformance.samples.length>30)sfvPerformance.samples.shift();
 if(elapsed>1200){sfvPerformance.slow.push({path:String(path).slice(0,40),ms:Math.round(elapsed),at:Date.now()});if(sfvPerformance.slow.length>8)sfvPerformance.slow.shift()}
 const el=$('performanceStatus');
 if(el){
  const conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
  const net=conn?.effectiveType?(' · '+conn.effectiveType):'';
  const latest=Math.round(elapsed),pathLabel=String(path||'طلب').slice(0,24);
  const failed=sfvPerformance.failures.length?' · طلبات فاشلة '+sfvPerformance.failures.length:'';
  el.textContent='مستشعر الإدارة: '+(!ok?'تعذر الاتصال':latest<450?'سريع':latest<1200?'مستقر':'بطيء')+' · '+latest+'ms'+net+failed;
  const details=sfvPerformance.failures.slice(0,5).map(f=>f.path+' ('+(f.status?'HTTP '+f.status:'اتصال')+')').join('؛ ');
  el.title='زمن آخر طلب API ('+pathLabel+'). الطلبات الفاشلة الأخيرة: '+(details||'لا توجد')+'. القياس يشمل اتصال الشبكة وبعد الخادم.';
  el.style.color=!ok?'#ff8585':latest<450?'#55e6c1':latest<1200?'#c5f36a':'#ff8585';
 }
}
const sfvFaults=[];
function sfvRenderFaults(){
 const box=$('faultAlert'),list=$('faultList'),count=$('faultCount');
 if(!box||!me)return;
 box.classList.toggle('hidden',sfvFaults.length===0);
 if(count)count.textContent=String(sfvFaults.length);
 if(list)list.innerHTML=sfvFaults.slice(0,6).map(f=>'<div class="task"><b>'+esc(f.kind)+'</b><p>'+esc(f.message)+'</p><small>'+esc(formatDate(f.at))+(f.path?' · '+esc(f.path):'')+'</small></div>').join('');
}
function sfvReportFault(kind,message,path=''){
 if(!me)return;
 const clean=String(message||'خطأ غير محدد').slice(0,180),key=kind+'|'+clean+'|'+path,now=Date.now();
 if(sfvFaults.some(f=>f.key===key&&now-f.atMs<30000))return;
 sfvFaults.unshift({key,kind,message:clean,path:String(path||'').slice(0,70),at:new Date(now).toISOString(),atMs:now});
 if(sfvFaults.length>20)sfvFaults.pop();
 sfvRenderFaults();
}
window.addEventListener('error',event=>sfvReportFault('خطأ في واجهة التطبيق',event.message||'حدث خطأ JavaScript'));
window.addEventListener('unhandledrejection',event=>{
 const reason=event.reason;
 sfvReportFault('مهمة لم تكتمل',reason?.message||String(reason||'رفض غير معروف'));
});
async function api(path,opts={}){
 const started=performance.now();let response;
 try{
  response=await fetch('/api/'+path,{...opts,headers:{'Content-Type':'application/json',...(opts.headers||{})}});
  let j={};try{j=await response.json()}catch{}
  if(!response.ok){
   if(response.status>=500)sfvReportFault('عطل في الخادم',j.error||'الخادم لم يتمكن من تنفيذ الطلب',path);
   throw Error(j.error||'تعذر تنفيذ الطلب');
  }
  return j;
 }catch(error){
  if(!response)sfvReportFault('مشكلة اتصال',error?.message||'تعذر الاتصال بالخادم',path);
  throw error;
 }finally{sfvPerformanceSensor(path,performance.now()-started,!!response?.ok,response?.status||0)}
}
function msg(t,err=false){$('authMsg').innerHTML='<div class="notice '+(err?'error':'')+'">'+esc(t)+'</div>'}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function roleName(r){return ({owner:'رئيس التنفيذ',deputy_ceo:'نائب الرئيس التنفيذي',manager:'مدير القسم',deputy_manager:'نائب المدير',assistant_manager:'مساعد المدير',employee:'موظف',secret_agent:'عميل سري',deputy:'نائب (دور قديم)'})[r]||'موظف'}
const SFV_AREA_ACCESS={employee:{view:true},assistant_manager:{view:true,add:true},deputy_manager:{view:true,add:true,edit:true},deputy_ceo:{view:true,add:true,edit:true},manager:{view:true,add:true,edit:true},owner:{view:true,add:true,edit:true,delete:true}};
function areaCan(action){return areaClientCan('mice',action)}
function areaPermissionLabel(){if(me?.role==='secret_agent')return 'العميل السري: يجهز الإضافة والتعديل والحذف ويرسلها لرئيس التنفيذ للموافقة فقط.';const p=staffAreaPermissionData?.permissions?.[me?.id]?.mice||staffAreaPermissionData?.defaults?.[me?.role]?.mice||{};return 'صلاحيات قسم تسوق للمستقبل: '+(p.access?'دخول':'لا دخول')+(p.add?' · إضافة':'')+(p.edit?' · تعديل':'')+(p.delete?' · حذف':'')+'.'}

function formatDate(v){if(!v)return '—';try{return new Date(v).toLocaleString('ar-SA',{dateStyle:'full',timeStyle:'short'})}catch{return String(v)}}
function moneySAR(n){return new Intl.NumberFormat('ar-SA',{style:'currency',currency:'SAR',maximumFractionDigits:2}).format(Number(n)||0)}
async function init(){try{const s=await api('status');if(!s.initialized){$('authTitle').textContent='إنشاء حساب رئيس التنفيذ';$('authIntro').textContent='أنشئ الحساب الرئيسي الآن. لا يمكن إنشاء حساب رئيس تنفيذ آخر من شاشة الإعداد.';$('setupHint').classList.remove('hidden');$('nameWrap').classList.remove('hidden');$('ownerWhatsappWrap').classList.remove('hidden');$('authBtn').textContent='إنشاء الحساب الرئيسي';window.firstSetup=true}else{window.firstSetup=false;if(s.user){me=s.user;await loadApp()}}}catch(e){msg(e.message,true)}}
async function authenticate(){const button=$('authBtn');if(button){button.disabled=true;button.textContent='جارٍ التحقق…'}try{const email=$('email').value.trim(),password=$('password').value;if(!email||!password)throw Error('أدخل البريد الإلكتروني وكلمة المرور.');const payload={email,password};let result;if(window.firstSetup){payload.name=$('ownerName').value.trim();payload.whatsapp_phone=$('ownerWhatsapp').value.trim();result=await api('setup',{method:'POST',body:JSON.stringify(payload)});msg('تم إنشاء الحساب. جارٍ فتح اللوحة.')}else{result=await api('login',{method:'POST',body:JSON.stringify(payload)})}if(!result.user)throw Error('تم تسجيل الدخول لكن تعذر استلام بيانات الحساب. حدّث الصفحة وحاول مجدداً.');me=result.user;await loadApp()}catch(e){msg(e.message||'تعذر تسجيل الدخول. تحقق من اتصال الإنترنت ثم حاول مجدداً.',true)}finally{if(button){button.disabled=false;button.textContent=window.firstSetup?'إنشاء الحساب الرئيسي':'دخول'}}}
async function saveRequiredWhatsApp(){const phone=$('requiredWhatsapp').value.trim();if(!phone)return alert('رقم واتساب مطلوب لإكمال التسجيل.');const button=$('saveRequiredWhatsapp');button.disabled=true;try{const r=await api('my-whatsapp',{method:'POST',body:JSON.stringify({whatsapp_phone:phone})});me.whatsapp_phone=r.whatsapp_phone;await loadApp()}catch(e){alert(e.message)}finally{button.disabled=false}}
async function updateStaffWhatsApp(id){if(me?.role!=='owner')return;const phone=$('staff-whatsapp-'+id).value.trim();if(!phone)return alert('أدخل رقم واتساب.');try{await api('staff-whatsapp',{method:'POST',body:JSON.stringify({user_id:id,whatsapp_phone:phone})});alert('تم حفظ رقم واتساب الموظف.');await refresh();await loadOwnerData()}catch(e){alert(e.message)}}
let notificationTimer=null;
async function loadNotifications(){if(!['owner','deputy_ceo','manager','deputy_manager','assistant_manager','employee'].includes(me?.role))return;try{const r=await api('notifications');const box=$('managerNotifications');if(!box)return;box.classList.remove('hidden');$('notificationCount').textContent=String(r.unread_count||0);$('notificationList').innerHTML=(r.notifications||[]).map(n=>'<div class="task"><b>'+esc(n.actor_name||'عضو الفريق')+'</b><p>'+esc(n.message)+'</p><small>'+esc(formatDate(n.created_at))+(n.read_at?' · تمت القراءة':' · جديد')+'</small></div>').join('')||'<p class="muted">لا توجد إشعارات حتى الآن.</p>'}catch(e){const list=$('notificationList');if(list)list.textContent=e.message}}
async function markNotificationsRead(){try{await api('notifications/read',{method:'POST'});await loadNotifications()}catch(e){alert(e.message)}}

function sfvMenuAllowed(id){
 if(me?.role==='owner')return true;
 const base=new Set(SFV_ROLE_AREAS[me?.role]||['home','tasks','attendance','files']);
 if(!base.has(id))return false;
 if(['orders','finance','invoices','audit','ownerData','customers','reviews','accounts','rewardsSettings','ownerGuidance','ownerDashboard','staffMonitor','businessAnalytics'].includes(id))return false;
 if(['secretAgent','secretStaff','marketPrices'].includes(id))return me?.role==='secret_agent';
 if(id==='secretRoom')return ['owner','secret_agent'].includes(me?.role);
 if(['customerSuggestions','customerEngagement','customerFeatureRequests'].includes(id))return me?.role==='deputy_ceo';
 if(id==='prices')return me?.role==='secret_agent'||areaClientCan('ads','view');
 if(id==='miceAdmin')return me?.role==='secret_agent'||areaClientCan('mice','view');
 const custom=staffAreaPermissionData?.permissions?.[me?.id]?.sections;
 return custom&&Object.prototype.hasOwnProperty.call(custom,id)?custom[id]===true:true;
}
function applyRoleAreaVisibility(){
 document.querySelectorAll('.tab').forEach(button=>{
  const match=(button.getAttribute('onclick')||'').match(/showTab\(\s*['"]([^'"]+)['"]\s*,/);
  if(match)button.classList.toggle('hidden',!sfvMenuAllowed(match[1]));
 });
 for(const id of Object.keys(SFV_MENU_LABELS))if(!sfvMenuAllowed(id))$(id)?.classList.add('hidden');
}
function loadApp(){applyRoleAreaVisibility();$('auth').classList.add('hidden');$('app').classList.remove('hidden');if(!me.whatsapp_phone){$('app').classList.add('phone-required');$('phoneRequired').classList.remove('hidden');return}$('app').classList.remove('phone-required');$('phoneRequired').classList.add('hidden');$('who').textContent=me.name+' · '+roleName(me.role);$('welcome').textContent='مرحباً، '+me.name;$('roleLine').textContent='الدور: '+roleName(me.role)+' | القسم: '+(me.department_name||'كل الأقسام');void refresh();$('pricesTab')?.classList.toggle('hidden',!(me.role==='owner'||me.role==='secret_agent'||areaClientCan('ads','view')));$('miceTab')?.classList.toggle('hidden',!(me.role==='owner'||me.role==='secret_agent'||areaClientCan('mice','view')));$('mouseAdminEditor')?.classList.toggle('hidden',!areaClientCan('mice','add')&&!areaClientCan('mice','edit'));$('savePricesButton')?.classList.toggle('hidden',!areaClientCan('ads','edit'));$('priceStart')?.toggleAttribute('readonly',!areaClientCan('ads','edit'));$('priceBoost')?.toggleAttribute('readonly',!areaClientCan('ads','edit'));$('pricePro')?.toggleAttribute('readonly',!areaClientCan('ads','edit'));$('rewardsTab')?.classList.toggle('hidden',me.role!=='owner');$('assistantTab')?.classList.toggle('hidden',me.role!=='owner');$('reportArchiveTab')?.classList.toggle('hidden',me.role!=='owner');$('ownerGuidanceTab')?.classList.toggle('hidden',me.role!=='owner');$('controlCenterTab')?.classList.toggle('hidden',me.role!=='owner');$('ownerDashboardTab')?.classList.toggle('hidden',me.role!=='owner');$('businessAnalyticsTab')?.classList.toggle('hidden',me.role!=='owner');$('staffMonitorTab')?.classList.toggle('hidden',me.role!=='owner');$('secretAgentTab')?.classList.toggle('hidden',!['owner','secret_agent'].includes(me.role));$('secretRoomTab')?.classList.toggle('hidden',!['owner','secret_agent'].includes(me.role));$('marketPricesTab')?.classList.toggle('hidden',!['owner','secret_agent'].includes(me.role));$('secretStaffTab')?.classList.toggle('hidden',!['owner','secret_agent'].includes(me.role));const canManageCustomerOps=['owner','deputy_ceo'].includes(me.role);$('customerSuggestionsTab')?.classList.toggle('hidden',!canManageCustomerOps);$('customerEngagementTab')?.classList.toggle('hidden',!canManageCustomerOps);$('customerFeatureRequestsTab')?.classList.toggle('hidden',!canManageCustomerOps);$('secretStaffCreate')?.classList.toggle('hidden',me.role!=='owner');if(me.role==='owner'&&!$('newRole').querySelector('option[value="secret_agent"]'))$('newRole').insertAdjacentHTML('beforeend','<option value="secret_agent">عميل سري</option>');$('assistant')?.classList.toggle('hidden',me.role!=='owner');void Promise.allSettled([loadPrices(),loadMiceAdmin()]);if(['owner','secret_agent'].includes(me.role)){void loadMarketPriceProposals().then(count=>{if(me?.role==='owner'&&count>0)showTab('marketPrices',$('marketPricesTab'))})}if(me.role==='owner'){void Promise.allSettled([loadRewardSettings(),refreshAdminAssistant(),loadOwnerGuidance(),loadDelegation(),loadControlCenter()])}if(['owner','deputy_ceo','manager','deputy_manager','assistant_manager','employee'].includes(me.role)){void loadNotifications();if(!notificationTimer)notificationTimer=setInterval(()=>{if(!document.hidden)loadNotifications()},20000)}else{$('managerNotifications')?.classList.add('hidden')}}

let activeChatRoom=null;
async function loadRooms(){
 // Show the owner's create form independently of room-list loading.
 $('roomCreate').classList.toggle('hidden',!['owner','deputy_ceo'].includes(me?.role));
 if(['owner','deputy_ceo'].includes(me?.role)){
  const staff=(data.staff||[]).filter(x=>x.id!==me.id&&x.active&&!x.terminated_at&&['manager','assistant_manager','employee'].includes(x.role));
  $('roomInviteList').innerHTML=staff.map(x=>'<label class="task" style="display:block;margin:5px 0"><input type="checkbox" class="room-invite" value="'+esc(x.id)+'"> '+esc(x.name)+' — '+esc(roleName(x.role))+'</label>').join('')||'<p class="muted">لا يوجد موظفون نشطون لدعوتهم.</p>';
 }
 try{
  const r=await api('rooms');
  $('roomsList').innerHTML=r.rooms.map(x=>'<button type="button" class="task room-open" data-room-id="'+esc(x.id)+'" data-room-name="'+esc(x.name)+'" style="width:100%;text-align:right;margin-bottom:8px"><b>'+esc(x.name)+'</b><span class="muted"> · '+Number(x.member_count)+' أعضاء · '+Number(x.message_count)+' رسالة</span></button>').join('')||'<p class="muted">لم تتم دعوتك إلى أي قاعة بعد.</p>';
  $('roomsList').querySelectorAll('.room-open').forEach(button=>button.addEventListener('click',()=>openChatRoom(button.dataset.roomId,button.dataset.roomName)));
 }catch(e){$('roomsList').textContent='تعذر تحميل القاعات: '+e.message}
}
async function createChatRoom(){
 if(!['owner','deputy_ceo'].includes(me?.role))return;
 const name=$('roomName').value.trim(),member_ids=[...document.querySelectorAll('.room-invite:checked')].map(x=>x.value);
 if(!name)return alert('اكتب اسم القاعة.');
 if(!member_ids.length&&!confirm('لم تختر أعضاء. إنشاء قاعة لك وحدك؟'))return;
 try{await api('rooms',{method:'POST',body:JSON.stringify({name,member_ids})});$('roomName').value='';document.querySelectorAll('.room-invite').forEach(x=>x.checked=false);await loadRooms();alert('تم إنشاء القاعة وإضافة المدعوين.')}catch(e){alert(e.message)}
}
async function openChatRoom(id,name){
 activeChatRoom=id;$('chatPanel').classList.remove('hidden');$('chatRoomTitle').textContent=name;$('chatMessages').innerHTML='<p class="muted">جارٍ تحميل المحادثة…</p>';await loadChatMessages();$('chatPanel').scrollIntoView({behavior:'smooth',block:'start'});
}
async function loadChatMessages(){
 if(!activeChatRoom)return;
 try{const r=await api('rooms/'+activeChatRoom+'/messages');$('chatMessages').innerHTML=r.messages.map(m=>'<div class="task" style="margin:8px 0"><b>'+esc(m.user_name)+'</b><small class="muted"> · '+esc(formatDate(m.created_at))+'</small>'+(m.message_text?'<p style="white-space:pre-wrap">'+esc(m.message_text)+'</p>':'')+(m.image_data?'<img src="'+esc(m.image_data)+'" alt="صورة مرسلة في القاعة" style="display:block;max-width:100%;max-height:360px;object-fit:contain;border-radius:10px;margin-top:8px">':'')+'</div>').join('')||'<p class="muted">لا توجد رسائل بعد. ابدأ المحادثة.</p>'}catch(e){$('chatMessages').textContent=e.message}
}
async function compressChatImage(file){
 if(!file||!file.type.startsWith('image/'))throw Error('اختر ملف صورة صالحاً.');
 if(file.size>8*1024*1024)throw Error('حجم الصورة الأصلية كبير جداً. اختر صورة أقل من 8 ميجابايت.');
 const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('تعذر قراءة الصورة.'));reader.readAsDataURL(file)});
 const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(Error('تعذر فتح الصورة.'));el.src=data});
 const scale=Math.min(1,1200/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
 let quality=.72,out=canvas.toDataURL('image/jpeg',quality);while(out.length>680000&&quality>.35){quality-=.1;out=canvas.toDataURL('image/jpeg',quality)}
 if(out.length>700000)throw Error('تعذر ضغط الصورة إلى الحجم المسموح. اختر صورة أصغر.');return out;
}
async function sendChatMessage(){
 if(!activeChatRoom)return alert('افتح قاعة أولاً.');
 const text=$('chatMessageText').value.trim(),file=$('chatImageFile').files[0],button=$('chatSendBtn');if(!text&&!file)return alert('اكتب رسالة أو اختر صورة.');
 button.disabled=true;button.textContent='جارٍ الإرسال…';
 try{let image_data='';if(file)image_data=await compressChatImage(file);await api('rooms/'+activeChatRoom+'/messages',{method:'POST',body:JSON.stringify({message:text,image_data})});$('chatMessageText').value='';$('chatImageFile').value='';await loadChatMessages()}catch(e){alert(e.message)}finally{button.disabled=false;button.textContent='إرسال'}
}


async function loadDelegation(){
 if(me?.role!=='owner')return;
 const status=$('delegationStatus');if(status)status.textContent='جارٍ تحميل حالة الإنابة…';
 try{
  const r=await api('delegation'),select=$('delegationDeputy');
  if(select)select.innerHTML='<option value="">اختر نائب الرئيس التنفيذي</option>'+(r.deputies||[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');
  if(r.delegation?.active){
   if(select)select.value=r.delegation.deputy_id;
   if(status)status.textContent='الإنابة مفعّلة حالياً للنائب: '+(r.delegation.deputy_name||'غير محدد')+' · بدأت: '+formatDate(r.delegation.started_at);
  }else if(status)status.textContent='لا توجد إنابة يدوية مفعّلة حالياً.'+(r.delegation?.ended_at?' آخر إنهاء: '+formatDate(r.delegation.ended_at):'');
 }catch(e){if(status)status.textContent='تعذر تحميل حالة الإنابة: '+e.message}
}
async function setDelegation(action){
 if(me?.role!=='owner')return;
 const status=$('delegationStatus'),deputy_id=$('delegationDeputy')?.value||'';
 if(action==='activate'&&!deputy_id){if(status)status.textContent='اختر نائب الرئيس التنفيذي أولاً.';return}
 try{
  const r=await api('delegation',{method:'POST',body:JSON.stringify({action,deputy_id})});
  if(status)status.textContent=r.active?'تم تفعيل سجل الإنابة للنائب '+r.deputy_name+'.':'تم إنهاء الإنابة اليدوية.';
  await loadDelegation();
 }catch(e){if(status)status.textContent='تعذر تنفيذ الإجراء: '+e.message}
}
async function loadOwnerGuidance(){
 if(me?.role!=='owner')return;
 const list=$('ownerGuidanceList');
 if(list)list.innerHTML='<p class="muted">جارٍ تحميل السجل…</p>';
 try{
  const result=await api('owner-guidance');
  const rows=result.guidance||[];
  if(!list)return;
  list.innerHTML=rows.map(x=>'<article class="task"><div class="section-title"><b>'+esc(x.title)+'</b><span class="vs-badge">'+esc(x.category)+'</span></div><p>'+esc(x.details).replace(/\n/g,'<br>')+'</p><div class="row"><small>'+esc(formatDate(x.created_at))+'</small><small>'+esc(x.status||'اقتراح — غير منفذ')+'</small></div></article>').join('')||'<p class="muted">لا توجد توجيهات محفوظة حتى الآن.</p>';
 }catch(e){if(list)list.textContent=e.message}
}
async function saveOwnerGuidance(){
 if(me?.role!=='owner')return;
 const button=$('ownerGuidanceSave'),message=$('ownerGuidanceMessage');
 const title=$('ownerGuidanceTitle').value.trim(),details=$('ownerGuidanceDetails').value.trim(),category=$('ownerGuidanceCategory').value;
 if(!title||!details){message.textContent='أدخل العنوان والتفاصيل أولاً.';return}
 button.disabled=true;message.textContent='جارٍ حفظ الاقتراح…';
 try{
  await api('owner-guidance',{method:'POST',body:JSON.stringify({title,details,category})});
  $('ownerGuidanceTitle').value='';$('ownerGuidanceDetails').value='';
  message.textContent='تم حفظه في سجلك كاقتراح فقط، ولم يتم تنفيذ أي إجراء.';
  await loadOwnerGuidance();
 }catch(e){message.textContent=e.message}
 finally{button.disabled=false}
}
async function loadOwnerDashboard(){
 if(me?.role!=='owner')return;
 const note=$('odNotes');note.textContent='جارٍ جمع المؤشرات…';
 try{
  const [s,f,d,o]=await Promise.all([api('owner-summary'),api('finance'),api('dashboard'),api('orders')]);
  const tasks=d.tasks||[],open=tasks.filter(t=>!['مكتملة','ملغاة'].includes(t.status)).length,completedOrders=(o.orders||[]).filter(x=>['مكتمل','تم التسليم'].includes(x.status)).length;
  $('odOrders').textContent=Number(s.orders||0).toLocaleString('ar-SA');
  $('odCompletedOrders').textContent=completedOrders.toLocaleString('ar-SA');
  $('odOrderValue').textContent=moneySAR(s.order_total||0);
  $('odStaff').textContent=Number(s.staff||0).toLocaleString('ar-SA');
  $('odTasks').textContent=tasks.length.toLocaleString('ar-SA');$('odOpenTasks').textContent=open.toLocaleString('ar-SA');
  $('odIncome').textContent=moneySAR(f.totals?.income||0);$('odExpenses').textContent=moneySAR(f.totals?.expenses||0);$('odBalance').textContent=moneySAR(f.totals?.current_balance||0);
  $('odUpdated').textContent='آخر تحديث: '+formatDate(s.generated_at);
  note.textContent='قيمة الطلبات تعبر عن إجمالي الطلبات المسجلة وليست دليلاً على التحصيل. الإيرادات والمصروفات والرصيد الدفتري مأخوذة من القيود المالية التي أُدخلت يدوياً.';
 }catch(e){note.textContent='تعذر تحميل المؤشرات: '+e.message}
}
let staffMonitorData=null;
async function loadStaffMonitor(){
 if(me?.role!=='owner')return;
 $('smTasks').textContent='جارٍ تحميل المهام…';
 try{
  const [d,r,o]=await Promise.all([api('dashboard'),api('reports'),api('orders')]);
  staffMonitorData={dashboard:d,reports:r,orders:o.orders||[],loadedAt:new Date().toISOString()};
  renderStaffMonitor();
 }catch(e){$('smTasks').textContent='تعذر تحميل المتابعة: '+e.message}
}
function renderStaffMonitor(){
 if(me?.role!=='owner'||!staffMonitorData)return;
 const d=staffMonitorData.dashboard,tasks=d.tasks||[],orders=staffMonitorData.orders||[],staff=(d.staff||[]).filter(x=>x.active&&!x.terminated_at&&x.role!=='owner'),reviews=staffMonitorData.reports.tasks||[];
 const done=tasks.filter(t=>t.status==='مكتملة').length,open=tasks.filter(t=>!['مكتملة','ملغاة'].includes(t.status)).length;
 const cutoff=Date.now()-48*60*60*1000;
 const lateTasks=tasks.filter(t=>!['مكتملة','ملغاة'].includes(t.status)&&t.created_at&&Date.parse(t.created_at)<cutoff);
 const lateOrders=orders.filter(o=>!['مكتمل','ملغي'].includes(o.status)&&o.created_at&&Date.parse(o.created_at)<cutoff);
 $('smStaff').textContent=staff.length.toLocaleString('ar-SA');$('smDone').textContent=done.toLocaleString('ar-SA');$('smOpen').textContent=open.toLocaleString('ar-SA');
 $('smLateTasks').textContent=lateTasks.length.toLocaleString('ar-SA');$('smLateOrders').textContent=lateOrders.length.toLocaleString('ar-SA');
 $('smLateTaskList').innerHTML=lateTasks.map(t=>'<div class="task"><b>'+esc(t.title||'مهمة دون عنوان')+'</b><p>المسؤول: '+esc(t.assignee_name||'غير محدد')+' · الحالة: '+esc(t.status||'—')+'</p><small>تاريخ الإسناد: '+esc(formatDate(t.created_at))+'</small></div>').join('')||'<p class="muted">لا توجد مهام تجاوزت 48 ساعة.</p>';
 $('smLateOrderList').innerHTML=lateOrders.map(o=>'<div class="task"><div class="section-title"><b>طلب '+esc(o.daily_order_no||String(o.id).slice(0,8))+' — '+esc(o.customer_name||'عميل')+'</b><b>'+moneySAR(o.total)+'</b></div><p>الحالة: '+esc(o.status||'—')+'</p><p>الضمان: '+Number(o.warranty_days||1)+' يوم · الاسترجاع: '+Number(o.return_days||1)+' يوم</p><small>تاريخ الطلب: '+esc(formatDate(o.created_at))+' · آخر تحديث: '+esc(formatDate(o.updated_at))+'</small></div>').join('')||'<p class="muted">لا توجد طلبات تجاوزت 48 ساعة دون اكتمال.</p>';
 const filter=$('smFilter')?.value||'all',filtered=tasks.filter(t=>filter==='all'||t.status===filter);
 $('smTasks').innerHTML=filtered.map(t=>'<div class="task"><b>'+esc(t.title||'مهمة دون عنوان')+'</b><p>المسؤول: '+esc(t.assignee_name||'غير محدد')+' · الحالة: <b>'+esc(t.status||'—')+'</b></p><small>تاريخ الإسناد: '+esc(formatDate(t.created_at))+'</small>'+(t.description?'<p>'+esc(t.description)+'</p>':'')+'</div>').join('')||'<p class="muted">لا توجد مهام بهذه الحالة.</p>';
 $('smPeople').innerHTML=staff.map(p=>{const q=reviews.find(x=>x.id===p.id)||{},total=Number(q.total)||0,completed=Number(q.completed)||0,openCount=Number(q.open)||0;return '<div class="task"><b>'+esc(p.name)+'</b> — '+esc(roleName(p.role))+'<p>المهام: '+total+' · المكتملة: '+completed+' · المفتوحة: '+openCount+'</p><small>'+esc(p.department_name||'دون قسم محدد')+'</small></div>'}).join('')||'<p class="muted">لا يوجد أعضاء فريق نشطون.</p>';
 $('smUpdated').textContent='آخر تحديث: '+formatDate(staffMonitorData.loadedAt)+' · يعتبر التأخير بعد 48 ساعة من الإنشاء للمهام والطلبات غير المكتملة.';
}

async function loadBusinessAnalytics(){
 if(me?.role!=='owner')return;
 const note=$('baNote');note.textContent='جارٍ تحميل المؤشرات…';
 try{
  const d=await api('business-analytics'),f=d.forecast||{},t=d.totals||{};
  $('baVisitors').textContent=Number(t.visitors||0).toLocaleString('ar-SA');
  const vp=d.visitor_periods||{},fmtDate=x=>x?new Date(x+'T00:00:00').toLocaleDateString('ar-SA',{year:'numeric',month:'long',day:'numeric'}):'—';
  $('baVisitorsToday').textContent=Number(vp.today||0).toLocaleString('ar-SA');
  $('baVisitorsTodayDate').textContent=fmtDate(vp.today_date);
  $('baVisitorsWeek').textContent=Number(vp.week||0).toLocaleString('ar-SA');
  $('baVisitorsWeekDate').textContent='من '+fmtDate(vp.week_start)+' إلى '+fmtDate(vp.week_end);
  $('baVisitorsMonth').textContent=Number(vp.month||0).toLocaleString('ar-SA');
  $('baVisitorsMonthDate').textContent='من '+fmtDate(vp.month_start)+' إلى '+fmtDate(vp.month_end);
  $('baVisitorHistory').innerHTML=(d.visitor_history||[]).slice().reverse().map(x=>'<div class="task"><b>'+esc(fmtDate(x.day))+'</b> · عدد الزوار: <strong>'+Number(x.visitors||0).toLocaleString('ar-SA')+'</strong></div>').join('')||'<p class="muted">لا توجد بيانات زوار مسجلة بعد.</p>';
  $('baActive').textContent=Number(t.active_users||0).toLocaleString('ar-SA');
  $('baOrders').textContent=Number(t.submitted_orders||0).toLocaleString('ar-SA');
  $('baPaidOrders').textContent=Number(t.paid_orders||0).toLocaleString('ar-SA');
  $('baRevenue').textContent=moneySAR(t.paid_revenue||0);
  $('baCompletedValue').textContent=moneySAR(t.completed_value||0);
  $('baGrossProfit').textContent=moneySAR(t.estimated_gross_profit||0);
  $('baCostCoverage').textContent=Number(t.orders_with_known_costs||0).toLocaleString('ar-SA')+' طلب';
  $('baLegacyVisitors').textContent=Number(t.legacy_visitors||0).toLocaleString('ar-SA');
  $('baToday').textContent=moneySAR(f.today_revenue||0);
  $('baTomorrow').textContent=moneySAR(f.tomorrow_revenue||0);
  $('baTomorrowDate').textContent=f.tomorrow_date?'لليوم التالي: '+f.tomorrow_date:'يتحدث التاريخ تلقائياً كل يوم';
  $('baHistory').innerHTML=(d.history||[]).map(x=>'<div class="task"><b>'+esc(x.day)+'</b> · زوار '+Number(x.visitors||0)+' · نشطون '+Number(x.active_users||0)+' · طلبات '+Number(x.submitted_orders||0)+' · مدفوعة '+Number(x.paid_orders||0)+' · إيراد '+moneySAR(x.paid_revenue||0)+'</div>').join('')||'<p class="muted">لا توجد بيانات كافية بعد.</p>';
  const perf=d.performance||{},fmt=(key,digits=0)=>{const x=perf[key];return x&&x.samples?Number(x.average).toFixed(digits):'لا توجد قياسات بعد'},quality=(key,good,warning)=>{const x=perf[key];if(!x||!x.samples)return 'بانتظار البيانات';return x.average<=good?'جيد':x.average<=warning?'يحتاج تحسين':'بطيء'}; 
  $('baLcp').textContent=fmt('lcp')==='لا توجد قياسات بعد'?'—':fmt('lcp')+' ms';
  $('baInp').textContent=fmt('inp')==='لا توجد قياسات بعد'?'—':fmt('inp')+' ms';
  $('baCls').textContent=fmt('cls',3);
  $('baLoad').textContent=fmt('load')==='لا توجد قياسات بعد'?'—':fmt('load')+' ms';
  $('baPerfSamples').textContent=Object.values(perf).reduce((n,x)=>n+Number(x.samples||0),0).toLocaleString('ar-SA');
  $('baPerfNote').textContent='LCP: '+quality('lcp',2500,4000)+' · INP: '+quality('inp',200,500)+' · CLS: '+quality('cls',0.1,0.25)+'. القياسات مجهولة الهوية ومجمعة من زيارات الموقع خلال آخر 7 أيام.';
  note.textContent='هذه المؤشرات تخص الصفحة الرئيسية الجديدة store.html وطلبات store_orders فقط. بيانات الصفحة القديمة محفوظة كتاريخ منفصل ولا تدخل في التوقعات. توقع الإيراد مبني على مبالغ المتجر المحصلة فقط، والربح الإجمالي يُحسب للطلبات المكتملة التي لها تكلفة جملة مسجلة؛ ولا يمثل صافي ربح الشركة قبل المصروفات.';
 }catch(e){note.textContent='تعذر تحميل المؤشرات: '+e.message}
}
function areaClientCan(area,action){if(me?.role==='owner')return true;if(me?.role==='secret_agent')return action==='access'||action==='view';const saved=staffAreaPermissionData?.permissions?.[me?.id]?.[area];if(saved)return saved.access===true&&(action==='access'||saved.view===true)&&(action==='access'||action==='view'||saved[action]===true);const role=me?.role||'employee',defaults=staffAreaPermissionData?.defaults?.[role]?.[area];return !!(defaults&&defaults.access&&defaults[action])}
function applyAreaPermissionControls(){
 if(!me)return;
 $('pricesTab')?.classList.toggle('hidden',!(me.role==='owner'||me.role==='secret_agent'||areaClientCan('ads','view')));
 $('miceTab')?.classList.toggle('hidden',!(me.role==='owner'||me.role==='secret_agent'||areaClientCan('mice','view')));
 $('mouseAdminEditor')?.classList.toggle('hidden',!areaClientCan('mice','add')&&!areaClientCan('mice','edit'));
 $('savePricesButton')?.classList.toggle('hidden',!areaClientCan('ads','edit'));
 $('priceStart')?.toggleAttribute('readonly',!areaClientCan('ads','edit'));
 $('priceBoost')?.toggleAttribute('readonly',!areaClientCan('ads','edit'));
 $('pricePro')?.toggleAttribute('readonly',!areaClientCan('ads','edit'));
}
function renderRoleLab(){
 if(me?.role!=='owner')return;
 const select=$('roleLabSelect'),role=select?.value||'employee';
 const labels={owner:'رئيس التنفيذ',deputy_ceo:'نائب الرئيس التنفيذي',secret_agent:'العميل السري',manager:'المدير',deputy_manager:'نائب المدير',assistant_manager:'مساعد مدير القسم',employee:'الموظف'};
 const base=SFV_ROLE_AREAS[role]||[];
 const hidden=new Set(['orders','finance','invoices','audit','ownerData','roleLab','customers','reviews','accounts','rewardsSettings','ownerGuidance','ownerDashboard','staffMonitor','businessAnalytics']);
 const allowed=role==='owner'?base:base.filter(id=>{
  if(hidden.has(id))return false;
  if(['secretAgent','secretStaff','marketPrices'].includes(id))return role==='secret_agent';
  if(id==='secretRoom')return role==='secret_agent';
  if(['customerSuggestions','customerEngagement','customerFeatureRequests'].includes(id))return role==='deputy_ceo';
  if(id==='prices')return role==='secret_agent'||!!staffAreaPermissionData?.defaults?.[role]?.ads?.view;
  if(id==='miceAdmin')return role==='secret_agent'||!!staffAreaPermissionData?.defaults?.[role]?.mice?.view;
  return true;
 });
 const names=allowed.map(id=>SFV_MENU_LABELS[id]||id);
 $('roleLabSummary').innerHTML='<div class="stat">الرتبة<b style="font-size:18px">'+esc(labels[role]||role)+'</b></div><div class="stat">الأقسام المتاحة<b>'+allowed.length+'</b></div><div class="stat">الأقسام المحجوبة<b>'+Math.max(0,Object.keys(SFV_MENU_LABELS).length-allowed.length)+'</b></div>';
 $('roleLabSections').innerHTML=names.map(name=>'<div class="task"><span style="color:#55e6c1">✓</span> '+esc(name)+'</div>').join('')||'<p class="muted">لا توجد أقسام ظاهرة لهذه الرتبة.</p>';
 const caps={
 owner:['جميع أقسام الإدارة والبيانات الحساسة','إدارة الرتب والأقسام والحسابات','الخزنة والرواتب والفواتير','الموافقة النهائية على الطلبات الحساسة','إدارة الغرفة السرية والفريق السري'],
 deputy_ceo:['متابعة الأقسام والموظفين والمهام والتقارير','مساعد الإدارة متاح','لا وصول إلى خزنة الرئيس أو فواتيره','لا يغير رتب الحسابات أو صلاحيات رئيس التنفيذ'],
 secret_agent:['الغرفة السرية المشتركة مع رئيس التنفيذ','مساعد الإدارة ضمن السياق المحدود للعميل السري','إعداد طلبات التغيير وإرسالها للموافقة','لا وصول إلى الخزنة أو الفواتير ولا تنفيذ تغييرات حساسة دون موافقة'],
 manager:['إدارة موظفي قسمه والمهام والحضور والإجازات','مراجعة أداء فريق القسم','خصومات ضمن الحدود والفئات المسموحة','لا يغير رتب الحسابات ولا يدير الخزنة أو الفواتير'],
 deputy_manager:['متابعة فريق القسم والمهام والحضور والإجازات','صلاحيات ضمن نطاق القسم','لا يملك إدارة الرواتب أو تغيير الرتب'],
 assistant_manager:['دعم المدير ومتابعة المهام والحضور والإجازات','صلاحيات ضمن النطاق الممنوح له','لا يملك إدارة الرواتب أو تغيير الرتب'],
 employee:['المهام الشخصية والحضور والإجازات والملفات المسموحة','لا يملك إدارة الموظفين أو الأقسام أو البيانات المالية']
 }[role]||[];
 $('roleLabCapabilities').innerHTML=caps.map(x=>'<div class="task"><span style="color:#55e6c1">•</span> '+esc(x)+'</div>').join('');
}
function showTab(id,b){if(!sfvMenuAllowed(id))return;if(id==='reportArchive'&&me?.role!=='owner')return;if(id==='ownerData'&&me?.role!=='owner')return;if(id==='roleLab'&&me?.role!=='owner')return;if(['customerSuggestions','customerEngagement','customerFeatureRequests'].includes(id)&&!['owner','deputy_ceo'].includes(me?.role))return;if(id==='prices'&&me?.role!=='owner'&&me?.role!=='secret_agent'&&!areaClientCan('ads','view'))return;if(id==='miceAdmin'&&me?.role!=='owner'&&me?.role!=='secret_agent'&&!areaClientCan('mice','view'))return;if(['controlCenter','ownerGuidance','ownerDashboard','staffMonitor','businessAnalytics'].includes(id)&&me?.role!=='owner')return;if(id==='assistant'&&!['owner','deputy_ceo','secret_agent'].includes(me?.role))return;if(['secretAgent','secretStaff','marketPrices','secretRoom'].includes(id)&&!['owner','secret_agent'].includes(me?.role))return;['controlCenter','home','staff','tasks','departments','rooms','orders','prices','rewardsSettings','customers','reviews','suggestions','accounts','attendance','leaves','finance','files','invoices','reports','audit','assistant','reportArchive','ownerGuidance','ownerDashboard','staffMonitor','businessAnalytics','secretAgent','secretStaff','marketPrices','secretRoom','ownerData','roleLab','customerSuggestions','customerEngagement','customerFeatureRequests','storeManagement'].forEach(x=>{const el=$(x);if(el)el.classList.toggle('hidden',x!==id)});document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));if(b)b.classList.add('active');if(id==='controlCenter'&&me?.role==='owner')loadControlCenter();if(id==='customerSuggestions'&&['owner','deputy_ceo'].includes(me?.role))loadCustomerSuggestions();if(id==='customerEngagement'&&['owner','deputy_ceo'].includes(me?.role))loadCustomerEngagement();if(id==='customerFeatureRequests'&&['owner','deputy_ceo'].includes(me?.role))loadCustomerFeatureRequests();if(id==='secretStaff')loadSecretStaff();if(id==='ownerData'&&me?.role==='owner')loadOwnerData();if(id==='rooms')loadRooms();if(id==='orders'&&me?.role==='owner'){loadOrders();loadStorePolicy();}if(id==='prices')loadPrices();if(id==='miceAdmin')loadMiceAdmin();if(id==='rewardsSettings'&&me?.role==='owner')loadRewardSettings();if(id==='customers'&&me?.role==='owner')loadCustomers();if(id==='attendance')loadAttendance();if(id==='leaves')loadLeaves();if(id==='finance'&&me?.role==='owner')loadFinance();if(id==='files')loadEmployeeFiles();if(id==='invoices'&&me?.role==='owner')loadInvoices();if(id==='reports'&&['owner','deputy_ceo','manager'].includes(me?.role))loadReports();if(id==='audit'&&me?.role==='owner')loadAudit();if(id==='assistant'&&['owner','deputy_ceo','secret_agent'].includes(me?.role))refreshAdminAssistant();if(id==='ownerGuidance'&&me?.role==='owner')loadOwnerGuidance();if(id==='ownerDashboard'&&me?.role==='owner')loadOwnerDashboard();if(id==='staffMonitor'&&me?.role==='owner')loadStaffMonitor();if(id==='businessAnalytics'&&me?.role==='owner')loadBusinessAnalytics();if(id==='secretAgent')loadSecretAgentRequests();if(id==='marketPrices')loadMarketPriceProposals();if(id==='secretRoom')loadSecretRoom();if(id==='roleLab'&&me?.role==='owner')renderRoleLab()}
async function loadOwnerData(){
 if(me?.role!=='owner')return;
 const box=$('ownerDataList'),summary=$('ownerDataSummary');box.innerHTML='<p class="muted">جارٍ تحميل البيانات…</p>';
 try{
  const r=await api('owner-staff-data'),staff=r.staff||[],records=r.records||[];
  const totalAssigned=staff.reduce((n,x)=>n+x.assigned_tasks,0),totalCompleted=staff.reduce((n,x)=>n+x.completed_tasks,0);
  summary.innerHTML='<div class="stat">عدد الموظفين<b>'+staff.length+'</b></div><div class="stat">إجمالي المهام المسندة<b>'+totalAssigned+'</b></div><div class="stat">إجمالي المهام المكتملة<b>'+totalCompleted+'</b></div>';
  const perm=(p)=>{const names=[];if(p?.access)names.push('دخول');if(p?.view)names.push('عرض');if(p?.add)names.push('إضافة');if(p?.edit)names.push('تعديل');if(p?.delete)names.push('حذف');return names.length?names.join('، '):'لا توجد صلاحيات مخصصة'};
  box.innerHTML=staff.map(s=>'<div class="task" style="margin:10px 0"><div class="section-title"><div><b>'+esc(s.name)+'</b><div class="muted">رقم الموظف: '+esc(s.employee_number||'—')+' · البريد الإلكتروني: '+esc(s.email||'—')+' · واتساب: '+esc(s.whatsapp_phone||'غير مسجل')+'</div><div class="muted">'+esc(roleName(s.role))+' · '+(s.terminated_at?'مطرود':s.active?'نشط':'موقوف')+'</div>'+(s.terminated_at?'<div class="muted">سبب الطرد: '+esc(s.termination_reason||'لم يُسجّل سبب الطرد')+'</div><div class="muted">تاريخ الطرد: '+esc(formatDate(s.terminated_at))+'</div><button type="button" class="secondary" onclick="updateTerminationReason(\''+s.id+'\',\''+esc(s.termination_reason||'').replace(/\\/g,'\\').replace(/'/g,'\\\'')+'\')">تسجيل/تعديل سبب الطرد</button>':'')+'</div></div><span class="muted">المهام: '+s.assigned_tasks+' مسندة / '+s.completed_tasks+' مكتملة</span></div><div class="stats"><div class="stat">أيام الحضور المسجلة<b>'+Number(s.present_days||0)+'</b></div><div class="stat">أيام الغياب المسجلة<b>'+Number(s.absent_days||0)+'</b></div><div class="stat">إجمالي ساعات العمل<b>'+Number(s.work_hours||0).toFixed(1)+' ساعة</b></div><div class="stat">آخر دخول<b>'+(s.last_checkin?esc(formatDate(s.last_checkin)):'—')+'</b></div><div class="stat">آخر انصراف<b>'+(s.last_checkout?esc(formatDate(s.last_checkout)):'—')+'</b></div></div><div class="grid"><div><b>منطقة الإعلانات</b><p class="muted">'+esc(perm(s.permissions.ads))+'</p></div><div><b>قسم تسوق للمستقبل</b><p class="muted">'+esc(perm(s.permissions.mice))+'</p></div></div><div class="notice" style="margin-top:12px"><b>السجل السري للموظف</b><p class="muted">يسجل رئيس التنفيذ الإنجازات والمواقف الإيجابية، وكذلك الملاحظات والمخالفات عند الحاجة.</p><div class="field"><label>نوع السجل</label><select id="owner-record-type-'+s.id+'"><option value="merit">إنجاز / موقف إيجابي</option><option value="note">ملاحظة / مخالفة</option></select></div><div class="field"><label>التفاصيل</label><textarea id="owner-record-text-'+s.id+'" rows="2" maxlength="1000" placeholder="اكتب تفاصيل السجل..."></textarea></div><button type="button" onclick="addOwnerStaffRecord(\''+s.id+'\')">حفظ في السجل السري</button><div style="margin-top:10px"><b>السجل السابق</b>'+(records.filter(x=>x.user_id===s.id).map(x=>'<div class="task"><b>'+(x.record_type==='merit'?'إنجاز إيجابي':'ملاحظة / مخالفة')+'</b><p>'+esc(x.details)+'</p><small class="muted">'+esc(x.created_by_name||'رئيس التنفيذ')+' · '+esc(formatDate(x.created_at))+'</small></div>').join('')||'<p class="muted">لا توجد سجلات لهذا الموظف.</p>')+'</div></div></div>').join('')||'<p class="muted">لا توجد بيانات موظفين حتى الآن.</p>'
 }catch(e){box.textContent='تعذر تحميل البيانات: '+e.message;summary.innerHTML=''}
}
async function addOwnerStaffRecord(id){
 if(me?.role!=='owner')return;
 const type=$('owner-record-type-'+id)?.value,details=$('owner-record-text-'+id)?.value?.trim();
 if(!details||details.length<3)return alert('اكتب تفاصيل واضحة (3 أحرف على الأقل).');
 try{await api('owner-staff-records',{method:'POST',body:JSON.stringify({user_id:id,record_type:type,details})});alert('تم حفظ السجل السري للموظف.');await loadOwnerData()}catch(e){alert(e.message)}
}
async function refresh(){try{
 const [dashboard,areaPermissions]=await Promise.all([api('dashboard'),api('staff-area-permissions').catch(()=>null)]);
 data=dashboard;staffAreaPermissionData=areaPermissions;applyRoleAreaVisibility();applyAreaPermissionControls();renderSFVWorkspace();
 $('staffCount').textContent=data.staff.filter(s=>!s.terminated_at&&s.active).length;
 const self=data.staff.find(x=>x.id===me.id)||me;const p=$('sfvMyPhoto');if(p)sfvApplyPhoto(p,self.profile_photo_data);$('sfvMyName')&&($('sfvMyName').textContent=self.name||'ملفي الشخصي');$('sfvMyRole')&&($('sfvMyRole').textContent=roleName(self.role)+(self.department_name?' · '+self.department_name:''));$('sfvKpiStaff')&&($('sfvKpiStaff').textContent=String(data.staff.filter(x=>x.active&&!x.terminated_at).length));$('sfvKpiTasks')&&($('sfvKpiTasks').textContent=String(data.tasks.length));const sfDone=data.tasks.filter(x=>x.status==='مكتملة').length,sfOpen=data.tasks.filter(x=>!['مكتملة','ملغاة'].includes(x.status)).length;$('sfvKpiDone')&&($('sfvKpiDone').textContent=String(sfDone));$('sfvKpiOpen')&&($('sfvKpiOpen').textContent=String(sfOpen));$('sfvDeleteAllPhotos')?.classList.toggle('hidden',me.role!=='owner');
 const activeStaff=data.staff.filter(x=>x.active&&!x.terminated_at);const taskGroups=[{label:'مكتملة',count:data.tasks.filter(x=>x.status==='مكتملة').length},{label:'قيد التنفيذ',count:data.tasks.filter(x=>!['مكتملة','ملغاة'].includes(x.status))},{label:'ملغاة',count:data.tasks.filter(x=>x.status==='ملغاة').length}];const taskTotal=Math.max(1,data.tasks.length);const taskChart=$('sfvTaskChart');if(taskChart)taskChart.innerHTML=taskGroups.map(g=>'<div class="sfv-bar-row"><span>'+g.label+'</span><div class="sfv-bar-track"><div class="sfv-bar-fill" style="width:'+Math.round(g.count/taskTotal*100)+'%"></div></div><b>'+g.count+'</b></div>').join('')+'<small class="muted">الإجمالي: '+data.tasks.length+' مهمة</small>';const roleCounts={};activeStaff.forEach(x=>{const label=roleName(x.role);roleCounts[label]=(roleCounts[label]||0)+1});const maxRole=Math.max(1,...Object.values(roleCounts));const roleChart=$('sfvRoleChart');if(roleChart)roleChart.innerHTML=Object.entries(roleCounts).map(([label,count])=>'<div class="sfv-bar-row"><span>'+esc(label)+'</span><div class="sfv-bar-track"><div class="sfv-bar-fill" style="width:'+Math.round(count/maxRole*100)+'%"></div></div><b>'+count+'</b></div>').join('')||'<p class="muted">لا توجد بيانات فريق متاحة لهذا الحساب.</p>';const feed=$('sfvActivityFeed');if(feed)feed.innerHTML=(data.activity||[]).slice(0,6).map(x=>'<div class="sfv-activity-item">'+(x.user_name?'<b>'+esc(x.user_name)+'</b> · ':'')+esc(x.message)+'<small>'+esc(formatDate(x.created_at))+'</small></div>').join('')||'<p class="muted">لا توجد نشاطات متاحة لهذا الحساب.</p>';const personal=$('sfvPersonalSummary');if(personal)personal.innerHTML='<p>المهام المكتملة: <b>'+sfDone+'</b></p><p>المهام المفتوحة: <b>'+sfOpen+'</b></p><p>حالة الحساب: <b>'+(self.active?'نشط':'موقوف')+'</b></p><p>القسم: <b>'+esc(self.department_name||'غير محدد')+'</b></p>';

 $('taskCount').textContent=data.tasks.length;$('deptCount').textContent=data.departments.length;$('ownerStats').classList.toggle('hidden',me.role!=='owner');$('ownerDataTab')?.classList.toggle('hidden',me.role!=='owner');$('roleLabTab')?.classList.toggle('hidden',me.role!=='owner');
 $('staffCreate').classList.toggle('hidden',!data.permissions.manage_staff);
 $('taskCreate').classList.toggle('hidden',!data.permissions.assign_tasks);
 $('deptAdmin').classList.toggle('hidden',me.role!=='owner');
 $('newDept').innerHTML=data.departments.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+'</option>').join('');
 const taskRanks={owner:0,deputy_ceo:1,manager:2,deputy_manager:3,assistant_manager:4,employee:5};$('taskAssignee').innerHTML=data.staff.filter(s=>s.active&&!s.terminated_at&&taskRanks[s.role]>taskRanks[me.role]).map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+' — '+esc(roleName(s.role))+'</option>').join('');
 $('roomCreate').classList.toggle('hidden',!['owner','deputy_ceo'].includes(me.role));
 $('staffList').innerHTML=data.staff.map(s=>{
  const isTerminated=!!s.terminated_at;
  const actions=!isTerminated&&s.role!=='owner'&&['owner','manager'].includes(me.role)?' <button class="secondary" onclick="toggleStaff(\''+s.id+'\','+(!s.active)+')">'+(s.active?'إيقاف':'تفعيل')+'</button> <button style="background:#9b3038;color:white" onclick="terminateStaff(\''+s.id+'\')">فصل نهائي</button>':'';
  const photoAction=me.role==='owner'&&s.profile_photo_data?'<button class="secondary" onclick="sfvDeleteStaffPhoto(\''+s.id+'\')">حذف الصورة</button>':'';
  const ownerControls=me.role==='owner'&&s.role!=='owner'&&!isTerminated?'<div class="row" style="margin-top:8px"><input id="staff-whatsapp-'+s.id+'" type="tel" value="'+esc(s.whatsapp_phone||'')+'" placeholder="رقم واتساب +966..." aria-label="رقم واتساب الموظف"><button class="secondary" onclick="updateStaffWhatsApp(\''+s.id+'\')">حفظ رقم واتساب</button><select id="role-'+s.id+'"><option value="deputy_ceo" '+(s.role==='deputy_ceo'?'selected':'')+'>نائب الرئيس التنفيذي</option><option value="secret_agent" '+(s.role==='secret_agent'?'selected':'')+'>عميل سري</option><option value="manager" '+(s.role==='manager'?'selected':'')+'>مدير قسم</option><option value="deputy_manager" '+(s.role==='deputy_manager'?'selected':'')+'>نائب المدير</option><option value="assistant_manager" '+(s.role==='assistant_manager'?'selected':'')+'>مساعد المدير</option><option value="employee" '+(s.role==='employee'?'selected':'')+'>موظف</option></select><select id="dept-'+s.id+'">'+data.departments.map(d=>'<option value="'+esc(d.id)+'" '+(s.department_id===d.id?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select><button onclick="updateStaff(\''+s.id+'\')">حفظ الرتبة والقسم</button><button class="secondary" onclick="resetStaffPassword(\''+s.id+'\')">إعادة كلمة المرور</button>'+(s.role!=='secret_agent'?'<button class="secondary" onclick="editAreaPermissions(\''+s.id+'\')">صلاحيات مناطق العمل</button>':'')+'</div>':'';
  return '<div class="task"><div class="sfv-staff-card"><img class="sfv-avatar" alt="صورة الموظف" src="'+sfvSafePhotoSrc(s.profile_photo_data)+'" onerror="sfvPhotoDecodeFallback(this)"><div><b>'+esc(s.name)+'</b><div class="muted">واتساب: '+esc(s.whatsapp_phone||'غير مسجل')+'</div><small>'+esc(roleName(s.role))+' — '+esc(s.department_name||'')+'</small></div></div><span class="muted">'+(isTerminated?'مفصول نهائياً':s.active?'نشط':'موقوف')+'</span>'+(isTerminated?'<p class="muted">تاريخ الفصل: '+esc(formatDate(s.terminated_at))+(s.termination_reason?' · السبب: '+esc(s.termination_reason):'')+'</p>':'')+actions+photoAction+ownerControls+'</div>';
 }).join('')||'لا يوجد موظفون.';
 $('taskList').innerHTML=data.tasks.map(t=>{
  const ranks={owner:0,deputy_ceo:1,manager:2,deputy_manager:3,assistant_manager:4,employee:5};
  const eligible=data.staff.filter(x=>x.active&&!x.terminated_at&&ranks[x.role]>ranks[me.role]&&x.department_id===t.department_id);
  const move=(['owner','deputy_ceo','manager','deputy_manager','assistant_manager'].includes(me.role)&&t.status!=='مكتملة'&&t.status!=='ملغاة'&&eligible.length)?'<div class="row" style="margin-top:8px"><select id="reassign-'+t.id+'">'+eligible.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===t.assignee_id?'selected':'')+'>'+esc(x.name)+' — '+esc(roleName(x.role))+'</option>').join('')+'</select><button class="secondary" onclick="reassignTask(\''+t.id+'\')">نقل المهمة</button></div>':'';
  const canSubmit=t.assignee_id===me.id&&!['مكتملة','ملغاة','بانتظار اعتماد الإنجاز'].includes(t.status);
  const canReview=t.approval_by===me.id&&t.status==='بانتظار اعتماد الإنجاز';
  const review=canReview?'<div class="row" style="margin-top:8px"><button onclick="reviewTask(\''+t.id+'\',\'approve\')">اعتماد الإنجاز</button><button class="secondary" onclick="reviewTask(\''+t.id+'\',\'return\')">إعادة للمكلّف</button></div>':'';
  return '<div class="task"><b>'+esc(t.title)+'</b><p>'+esc(t.description||'')+'</p><small>المكلّف: '+esc(t.assignee_name||'غير مسند')+' · الحالة: <b>'+esc(t.status)+'</b></small>'+(t.assigned_by_name?'<p class="muted">كلّف بها: '+esc(t.assigned_by_name)+'</p>':'')+(t.status==='بانتظار اعتماد الإنجاز'?'<p class="muted">بانتظار اعتماد: '+esc(t.approval_by_name||'رئيس التنفيذ')+' · '+esc(formatDate(t.submitted_at))+'</p>':'')+(t.completion_note?'<p class="muted">ملاحظة: '+esc(t.completion_note)+'</p>':'')+(canSubmit?'<button class="secondary" onclick="submitTask(\''+t.id+'\')">إبلاغ عن إنجاز المهمة</button>':'')+review+(me.role==='owner'&&t.status!=='ملغاة'&&t.status!=='مكتملة'?'<div style="margin-top:10px"><button type="button" style="background:#9b3038;color:white;width:100%" onclick="cancelTask(\''+t.id+'\')">إلغاء المهمة</button></div>':'')+move+'</div>';
 }).join('')||'لا توجد مهام.';
 $('deptList').innerHTML=data.departments.map(d=>'<div class="task">'+esc(d.name)+'</div>').join('');
 $('activity').classList.toggle('hidden',!['owner','manager'].includes(me.role));$('activity').innerHTML='<h3>سجل النشاطات</h3>'+(data.activity.map(a=>'<div class="task">'+(a.user_name?'<b>'+esc(a.user_name)+'</b> — ':'')+esc(a.message)+' <small>'+esc(formatDate(a.created_at))+'</small></div>').join('')||'<p class="muted">لا توجد نشاطات مسجلة بعد.</p>');
 for(const option of $('newRole').options)option.hidden=me.role!=='owner'&&option.value!=='employee';const owner=me.role==='owner';$('reviewsTab').classList.toggle('hidden',!['owner','manager'].includes(me.role));$('summaryOpen').classList.toggle('hidden',!owner);$('ownerTools').classList.toggle('hidden',!owner);$('ownerPrivateNote').classList.toggle('hidden',owner);$('ordersTab').classList.toggle('hidden',!owner);$('customersTab').classList.toggle('hidden',!owner);
 $('accountsTab').classList.toggle('hidden',!['owner','manager'].includes(me.role));$('financeTab').classList.toggle('hidden',!owner);$('filesTab').classList.toggle('hidden',false);$('invoicesTab').classList.toggle('hidden',!owner);$('reportsTab').classList.toggle('hidden',!['owner','deputy_ceo','manager'].includes(me.role));$('auditTab').classList.toggle('hidden',me.role!=='owner');if(owner)void Promise.allSettled([loadOrders(),loadCustomers()]);$('ownerSalaryPanel').classList.toggle('hidden',me.role!=='owner');$('ownerPaymentPanel').classList.toggle('hidden',me.role!=='owner');if(['owner','manager'].includes(me.role))void Promise.allSettled([loadPayroll(),loadMyPayslip(),loadReviews(),loadSuggestions()]);else void loadMyPayslip();$('reviewUser').innerHTML=data.staff.filter(x=>['manager','assistant_manager','employee'].includes(x.role)&&x.active&&!x.terminated_at).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' — '+roleName(x.role)+'</option>').join('');
 }catch(e){alert(e.message)}}
async function createStaff(){try{await api('staff',{method:'POST',body:JSON.stringify({name:$('newName').value,email:$('newEmail').value,whatsapp_phone:$('newWhatsapp').value,password:$('newPass').value,role:$('newRole').value,department_id:$('newDept').value})});$('newName').value='';$('newEmail').value='';$('newWhatsapp').value='';$('newPass').value='';alert('تم إنشاء الحساب');await refresh()}catch(e){alert(e.message)}}
async function toggleStaff(id,active){try{await api('staff/'+id,{method:'PATCH',body:JSON.stringify({active})});await refresh()}catch(e){alert(e.message)}}
async function updateStaff(id){
 const person=data.staff.find(x=>x.id===id);if(!person||me?.role!=='owner')return;
 const role=$('role-'+id).value,department_id=$('dept-'+id).value;
 const department=data.departments.find(d=>d.id===department_id);
 const oldRole=roleName(person.role),newRole=roleName(role),oldDept=person.department_name||'غير محدد',newDept=department?.name||'غير محدد';
 if(role===person.role&&department_id===(person.department_id||''))return alert('لم يتم اختيار أي تغيير.');
 const changes=[];if(role!==person.role)changes.push('الرتبة: '+oldRole+' ← '+newRole);if(department_id!==(person.department_id||''))changes.push('القسم: '+oldDept+' ← '+newDept);
 if(!confirm('تأكيد تحديث ملف الموظف '+person.name+'؟\\n\\n'+changes.join('\\n')+'\\n\\nسيتم تطبيق صلاحيات الرتبة الجديدة وتسجيل التغيير في سجل الرقابة.'))return;
 try{await api('staff/'+id,{method:'PATCH',body:JSON.stringify({role,department_id})});alert('تم تحديث ملف الموظف بنجاح.');await refresh()}catch(e){alert(e.message)}
}
async function editAreaPermissions(id){
 try{
  const r=await api('staff-area-permissions');staffAreaPermissionData=r;
  const person=data.staff.find(x=>x.id===id);if(!person)return;
  const saved=r.permissions?.[id]||r.defaults?.[person.role]||{};
  const make=(area,label)=>{const p=saved[area]||{access:false,view:false,add:false,edit:false,delete:false},keys=area==='ads'?[['access','السماح بالدخول'],['view','العرض'],['add','الإضافة'],['edit','تعديل أسعار الباقات']]:[['access','السماح بالدخول'],['view','العرض'],['add','الإضافة'],['edit','التعديل'],['delete','الحذف']],blocked=person.role==='manager'?(area==='ads'?['edit','delete']:['delete']):[];return '<div class="task"><h4>'+label+'</h4>'+keys.map(([k,l])=>'<label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="perm-'+id+'-'+area+'-'+k+'" '+(p[k]?'checked':'')+(blocked.includes(k)?' disabled':'')+'> '+l+(blocked.includes(k)?' <small>(غير متاح لرتبة المدير)</small>':'')+'</label>').join('')+'</div>'};
  const menuDefaults=new Set(SFV_ROLE_AREAS[person.role]||['home','tasks','attendance','files']),menuSaved=saved.sections||{};
  const menuControls='<div class="task"><h4>صلاحيات أقسام القائمة</h4><p class="muted">تُحدد الأقسام المسموح بها لهذا الموظف، ولا يمكن تجاوز حدود رتبته.</p>'+Object.entries(SFV_MENU_LABELS).filter(([key])=>!['home','orders','finance','invoices','audit','ownerData','customers','reviews','accounts','rewardsSettings','assistant','ownerGuidance','ownerDashboard','staffMonitor','businessAnalytics','secretAgent','secretStaff','marketPrices'].includes(key)).map(([key,label])=>'<label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="perm-'+id+'-section-'+key+'" '+((Object.prototype.hasOwnProperty.call(menuSaved,key)?menuSaved[key]===true:menuDefaults.has(key))?'checked':'')+(!menuDefaults.has(key)?' disabled':'')+'> '+esc(label)+(menuDefaults.has(key)?'':' <small>(غير متاح لهذه الرتبة)</small>')+'</label>').join('')+'</div>';
  const content='<div class="notice"><b>صلاحيات '+esc(person.name)+'</b><p>يمكنك تحديد الأقسام ومناطق العمل، مع بقاء صلاحيات الرتبة والقسم هي الحد الأعلى.</p></div>'+menuControls+make('ads','منطقة الإعلانات')+make('mice','منطقة تسوق للمستقبل')+'<button type="button" id="saveAreaPermissionsBtn">حفظ الصلاحيات</button>';
  const panel=$('areaPermissionEditor');panel.innerHTML=content;$('saveAreaPermissionsBtn').addEventListener('click',()=>saveAreaPermissions(id));panel.classList.remove('hidden');panel.scrollIntoView({behavior:'smooth',block:'start'});
 }catch(e){alert('تعذر تحميل صلاحيات المناطق: '+e.message)}
}
async function saveAreaPermissions(id){
 const permissions={sections:{}};for(const [key] of Object.entries(SFV_MENU_LABELS)){const input=$('perm-'+id+'-section-'+key);if(input)permissions.sections[key]=!!input.checked;}for(const area of ['ads','mice']){permissions[area]={};for(const key of ['access','view','add','edit','delete'])permissions[area][key]=!!$('perm-'+id+'-'+area+'-'+key)?.checked;}
 try{await api('staff-area-permissions',{method:'PUT',body:JSON.stringify({user_id:id,permissions})});alert('تم حفظ صلاحيات مناطق العمل.');$('areaPermissionEditor').classList.add('hidden');await refresh()}catch(e){alert(e.message)}
}
async function terminateStaff(id){const confirmed=confirm('تأكيد فصل هذا الحساب نهائياً؟ سيتم منع دخوله وإلغاء جلساته، مع الاحتفاظ بمهامه وسجلاته. لا يمكن إعادة تفعيل الحساب بعد الفصل.');if(!confirmed)return;const reason=prompt('اكتب سبب الفصل بوضوح (مطلوب، 5 أحرف على الأقل):');if(reason===null)return;if(reason.trim().length<5)return alert('يجب كتابة سبب واضح للفصل (5 أحرف على الأقل).');try{await api('staff/'+id+'/terminate',{method:'POST',body:JSON.stringify({reason:reason.trim()})});alert('تم فصل الحساب وتسجيل السبب.');await refresh()}catch(e){alert(e.message)}}
async function updateTerminationReason(id,current=''){if(me?.role!=='owner')return;const reason=prompt('اكتب سبب الفصل أو صحّح السبب المسجل:',current);if(reason===null)return;if(reason.trim().length<5)return alert('يجب كتابة سبب واضح (5 أحرف على الأقل).');try{await api('staff/'+id+'/termination-reason',{method:'POST',body:JSON.stringify({reason:reason.trim()})});alert('تم حفظ سبب الفصل.');await loadOwnerData()}catch(e){alert(e.message)}}
async function resetStaffPassword(id){const password=prompt('أدخل كلمة مرور مؤقتة جديدة (12 خانة على الأقل):');if(password===null)return;if(password.length<12)return alert('يجب أن تكون 12 خانة على الأقل.');try{await api('staff/'+id+'/reset-password',{method:'POST',body:JSON.stringify({password})});alert('تم تغيير كلمة المرور وإلغاء جلسات الحساب السابق.')}catch(e){alert(e.message)}}
async function loadSecretStaff(){
 if(!['owner','secret_agent'].includes(me?.role))return;
 try{const r=await api('secret-staff');const rows=r.staff||[];$('secretStaffCount').textContent='عدد الموظفين السريين: '+rows.length+' من 7';$('secretStaffList').innerHTML=rows.map(x=>'<div class="task"><b>'+esc(x.name)+'</b><div class="muted">واتساب: '+esc(x.whatsapp_phone||'غير مسجل')+'</div><small class="muted"> · '+(x.active?'نشط':'غير نشط')+' · '+esc(formatDate(x.created_at))+'</small></div>').join('')||'<p class="muted">لا يوجد موظفون سريون حتى الآن.</p>'}catch(e){$('secretStaffList').textContent=e.message}
}
async function createSecretStaff(){
 if(me?.role!=='owner')return;
 const name=$('secretStaffName').value.trim(),email=$('secretStaffEmail').value.trim(),whatsapp_phone=$('secretStaffWhatsapp').value.trim(),password=$('secretStaffPassword').value;
 try{await api('secret-staff',{method:'POST',body:JSON.stringify({name,email,whatsapp_phone,password})});$('secretStaffName').value='';$('secretStaffEmail').value='';$('secretStaffWhatsapp').value='';$('secretStaffPassword').value='';alert('تمت إضافة الموظف السري.');await loadSecretStaff()}catch(e){alert(e.message)}
}
function secretAgentRequestSummary(x){
 try{const d=JSON.parse(x.details);if(d?.sfv_action==='prices'){const p=d.payload?.prices||{};return 'تعديل أسعار الباقات: الانطلاقة '+moneySAR(p.start)+'، التعزيز '+moneySAR(p.boost)+'، الاحترافية '+moneySAR(p.pro)+'. لن تتغير الأسعار إلا بعد موافقتك.'}if(d?.sfv_action==='mice'){const items=Array.isArray(d.payload?.items)?d.payload.items:[];return 'تحديث قائمة الماوسات ('+items.length+' منتج): '+items.map(m=>String(m.name||'منتج')+' — '+moneySAR(m.price)).join('، ')+'. لن تتغير القائمة إلا بعد موافقتك.'}}catch{}return x.details||'طلب مراجعة'}

async function loadMarketPriceWatch(force=false){
 if(me?.role!=='owner')return;
 const panel=$('marketWatchPanel'),list=$('marketWatchList'),summary=$('marketWatchSummary');if(!panel||!list)return;
 panel.classList.remove('hidden');
 try{
  const r=await api('market-watch'+(force?'?refresh=1':''));
  const sources=r.sources||[];
  summary.innerHTML='<div class="stat">روابط المراقبة<b>'+sources.length+'</b></div><div class="stat">تم رصدها الآن<b>'+Number(r.checked_now||0)+'</b></div><div class="stat">دورة التحديث<b>48 ساعة</b></div><div class="stat">آخر استجابة<b>'+esc(formatDate(r.checked_at))+'</b></div>';
  const category={mice:'ماوسات',ram:'رامات',storage:'تخزين',cpu:'معالجات',gpu:'كروت شاشة'};
  list.innerHTML=sources.map(x=>'<article class="task" style="margin:8px 0"><div class="section-title"><b>'+esc(x.product_name)+'</b><span class="vs-badge">'+esc(x.status)+'</span></div><p>المتجر: '+esc(x.store_label)+' · الفئة: '+esc(category[x.product_type]||x.product_type)+'</p><p>السعر المرصود: <b>'+(x.last_price===null?'غير متاح':moneySAR(x.last_price))+'</b> · الرصد السابق: '+(x.previous_price===null?'لا يوجد':moneySAR(x.previous_price))+'</p><small class="muted">آخر فحص: '+esc(formatDate(x.last_checked_at))+' · عدد السجلات: '+Number(x.history_count||0)+'</small>'+(x.last_error?'<p class="muted">'+esc(x.last_error)+'</p>':'')+'<p><a href="'+esc(x.source_url)+'" target="_blank" rel="noopener noreferrer">فتح صفحة المنتج</a></p></article>').join('')||'<p class="muted">لم تضف منتجات للمراقبة بعد.</p>';
  const options=[...(window.marketWatchMice||[]),...(window.marketWatchCatalog||[])];
  const sel=$('marketWatchProduct');if(sel){const old=sel.value;sel.innerHTML=options.map(x=>'<option value="'+esc(x.type+':'+x.id)+'">'+esc(x.name+' — '+moneySAR(x.price))+'</option>').join('');if(old&&[...sel.options].some(o=>o.value===old))sel.value=old}
  $('marketWatchMessage').textContent='تم تحميل المرصد. فُحصت '+Number(r.checked_now||0)+' صفحة مستحقة؛ لا تتغير أسعار البيع تلقائياً.';
 }catch(e){list.textContent='تعذر تحميل المرصد: '+e.message}
}
async function saveMarketWatchSource(){
 if(me?.role!=='owner')return;
 const [type,...ids]=($('marketWatchProduct').value||'').split(':'),product_id=ids.join(':'),store_label=$('marketWatchStore').value.trim(),source_url=$('marketWatchUrl').value.trim();
 if(!product_id||!store_label||!source_url){$('marketWatchMessage').textContent='اختر المنتج وأدخل اسم المتجر والرابط.';return}
 try{const r=await api('market-watch',{method:'POST',body:JSON.stringify({product_type:type,product_id,store_label,source_url})});$('marketWatchStore').value='';$('marketWatchUrl').value='';$('marketWatchMessage').textContent=r.message;await loadMarketPriceWatch()}catch(e){$('marketWatchMessage').textContent=e.message}
}

async function loadMarketPriceProposals(){
 if(!['owner','secret_agent'].includes(me?.role))return;
 const list=$('marketPriceProposalList');if(!list)return;
 $('marketPriceAgentForm')?.classList.toggle('hidden',me.role!=='secret_agent');
 $('marketPriceSimulationForm')?.classList.toggle('hidden',me.role!=='owner');
 $('marketCatalogForm')?.classList.toggle('hidden',me.role!=='owner');
 $('marketComparisonForm')?.classList.toggle('hidden',me.role!=='owner');$('marketComparisonHistory')?.classList.toggle('hidden',me.role!=='owner');
 list.textContent='جارٍ تحميل اقتراحات أسعار السوق…';
 try{
  const [r,m,c]=await Promise.all([api('market-price-proposals'),api('mice'),api('market-price-catalog')]);
  const options=[...(m.mice||[]).map(x=>({id:x.id,type:'mice',name:x.name,price:x.price})),...(c.items||[]).map(x=>({id:x.id,type:x.product_type,name:x.name,price:x.current_price}))];
  const fillSelect=(id)=>{const select=$(id);if(!select)return;const old=select.value;select.innerHTML=options.map(x=>'<option value="'+esc(x.type+':'+x.id)+'">'+esc(({mice:'ماوس',ram:'الذاكرة العشوائية',storage:'وحدات التخزين',cpu:'المعالج',gpu:'معالج الرسوميات'})[x.type]+' · '+x.name+' — '+moneySAR(x.price))+'</option>').join('');if(old&&[...select.options].some(o=>o.value===old))select.value=old;};
  if(me.role==='secret_agent')fillSelect('marketProductSelect');
  if(me.role==='owner')fillSelect('marketSimulationProductSelect');
  if(me.role==='owner'){const sel=$('mcProduct');if(sel){const old=sel.value;sel.innerHTML=(c.items||[]).map(x=>'<option value="'+esc(x.product_type+':'+x.id)+'">'+esc(x.name+' — '+moneySAR(x.current_price))+'</option>').join('');if(old&&[...sel.options].some(o=>o.value===old))sel.value=old;}await loadMarketComparisons()}
  for(const id of ['marketObservedAt','marketSimulationObservedAt'])if($(id)&&!$(id).value)$(id).value=new Date(Date.now()+3*60*60*1000).toISOString().slice(0,10);
  if(me.role==='owner'){window.marketWatchMice=(m.mice||[]).map(x=>({id:x.id,type:'mice',name:x.name,price:x.price}));window.marketWatchCatalog=(c.items||[]).map(x=>({id:x.id,type:x.product_type,name:x.name,price:x.current_price}));await loadMarketPriceWatch();}
  const proposals=r.proposals||[];
  list.innerHTML=proposals.map(x=>'<article class="task"><div class="section-title"><b>'+esc(x.product_name)+'</b><span class="vs-badge">'+esc(x.status)+'</span></div><p>الفئة: '+esc(({mice:'ماوسات',ram:'الذاكرة العشوائية',storage:'وحدات التخزين',cpu:'معالجات',gpu:'كروت شاشة'})[x.product_type]||'ماوسات')+' · السعر الحالي: <b>'+moneySAR(x.old_price)+'</b> · سعر السوق المرصود: <b>'+moneySAR(x.market_price)+'</b> · أساس المقارنة: <b>'+moneySAR(Math.min(Number(x.old_price),Number(x.market_price)))+'</b> · الخصم المحدد: <b>'+moneySAR(x.discount_amount)+'</b> · السعر المقترح: <b>'+moneySAR(x.proposed_price)+'</b></p><p>المصدر: '+esc(x.source_name)+' · <a href="'+esc(x.source_url)+'" target="_blank" rel="noopener noreferrer">فتح المصدر</a></p><small>تاريخ الرصد: '+esc(x.observed_at)+' · أُرسل: '+esc(formatDate(x.created_at))+(x.submitted_by_name?' · بواسطة '+esc(x.submitted_by_name):'')+'</small>'+(x.simulation?'<p class="muted">محاكاة تجريبية محفوظة للمراجعة التقنية فقط؛ لا يمكن اعتمادها ولا تغيّر سعر أي منتج.</p>':(me.role==='owner'&&x.status==='بانتظار موافقة الرئيس التنفيذي'?'<div class="row"><button data-id="'+esc(x.id)+'" data-status="موافق عليه" onclick="reviewMarketPriceProposal(this.dataset.id,this.dataset.status)">موافقة وتحديث السعر</button><button class="secondary" data-id="'+esc(x.id)+'" data-status="مرفوض" onclick="reviewMarketPriceProposal(this.dataset.id,this.dataset.status)">رفض الاقتراح</button></div>':''))+(x.review_note?'<p class="muted">ملاحظة المراجعة: '+esc(x.review_note)+'</p>':'')+'</article>').join('')||'<p class="muted">لا توجد اقتراحات أسعار حتى الآن.</p>';
  return me.role==='owner'?proposals.filter(x=>x.status==='بانتظار موافقة الرئيس التنفيذي'&&!x.simulation).length:0;
 }catch(e){list.textContent='تعذر تحميل الاقتراحات: '+e.message;return 0}
}
async function submitMarketPriceProposal(){
 if(me?.role!=='secret_agent')return;
 const selected=$('marketProductSelect').value.split(':'),payload={product_type:selected[0],product_id:selected.slice(1).join(':'),market_price:Number($('marketObservedPrice').value),source_name:$('marketSourceName').value.trim(),source_url:$('marketSourceUrl').value.trim(),observed_at:$('marketObservedAt').value};
 if(!payload.product_id||!Number.isFinite(payload.market_price)||payload.market_price<1||!payload.source_name||!payload.source_url||!payload.observed_at)return alert('أكمل بيانات المنتج والسعر والمصدر والتاريخ.');
 try{const r=await api('market-price-proposals',{method:'POST',body:JSON.stringify(payload)});$('marketPriceAgentMessage').innerHTML='<div class="notice">تم إرسال الاقتراح للمراجعة. السعر الحالي '+moneySAR(r.old_price)+'، والسعر المقترح '+moneySAR(r.proposed_price)+'. لم يتغير سعر البيع.</div>';$('marketObservedPrice').value='';$('marketSourceName').value='';$('marketSourceUrl').value='';await loadMarketPriceProposals()}catch(e){$('marketPriceAgentMessage').innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}
}
async function submitMarketPriceSimulation(){
 if(me?.role!=='owner')return;
 const selected=$('marketSimulationProductSelect').value.split(':'),payload={product_type:selected[0],product_id:selected.slice(1).join(':'),market_price:Number($('marketSimulationObservedPrice').value),source_name:$('marketSimulationSourceName').value.trim(),source_url:$('marketSimulationSourceUrl').value.trim(),observed_at:$('marketSimulationObservedAt').value,simulation:true};
 const out=$('marketPriceSimulationMessage');
 if(!payload.product_id||!Number.isFinite(payload.market_price)||payload.market_price<1||!payload.source_name||!payload.source_url||!payload.observed_at){out.textContent='أكمل بيانات المنتج والسعر والمصدر والتاريخ.';return}
 try{const r=await api('market-price-proposals',{method:'POST',body:JSON.stringify(payload)});out.innerHTML='<div class="notice">نجحت المحاكاة. السعر الحالي '+moneySAR(r.old_price)+' والسعر المقترح '+moneySAR(r.proposed_price)+'. لم يتغير أي سعر فعلي.</div>';$('marketSimulationObservedPrice').value='';$('marketSimulationSourceName').value='';$('marketSimulationSourceUrl').value='';await loadMarketPriceProposals()}catch(e){out.innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}
}
async function addMarketPriceCatalogItem(){
 if(me?.role!=='owner')return;
 const payload={category:$('marketCatalogCategory').value,name:$('marketCatalogName').value.trim(),current_price:Number($('marketCatalogCurrentPrice').value),discount_amount:Number($('marketCatalogDiscount').value)};
 const out=$('marketCatalogMessage');
 if(!payload.name||!Number.isFinite(payload.current_price)||payload.current_price<1){out.textContent='أدخل اسم المنتج وسعره الحالي.';return}
 try{await api('market-price-catalog',{method:'POST',body:JSON.stringify(payload)});$('marketCatalogName').value='';$('marketCatalogCurrentPrice').value='';out.textContent='تمت إضافة المنتج إلى كتالوج مراجعة الأسعار. أعد تحميل القائمة لإظهاره في نموذج الرصد.';await loadMarketPriceProposals()}catch(e){out.textContent=e.message}
}
async function loadMarketComparisons(){
 if(me?.role!=='owner')return;
 const out=$('mcHistoryList');if(!out)return;
 try{const r=await api('market-price-comparisons');out.innerHTML=(r.comparisons||[]).map(x=>'<article class="task"><b>'+esc(x.product_name)+'</b><p>عدد العروض: '+x.offer_count+' · الوسيط: '+moneySAR(x.median_price)+' · حد التكلفة والربح: '+moneySAR(x.cost_floor)+' · السعر المقترح: <b>'+moneySAR(x.suggested_price)+'</b></p><p class="muted">التاريخ: '+esc(formatDate(x.created_at))+'</p><ul>'+(x.offers||[]).map(o=>'<li>'+esc(o.source_name)+' — '+moneySAR(o.price)+' — <a href="'+esc(o.source_url)+'" target="_blank" rel="noopener noreferrer">المصدر</a></li>').join('')+'</ul></article>').join('')||'<p class="muted">لا توجد تقارير محفوظة.</p>'}catch(e){out.textContent=e.message}
}
async function submitMarketComparison(){
 if(me?.role!=='owner')return;
 const out=$('mcMessage'),selected=($('mcProduct').value||'').split(':');
 const offers=[];for(let n=1;n<=5;n++){const name=$('mcName'+n).value.trim(),price=Number($('mcPrice'+n).value),url=$('mcUrl'+n).value.trim();if(name||$('mcPrice'+n).value||url){offers.push({source_name:name,price,source_url:url})}}
 const payload={product_type:selected[0],product_id:selected.slice(1).join(':'),purchase_cost:Number($('mcCost').value),shipping_cost:Number($('mcShipping').value||0),other_fees:Number($('mcFees').value||0),target_profit:Number($('mcProfit').value),offers,same_product_confirmed:$('mcSameProduct').checked};
 if(!payload.product_id||!$('mcCost').value||!$('mcProfit').value||offers.length<3){out.textContent='اختر المنتج وأدخل تكلفة الشراء والربح وثلاثة عروض على الأقل.';return}
 try{const r=await api('market-price-comparisons',{method:'POST',body:JSON.stringify(payload)});out.innerHTML='<div class="notice">حُفظ التقرير دون تغيير سعر المتجر. وسيط السوق: '+moneySAR(r.median_price)+' · حد التكلفة مع الربح: '+moneySAR(r.cost_floor)+' · السعر المقترح للمراجعة: <b>'+moneySAR(r.suggested_price)+'</b>.'+(r.market_below_cost_floor?' تنبيه: متوسط السوق أقل من الحد الذي يغطي التكلفة والربح المستهدف.':'')+'</div>';for(let n=1;n<=5;n++){ $('mcName'+n).value='';$('mcPrice'+n).value='';$('mcUrl'+n).value=''}$('mcSameProduct').checked=false;await loadMarketComparisons()}catch(e){out.innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}
}
async function reviewMarketPriceProposal(id,status){
 if(me?.role!=='owner')return;
 const note=prompt('ملاحظة على قرار المراجعة (اختياري):')||'';
 try{const r=await api('market-price-proposals/'+id,{method:'PATCH',body:JSON.stringify({status,note})});alert(status==='موافق عليه'&&r.applied?'تمت الموافقة وتحديث سعر المنتج.':'تم تسجيل رفض الاقتراح.');await Promise.all([loadMarketPriceProposals(),loadMiceAdmin()])}catch(e){alert(e.message)}
}
async function loadSecretRoom(){
 if(!['owner','secret_agent'].includes(me?.role))return;
 const box=$('secretRoomEntries');if(!box)return;box.textContent='جارٍ تحميل السجلات السرية…';
 try{
  const r=await api('secret-room');
  const rows=r.entries||[];
  box.innerHTML=rows.map(x=>'<article class="task"><div class="section-title"><div><b>'+esc(x.title)+'</b><span class="vs-badge">'+esc(x.category)+'</span></div><small>'+esc(x.status)+'</small></div><p>'+esc(x.details)+'</p><small class="muted">بواسطة '+esc(x.created_by_name||'عضو الغرفة')+' · '+esc(formatDate(x.created_at))+'</small><div class="row" style="margin-top:8px">'+(me.role==='owner'||x.created_by===me.id?'<button type="button" class="secondary" data-secret-edit="'+esc(x.id)+'">تعديل الحالة</button><button type="button" class="secondary" data-secret-delete="'+esc(x.id)+'">حذف</button>':'')+'</div></article>').join('')||'<p class="muted">الغرفة فارغة حالياً. يمكنك إضافة أول سجل.</p>';
  box.querySelectorAll('[data-secret-edit]').forEach(b=>b.addEventListener('click',()=>editSecretRoomEntry(b.dataset.secretEdit)));
  box.querySelectorAll('[data-secret-delete]').forEach(b=>b.addEventListener('click',()=>deleteSecretRoomEntry(b.dataset.secretDelete)));
 }catch(e){box.textContent='تعذر تحميل الغرفة: '+e.message}
}
async function saveSecretRoomEntry(){
 if(!['owner','secret_agent'].includes(me?.role))return;
 const title=$('secretRoomTitle').value.trim(),details=$('secretRoomDetails').value.trim(),category=$('secretRoomCategory').value,msg=$('secretRoomMessage');
 if(!title||!details){msg.textContent='أدخل العنوان والتفاصيل أولاً.';return}
 try{await api('secret-room',{method:'POST',body:JSON.stringify({title,details,category})});$('secretRoomTitle').value='';$('secretRoomDetails').value='';msg.textContent='تم حفظ السجل داخل الغرفة السرية.';await loadSecretRoom()}catch(e){msg.textContent=e.message}
}
async function editSecretRoomEntry(id){
 if(!['owner','secret_agent'].includes(me?.role))return;
 const status=prompt('الحالة الجديدة: مفتوح أو قيد المتابعة أو مكتمل','قيد المتابعة');if(status===null)return;
 try{await api('secret-room/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status})});await loadSecretRoom()}catch(e){alert(e.message)}
}
async function deleteSecretRoomEntry(id){
 if(!['owner','secret_agent'].includes(me?.role)||!confirm('هل تريد حذف هذا السجل من الغرفة السرية؟'))return;
 try{await api('secret-room/'+encodeURIComponent(id),{method:'DELETE'});await loadSecretRoom()}catch(e){alert(e.message)}
}
async function loadSecretAgentRequests(){
 if(!['owner','secret_agent'].includes(me?.role))return;
 const list=$('secretAgentRequests');if(!list)return;$('secretAgentAgentForm')?.classList.toggle('hidden',me.role!=='secret_agent');list.textContent='جارٍ تحميل الطلبات…';
 try{const r=await api('secret-agent-requests');list.innerHTML=(r.requests||[]).map(x=>'<article class="task"><div class="section-title"><b>'+esc(x.title)+'</b><span class="vs-badge">'+esc(x.status)+'</span></div><p>'+esc(secretAgentRequestSummary(x))+'</p><small>'+esc(formatDate(x.created_at))+(x.agent_name?' · '+esc(x.agent_name):'')+'</small>'+(me.role==='owner'&&x.status==='بانتظار موافقة الرئيس التنفيذي'?'<div class="row"><button onclick="reviewSecretAgentRequest(\''+esc(x.id)+'\',\'موافق عليه\')">موافقة وتنفيذ</button><button class="secondary" onclick="reviewSecretAgentRequest(\''+esc(x.id)+'\',\'مرفوض\')">رفض</button></div>':'')+(x.review_note?'<p class="muted">ملاحظة الرئيس: '+esc(x.review_note)+'</p>':'')+'</article>').join('')||'<p class="muted">لا توجد طلبات حتى الآن.</p>'}catch(e){list.textContent='تعذر تحميل الطلبات: '+e.message}
}
async function submitSecretAgentRequest(){if(me?.role!=='secret_agent')return;const title=$('secretAgentTitle').value.trim(),details=$('secretAgentDetails').value.trim();if(!title||!details)return alert('اكتب العنوان والتفاصيل.');try{await api('secret-agent-requests',{method:'POST',body:JSON.stringify({title,details})});$('secretAgentTitle').value='';$('secretAgentDetails').value='';alert('أُرسل الطلب للرئيس التنفيذي، ولن ينفذ تلقائياً.');await loadSecretAgentRequests()}catch(e){alert(e.message)}}
async function reviewSecretAgentRequest(id,status){if(me?.role!=='owner')return;const note=prompt('ملاحظة أو تعليمات (اختياري):')||'';try{const result=await api('secret-agent-requests/'+id,{method:'PATCH',body:JSON.stringify({status,note})});if(status==='موافق عليه'&&result.action_result)alert(result.action_result);await loadSecretAgentRequests()}catch(e){alert(e.message)}}
async function createTask(){try{await api('tasks',{method:'POST',body:JSON.stringify({title:$('taskTitle').value,description:$('taskDesc').value,assignee_id:$('taskAssignee').value})});$('taskTitle').value='';$('taskDesc').value='';await refresh()}catch(e){alert(e.message)}}
async function submitTask(id){const note=prompt('اكتب ملاحظة مختصرة عن الإنجاز (اختياري):')||'';try{await api('tasks/'+id+'/submit',{method:'POST',body:JSON.stringify({note})});alert('تم إرسال المهمة للمراجعة لدى المسؤول الأعلى.');await refresh()}catch(e){alert(e.message)}}
async function reviewTask(id,decision){let note='';if(decision==='return'){note=prompt('اكتب سبب إعادة المهمة لاستكمالها:')||'';if(note.trim().length<3)return}try{await api('tasks/'+id+'/review',{method:'POST',body:JSON.stringify({decision,note})});alert(decision==='approve'?'تم اعتماد إنجاز المهمة.':'أُعيدت المهمة إلى المكلّف.');await refresh()}catch(e){alert(e.message)}}
async function reassignTask(id){try{await api('tasks/'+id+'/assign',{method:'POST',body:JSON.stringify({assignee_id:$('reassign-'+id).value})});alert('تم نقل المهمة.');await refresh()}catch(e){alert(e.message)}}
async function addDepartment(){try{await api('departments',{method:'POST',body:JSON.stringify({name:$('deptName').value})});$('deptName').value='';await refresh()}catch(e){alert(e.message)}}
async function changeMyPassword(){const current=$('currentPassword').value,password=$('newPassword').value;if(password.length<12)return alert('كلمة المرور الجديدة يجب أن تكون 12 خانة على الأقل.');try{await api('password',{method:'POST',body:JSON.stringify({current,password})});alert('تم تغيير كلمة المرور. سجّل الدخول مجدداً.');location.reload()}catch(e){alert(e.message)}}
async function openSystemSummary(){if(me?.role!=='owner')return alert('هذا الملخص خاص برئيس التنفيذ فقط.');$('summaryOverlay').classList.remove('hidden');document.body.style.overflow='hidden';await loadSystemSummary()}
function closeSystemSummary(){$('summaryOverlay').classList.add('hidden');document.body.style.overflow=''}
async function loadSystemSummary(){if(me?.role!=='owner')return closeSystemSummary();$('summaryContent').innerHTML='<p class="muted">جارٍ تحديث بيانات النظام…</p>';try{const r=await api('owner-summary');$('summaryUpdated').textContent='آخر تحديث: '+formatDate(r.generated_at);$('summaryContent').innerHTML='<div class="summary-kpis"><div class="summary-kpi">الموظفون النشطون<b>'+r.employees+' / 100</b></div><div class="summary-kpi">المديرون النشطون<b>'+r.managers+' / 10</b></div><div class="summary-kpi">المفصولون<b>'+r.terminated+'</b></div><div class="summary-kpi">المهام المفتوحة<b>'+r.open_tasks+'</b></div><div class="summary-kpi">إجمالي المهام<b>'+r.tasks+'</b></div><div class="summary-kpi">الأقسام<b>'+r.departments+'</b></div><div class="summary-kpi">طلبات العملاء<b>'+r.orders+'</b></div><div class="summary-kpi">إجمالي قيمة الطلبات<b>'+moneySAR(r.order_total)+'</b></div><div class="summary-kpi">قيمة الطلبات المكتملة<b>'+moneySAR(r.completed_total)+'</b></div></div><h3>آخر العمليات</h3>'+r.activity.map(a=>'<div class="task"><b>'+esc(a.user_name||'النظام')+'</b> — '+esc(a.message)+'<br><small>'+esc(formatDate(a.created_at))+'</small></div>').join('')+(r.activity.length?'':'<p class="muted">لا توجد عمليات مسجلة.</p>')}catch(e){$('summaryContent').innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}}
async function loadPrices(){try{const r=await api('prices');const p=Object.fromEntries(r.prices.map(x=>[x.id,Number(x.price)]));$('priceStart').value=p.start??149;$('priceBoost').value=p.boost??299;$('pricePro').value=p.pro??599;$('pricesMessage').innerHTML='<div class="notice">الأسعار الحالية محمّلة.</div>'}catch(e){$('pricesMessage').innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}}
async function loadMiceAdmin(){const out=$('miceAdminMessage');try{const r=await api('mice');miceAdminItems=(r.mice||[]).map(m=>({...m,features:Array.isArray(m.features)?m.features:[]}));renderMiceAdmin();if(out)out.innerHTML='<div class="notice">تم تحميل منتجات القسم الثاني.</div>'}catch(e){if(out)out.innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}}
function previewMousePrice(){const m=Number($('mouseAdminMarket').value),d=Number($('mouseAdminDiscount').value||4);$('mouseAdminPrice').value=Number.isFinite(m)&&m>d?(m-d).toFixed(2):''}
let mouseAdminImageData='';function previewMouseImage(){const f=$('mouseAdminImage').files?.[0],box=$('mouseAdminImagePreview');if(!f){mouseAdminImageData='';return}if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>512000){alert('الصورة يجب أن تكون PNG أو JPG أو WEBP وأقل من 500KB');$('mouseAdminImage').value='';return}const rd=new FileReader();rd.onload=()=>{mouseAdminImageData=String(rd.result||'');box.innerHTML='<img alt="معاينة الصورة" style="max-width:180px;max-height:140px" src="'+mouseAdminImageData+'">'};rd.readAsDataURL(f)}
function renderMiceAdmin(){const box=$('miceAdminList');if(!box)return;box.innerHTML='<p class="muted">'+esc(areaPermissionLabel())+'</p>'+miceAdminItems.map(m=>'<div class="task">'+(m.image_data?'<img alt="صورة المنتج" src="'+m.image_data+'" style="width:100px;height:80px;object-fit:contain">':'')+'<div class="section-title"><b>'+esc(m.name)+'</b><b>'+moneySAR(m.price)+'</b></div><p>متوسط السوق: '+moneySAR(m.market_price||m.price+4)+' · أقل بـ '+esc(m.discount_amount||4)+' ريال</p><p>'+esc(m.tag)+' · '+esc(m.features.join('، '))+'</p><div class="row">'+(areaCan('edit')?'<button type="button" class="secondary" onclick="editMouseAdminItem(\''+esc(m.id)+'\')">تعديل</button>':'')+(areaCan('delete')?'<button type="button" class="secondary" onclick="deleteMouseAdminItem(\''+esc(m.id)+'\')">حذف</button>':'')+'</div></div>').join('')||'<p class="muted">لا توجد منتجات حالياً.</p>'}
function clearMouseAdminForm(){$('mouseAdminId').value='';$('mouseAdminName').value='';$('mouseAdminPrice').value='';$('mouseAdminTag').value='';$('mouseAdminFeatures').value='';$('mouseAdminMarket').value='';$('mouseAdminDiscount').value='4';$('mouseAdminPrice').value='';$('mouseAdminImage').value='';mouseAdminImageData='';$('mouseAdminImagePreview').textContent='لم يتم اختيار صورة.'}
function editMouseAdminItem(id){if(!areaCan('edit')){alert('هذه الخاصية متاحة لرئيس التنفيذ فقط.');return}const m=miceAdminItems.find(x=>x.id===id);if(!m){alert('لم يتم العثور على المنتج. حدّث القائمة وحاول مرة أخرى.');return}$('mouseAdminId').value=m.id;$('mouseAdminName').value=m.name;$('mouseAdminTag').value=m.tag;$('mouseAdminFeatures').value=m.features.join('، ');$('mouseAdminMarket').value=m.market_price||m.price+4;$('mouseAdminDiscount').value=String(m.discount_amount||4);$('mouseAdminPrice').value=m.price;mouseAdminImageData=m.image_data||'';$('mouseAdminImage').value='';$('mouseAdminImagePreview').innerHTML=mouseAdminImageData?'<img alt="معاينة الصورة" style="max-width:180px;max-height:140px" src="'+mouseAdminImageData+'">':'لا توجد صورة محفوظة.';previewMousePrice();$('miceAdminMessage').textContent='تم فتح المنتج للتعديل. غيّر البيانات ثم اضغط «حفظ المنتج».';$('mouseAdminName').focus();$('mouseAdminId').scrollIntoView({behavior:'smooth',block:'center'})}
async function saveMouseAdminItem(){const id=$('mouseAdminId').value.trim();if(id?!areaCan('edit'):!areaCan('add'))return alert('لا تملك صلاحية هذا الإجراء.');const item={id,name:$('mouseAdminName').value.trim(),price:Number($('mouseAdminPrice').value),market_price:Number($('mouseAdminMarket').value),discount_amount:Number($('mouseAdminDiscount').value),image_data:mouseAdminImageData,tag:$('mouseAdminTag').value.trim(),features:$('mouseAdminFeatures').value.split(/[،,]/).map(x=>x.trim()).filter(Boolean)};if(!/^[a-z0-9_-]{3,50}$/i.test(id)||!item.name||!item.tag||!Number.isFinite(item.price)||item.price<1||item.price>1000000)return alert('أدخل رمزاً صحيحاً واسم المنتج والتصنيف والسعر.');const index=miceAdminItems.findIndex(x=>x.id===id);if(index>=0)miceAdminItems[index]=item;else{if(miceAdminItems.length>=30)return alert('الحد الأقصى 30 منتجاً.');miceAdminItems.push(item)}await persistMiceAdmin()}
async function deleteMouseAdminItem(id){if(!areaCan('delete')||!confirm('هل تريد حذف هذا المنتج من القسم الثاني؟'))return;miceAdminItems=miceAdminItems.filter(x=>x.id!==id);await persistMiceAdmin()}
async function persistMiceAdmin(){const out=$('miceAdminMessage');try{if(me?.role==='secret_agent'){await api('secret-agent-requests',{method:'POST',body:JSON.stringify({action:'mice',title:'طلب تعديل منتجات قسم تسوق للمستقبل',payload:{items:miceAdminItems}})});if(out)out.innerHTML='<div class="notice">أُرسل التغيير إلى رئيس التنفيذ للموافقة. المنتجات الحالية لم تتغير بعد.</div>'}else{await api('mice',{method:'PUT',body:JSON.stringify({items:miceAdminItems})});if(out)out.innerHTML='<div class="notice">تم حفظ تغييرات القسم الثاني.</div>';clearMouseAdminForm();await loadMiceAdmin()}}catch(e){if(out)out.innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}}
async function loadRewardSettings(){if(me?.role!=='owner')return;try{const r=await api('reward-settings');$('referralPoints').value=r.referral_points??10;$('pointsPerFive').value=r.points_per_5_percent??100;$('rewardsSettingsMessage').innerHTML='<div class="notice">تم تحميل إعدادات المكافآت.</div>'}catch(e){$('rewardsSettingsMessage').innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}}
async function saveRewardSettings(){if(me?.role!=='owner')return;const referral_points=Number($('referralPoints').value),points_per_5_percent=Number($('pointsPerFive').value);if(!Number.isInteger(referral_points)||referral_points<1||referral_points>1000||!Number.isInteger(points_per_5_percent)||points_per_5_percent<1||points_per_5_percent>10000)return alert('أدخل أرقاماً صحيحة ضمن الحدود الموضحة.');try{await api('reward-settings',{method:'PUT',body:JSON.stringify({referral_points,points_per_5_percent})});$('rewardsSettingsMessage').innerHTML='<div class="notice">تم حفظ إعدادات النقاط. سقف الخصم ثابت عند 50%.</div>'}catch(e){$('rewardsSettingsMessage').innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}}
async function savePrices(){if(!(me?.role==='secret_agent'||areaClientCan('ads','edit')))return;const prices={start:Number($('priceStart').value),boost:Number($('priceBoost').value),pro:Number($('pricePro').value)};if(Object.values(prices).some(x=>!Number.isFinite(x)||x<1||x>1000000||Math.round(x*100)!==x*100))return alert('أدخل أسعاراً صحيحة من 1 إلى 1,000,000 ريال، وبحد أقصى خانتين عشريتين.');const button=$('savePricesButton');button.disabled=true;try{if(me.role==='secret_agent'){await api('secret-agent-requests',{method:'POST',body:JSON.stringify({action:'prices',title:'طلب تعديل أسعار الباقات الإعلانية',payload:{prices}})});$('pricesMessage').innerHTML='<div class="notice">أُرسل طلب تعديل الأسعار إلى رئيس التنفيذ للموافقة. لم تتغير الأسعار بعد.</div>'}else{await api('prices',{method:'PUT',body:JSON.stringify({prices})});$('pricesMessage').innerHTML='<div class="notice">تم حفظ الأسعار الجديدة بنجاح.</div>';await loadPrices()}}catch(e){$('pricesMessage').innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}finally{button.disabled=false}}
async function loadStorePolicy(){if(me?.role!=='owner')return;try{const r=await api('store-policy');$('warrantyDays').value=String(r.policy.warranty_days);$('returnDays').value=String(r.policy.return_days);$('policyUpdated').textContent='آخر تحديث: '+formatDate(r.policy.updated_at)}catch(e){$('storePolicyMessage').textContent='تعذر تحميل السياسة: '+e.message}}
async function saveStorePolicy(){if(me?.role!=='owner')return;const warranty_days=Number($('warrantyDays').value),return_days=Number($('returnDays').value);if(!Number.isInteger(warranty_days)||warranty_days<1||warranty_days>3||!Number.isInteger(return_days)||return_days<1||return_days>3)return alert('المدة يجب أن تكون من يوم إلى 3 أيام.');try{const r=await api('store-policy',{method:'PUT',body:JSON.stringify({warranty_days,return_days})});$('storePolicyMessage').textContent='تم حفظ السياسة. الطلبات الجديدة ستأخذ هذه المدد، والطلبات السابقة تحتفظ بمدتها.';$('policyUpdated').textContent='آخر تحديث: '+formatDate(r.policy.updated_at)}catch(e){$('storePolicyMessage').textContent='تعذر الحفظ: '+e.message}}
async function loadOrders(){if(me?.role!=='owner')return;try{const r=await api('orders');$('ordersList').innerHTML=r.orders.map(o=>{let items=[];try{items=JSON.parse(o.items_json)}catch{}const premium=Number(o.is_premium)===1;return '<div class="task"><div class="section-title"><b>طلب '+esc(String(o.id).slice(0,8))+' — '+esc(o.customer_name)+'</b><b>'+moneySAR(o.total)+'</b></div><p>العميل: <b>'+esc(o.customer_name)+'</b> '+(premium?'<span class="vs-badge">VS</span>':'')+'</p><p>التواصل: <a href="tel:'+esc(o.customer_phone)+'">'+esc(o.customer_phone)+'</a></p><p>'+items.map(i=>esc(i.name)+' × '+esc(i.quantity)).join('، ')+'</p><p>'+esc(o.notes||'لا توجد ملاحظات')+'</p><small>تاريخ الطلب: '+esc(formatDate(o.created_at))+' · آخر تحديث: '+esc(formatDate(o.updated_at))+'</small><div class="row"><select id="order-status-'+o.id+'">'+['جديد','مقبول','قيد التنفيذ','جاهز للتسليم','مكتمل','تم التسليم','ملغي'].map(x=>'<option '+(o.status===x?'selected':'')+'>'+x+'</option>').join('')+'</select><button onclick="updateOrder(\''+o.id+'\')">حفظ الحالة</button><button class="secondary" onclick="setCustomerPremium(this)" data-phone="'+esc(o.customer_phone)+'" data-email="'+esc(o.customer_email||'')+'" data-name="'+esc(o.customer_name)+'" data-premium="'+(premium?'false':'true')+'">'+(premium?'إلغاء تمييز العميل':'ترقية إلى عميل مميز')+'</button></div></div>'}).join('')||'<p class="muted">لا توجد طلبات حالياً.</p>'}catch(e){$('ordersList').textContent=e.message}}
async function loadCustomers(){if(me?.role!=='owner')return;try{const r=await api('customers');$('customersList').innerHTML=r.customers.map(c=>{const premium=Number(c.is_premium)===1;return '<div class="task"><div class="section-title"><button type="button" class="customer-name-link" onclick="openCustomerMenu(this)" data-phone="'+esc(c.phone)+'" data-email="'+esc(c.email||'')+'" data-name="'+esc(c.customer_name)+'" data-premium="'+(premium?'true':'false')+'">'+esc(c.customer_name)+(premium?' <span class="vs-badge">VS</span>':'')+'</button><span class="muted">'+(premium?'عميل مميز':'عميل عادي')+'</span></div><p>رقم التواصل: <a href="tel:'+esc(c.phone)+'">'+esc(c.phone)+'</a></p>'+(c.email?'<p>البريد الإلكتروني: '+esc(c.email)+'</p>':'')+'<p>عدد الطلبات: '+Number(c.order_count||0)+'</p><small>آخر تحديث: '+esc(formatDate(c.updated_at))+'</small><p class="muted">اضغط على اسم العميل لعرض الخيارات.</p></div>'}).join('')||'<p class="muted">لا يوجد عملاء مسجلون بعد.</p>';$('emailVipList').innerHTML=(r.email_vips||[]).map(v=>'<div class="task"><div class="section-title"><b>'+esc(v.customer_name)+' <span class="vs-badge">VS</span></b><button type="button" class="secondary" onclick="setEmailVip(this)" data-name="'+esc(v.customer_name)+'" data-email="'+esc(v.email)+'" data-premium="false">إزالة علامة VS</button></div><p>'+esc(v.email)+'</p><small>آخر تحديث: '+esc(formatDate(v.updated_at))+'</small></div>').join('')||'<p class="muted">لا يوجد عملاء مميزون مضافون بالبريد الإلكتروني بعد.</p>'}catch(e){$('customersList').textContent=e.message;$('emailVipList').textContent=e.message}}
function openCustomerMenu(button){if(me?.role!=='owner')return;const phone=button.dataset.phone,email=button.dataset.email||'',name=button.dataset.name,premium=button.dataset.premium==='true';const overlay=$('customerActionOverlay');$('customerActionTitle').textContent=name;$('customerActionBody').innerHTML='<p>اختر الإجراء المطلوب لهذا العميل:</p><div class="row"><button type="button" onclick="showCustomerDetails(this)" data-phone="'+esc(phone)+'" data-email="'+esc(email)+'" data-name="'+esc(name)+'">معرفة بيانات العميل</button><button type="button" class="secondary" onclick="setCustomerPremium(this)" data-phone="'+esc(phone)+'" data-email="'+esc(email)+'" data-name="'+esc(name)+'" data-premium="'+(!premium)+'">'+(premium?'إلغاء صفة العميل المميز':'تحويله إلى عميل مميز')+'</button></div>';$('customerActionOverlay').classList.remove('hidden');document.body.style.overflow='hidden'}
function closeCustomerActions(){$('customerActionOverlay').classList.add('hidden');document.body.style.overflow=''}
async function showCustomerDetails(button){if(me?.role!=='owner')return;const phone=button.dataset.phone,email=button.dataset.email||'',name=button.dataset.name;$('customerActionBody').innerHTML='<p class="muted">جارٍ تحميل بيانات العميل…</p>';try{const r=await api('orders'),orders=r.orders.filter(o=>String(o.customer_phone)===String(phone));const total=orders.reduce((sum,o)=>sum+(Number(o.total)||0),0);$('customerActionTitle').textContent='بيانات العميل: '+name;$('customerActionBody').innerHTML='<div class="task"><p><b>الاسم:</b> '+esc(name)+'</p><p><b>البريد الإلكتروني:</b> '+esc(email||'غير مسجل')+'</p><p><b>رقم التواصل:</b> '+esc(phone)+'</p><p><b>عدد الطلبات:</b> '+orders.length+'</p><p><b>إجمالي قيمة الطلبات:</b> '+moneySAR(total)+'</p></div><h3>سجل الطلبات</h3>'+orders.map(o=>{let items=[];try{items=JSON.parse(o.items_json)}catch{}return '<div class="task"><b>طلب '+esc(String(o.id).slice(0,8))+'</b><p>الحالة: '+esc(o.status||'—')+' · القيمة: '+moneySAR(o.total)+'</p><p>'+items.map(i=>esc(i.name)+' × '+esc(i.quantity)).join('، ')+'</p><p>ملاحظات: '+esc(o.notes||'لا توجد')+'</p><small>'+esc(formatDate(o.created_at))+'</small></div>'}).join('')||'<p class="muted">لا توجد طلبات مسجلة لهذا العميل.</p>'}catch(e){$('customerActionBody').innerHTML='<div class="notice error">'+esc(e.message)+'</div>'}}

async function setCustomerPremium(button){const phone=button.dataset.phone,email=(button.dataset.email||'').trim().toLowerCase(),name=button.dataset.name,premium=button.dataset.premium==='true';if(!confirm(premium?'تحويل هذا العميل إلى عميل مميز؟':'إلغاء صفة العميل المميز؟'))return;try{if(email)await api('customers/email-premium',{method:'POST',body:JSON.stringify({email,name,premium})});else await api('customers/premium',{method:'POST',body:JSON.stringify({phone,name,premium})});await loadOrders();await loadCustomers();if($('customerActionOverlay')&&!$('customerActionOverlay').classList.contains('hidden'))closeCustomerActions();alert(premium?'تم تحويل العميل إلى عميل مميز.':'تم إلغاء صفة العميل المميز.')}catch(e){alert(e.message)}}

async function addEmailVip(){if(me?.role!=='owner')return alert('هذه الصلاحية لرئيس التنفيذ فقط.');const name=$('vipCustomerName').value.trim(),email=$('vipCustomerEmail').value.trim().toLowerCase();if(!name||!email||!/^\S+@\S+\.\S+$/.test(email))return alert('أدخل اسم العميل وبريده الإلكتروني بشكل صحيح.');if(!confirm('إضافة '+name+' كعميل مميز بهذا البريد الإلكتروني؟'))return;try{await api('customers/email-premium',{method:'POST',body:JSON.stringify({name,email,premium:true})});$('vipCustomerName').value='';$('vipCustomerEmail').value='';await loadCustomers();await loadOrders();alert('تمت إضافة العميل إلى قائمة العملاء المميزين، وستظهر شارة التميّز عند مطابقة بريده في الطلبات.')}catch(e){alert(e.message)}}
async function setEmailVip(button){if(me?.role!=='owner')return;const name=button.dataset.name,email=button.dataset.email,premium=button.dataset.premium==='true';if(!confirm(premium?'تفعيل صفة العميل المميز؟':'إزالة صفة العميل المميز عن '+name+'؟'))return;try{await api('customers/email-premium',{method:'POST',body:JSON.stringify({name,email,premium})});await loadCustomers();await loadOrders();alert(premium?'تم تفعيل صفة العميل المميز.':'تم إلغاء صفة العميل المميز وإزالة شارة التميّز.')}catch(e){alert(e.message)}}
async function updateOrder(id){
 if(me?.role!=='owner')return alert('تعديل طلبات العملاء متاح لرئيس التنفيذ فقط.');
 const select=$('order-status-'+id);
 if(!select)return alert('تعذر العثور على حالة الطلب.');
 const status=select.value;
 const card=select.closest('.task');
 const button=card?.querySelector('button[onclick*="updateOrder"]');
 if(button){button.disabled=true;button.textContent='جارٍ الحفظ…'}
 try{
  await api('orders/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status})});
  await loadOrders();
  alert('تم حفظ حالة الطلب بنجاح.');
 }catch(e){
  alert(e.message||'تعذر حفظ حالة الطلب. حاول مرة أخرى.');
  if(button){button.disabled=false;button.textContent='حفظ الحالة'}
 }
}
async function downloadBackup(){if(me?.role!=='owner')return alert('النسخ الاحتياطي خاص برئيس التنفيذ.');try{const b=await api('backup'),blob=new Blob([JSON.stringify(b,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='sfv-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);alert('تم تنزيل نسخة البيانات الاحتياطية. احتفظ بها في مكان آمن.')}catch(e){alert(e.message)}}
async function cancelTask(id){if(!confirm('هل تريد إلغاء هذه المهمة؟ ستبقى محفوظة في السجل بحالة ملغاة.'))return;try{await api('tasks/'+id+'/cancel',{method:'POST'});alert('تم إلغاء المهمة.');await refresh()}catch(e){alert(e.message)}}
async function submitReview(){try{await api('reviews',{method:'POST',body:JSON.stringify({user_id:$('reviewUser').value,score:Number($('reviewScore').value),notes:$('reviewNotes').value})});$('reviewNotes').value='';alert('تم حفظ التقييم.');await loadReviews()}catch(e){alert(e.message)}}
async function loadSuggestions(){
 if(!['owner','manager'].includes(me?.role))return;
 const box=$('suggestionList');if(!box)return;
 box.innerHTML='<p class="muted">جارٍ تحميل الاقتراحات…</p>';
 try{
  const r=await api('suggestions');
  const items=r.suggestions||[];
  box.innerHTML=items.map(x=>'<article class="task"><b>'+esc(x.title||'اقتراح دون عنوان')+'</b><p style="white-space:pre-wrap">'+esc(x.details||'لا توجد تفاصيل إضافية')+'</p><small>'+esc(x.user_name||'موظف')+' · '+esc(roleName(x.user_role))+' · '+formatDate(x.created_at)+'</small></article>').join('')||'<p class="muted">لا توجد اقتراحات موظفين حالياً.</p>';
 }catch(e){box.innerHTML='<div class="notice error">تعذر تحميل الاقتراحات: '+esc(e.message)+'</div>';}
}
async function loadReviews(){if(!['owner','manager'].includes(me.role))return;try{const r=await api('reviews');$('reviewList').innerHTML=r.reviews.map(x=>'<div class="task"><b>'+esc(x.reviewed_name)+' — '+roleName(x.reviewed_role)+'</b><p>التقييم: '+x.score+'/5</p><p>'+esc(x.notes||'لا توجد ملاحظات')+'</p><small>بواسطة '+esc(x.reviewer_name)+' · '+formatDate(x.created_at)+'</small></div>').join('')||'لا توجد تقييمات.'}catch(e){$('reviewList').textContent=e.message}}
async function submitSuggestion(){try{await api('suggestions',{method:'POST',body:JSON.stringify({title:$('suggestionTitle').value,details:$('suggestionDetails').value})});$('suggestionTitle').value='';$('suggestionDetails').value='';alert('تم إرسال الاقتراح.')}catch(e){alert(e.message)}}
async function loadCustomerSuggestions(){
 if(!['owner','deputy_ceo'].includes(me?.role))return;
 const box=$('customerSuggestionsList');if(!box)return;box.innerHTML='<p class="muted">جارٍ تحميل اقتراحات العملاء…</p>';
 try{const r=await api('customer-suggestions');box.innerHTML=(r.suggestions||[]).map(x=>'<article class="task"><b>'+esc(x.title)+'</b><p style="white-space:pre-wrap">'+esc(x.details||'لا توجد تفاصيل إضافية')+'</p><p>العميل: '+esc(x.customer_name)+' · التواصل: '+esc(x.contact)+'</p><small>'+formatDate(x.created_at)+'</small></article>').join('')||'<p class="muted">لا توجد اقتراحات حالياً.</p>'}catch(e){box.textContent='تعذر تحميل الاقتراحات: '+e.message}
}
async function loadCustomerEngagement(){
 if(!['owner','deputy_ceo'].includes(me?.role))return;
 const box=$('customerEngagementList');if(!box)return;box.innerHTML='<p class="muted">جارٍ تحميل تفاعل العملاء…</p>';
 try{const r=await api('customer-engagement'),votes=r.votes||{};box.innerHTML='<h3>نتائج تصويت المجتمع</h3><div class="task">ألعاب: '+Number(votes.gaming||0)+' · كمبيوتر: '+Number(votes.pc||0)+' · جوال: '+Number(votes.mobile||0)+'</div><h3>التقييمات</h3>'+(r.reviews||[]).map(x=>'<article class="task"><b>'+esc(x.product)+' · '+Number(x.rating)+'/5</b><p>'+esc(x.details)+'</p><small>'+esc(x.customer_name)+' · '+esc(x.status)+' · '+formatDate(x.created_at)+'</small></article>').join('')+'<h3>طلبات توفر المنتجات</h3>'+(r.restocks||[]).map(x=>'<article class="task"><b>'+esc(x.product)+'</b><p>العميل: '+esc(x.customer_name)+' · التواصل: '+esc(x.contact)+'</p><small>'+esc(x.status)+' · '+formatDate(x.created_at)+'</small></article>').join('')||'<p class="muted">لا توجد بيانات تفاعل بعد.</p>'}catch(e){box.textContent='تعذر تحميل تفاعل العملاء: '+e.message}
}
async function loadCustomerFeatureRequests(){
 if(!['owner','deputy_ceo'].includes(me?.role))return;
 const box=$('customerFeatureRequestsList'),refresh=document.querySelector('#customerFeatureRequests .section-title button');
 if(!box)return;
 if(refresh){refresh.disabled=true;refresh.textContent='جارٍ التحديث…'}
 box.innerHTML='<p class="muted">جارٍ جلب الطلبات من قاعدة البيانات…</p>';
 try{
  const r=await api('customer-feature-requests');
  if(!Array.isArray(r.requests))throw Error('استجابة الخادم غير مكتملة. حدّث الصفحة وحاول مرة أخرى.');
  const labels={price_watch:'مراقبة سعر',pc_build:'تجميعة كمبيوتر',product_question:'سؤال منتج'};
  const statusButtons=me?.role==='owner'?[['قيد المراجعة','secondary'],['تم التواصل','secondary'],['مكتمل',''],['مرفوض','secondary']]:[['قيد المراجعة','secondary']];
  box.innerHTML=r.requests.map(x=>{
   const buttons=statusButtons.map(([status,style])=>'<button type="button" class="'+style+'" onclick="setCustomerFeatureStatus(\''+esc(x.id)+'\',\''+status+'\',this)">'+status+'</button>').join('');
   return '<article class="task"><div class="section-title"><b>'+esc(labels[x.request_type]||x.request_type)+' — '+esc(x.product)+'</b><span class="tag">'+esc(x.status||'جديد')+'</span></div><p style="white-space:pre-wrap">'+esc(x.details)+'</p>'+(x.target_price?'<p>السعر المستهدف: '+moneySAR(x.target_price)+'</p>':'')+'<p>العميل: '+esc(x.customer_name)+' · التواصل: '+esc(x.contact)+'</p><small>تاريخ الإرسال: '+formatDate(x.created_at)+(x.updated_at?' · آخر تحديث: '+formatDate(x.updated_at):'')+'</small><div class="row">'+buttons+'</div></article>';
  }).join('')||'<p class="muted">لا توجد طلبات مسجلة حتى الآن.</p>';
  const stamp=document.createElement('p');stamp.className='muted';stamp.textContent='آخر تحديث للقائمة: '+new Date().toLocaleTimeString('ar-SA');box.appendChild(stamp);
 }catch(e){
  box.innerHTML='<div class="notice error">تعذر تحديث الطلبات: '+esc(e.message)+'<p><button type="button" class="secondary" onclick="loadCustomerFeatureRequests()">إعادة المحاولة</button></p></div>';
 }finally{if(refresh){refresh.disabled=false;refresh.textContent='تحديث الطلبات'}}
}
let adminAssistantHistory=[];
async function askAdminAssistant(question){
 if(!['owner','deputy_ceo','secret_agent'].includes(me?.role))return;
 const q=String(question||'').trim();if(!q)return;
 const answer=$('assistantAnswer'),status=$('assistantStatus'),askButton=$('assistantAskButton');
 if(askButton)askButton.disabled=true;
 if(answer)answer.textContent='جارٍ تحليل السؤال وربطه ببيانات الشركة…';
 if(status)status.textContent='جارٍ الاتصال بالمساعد الذكي…';
 try{
  const result=await api('assistant-chat',{method:'POST',body:JSON.stringify({question:q})});
  if(!result?.reply)throw Error('وصل رد غير مكتمل من خدمة الذكاء الاصطناعي.');
  if(answer)answer.textContent=result.reply;
  if(status)status.textContent='متصل · '+(result.model||'Cloudflare Workers AI')+' · ذاكرة المحادثة محفوظة لحساب رئيس التنفيذ.';
 }catch(e){
  if(answer)answer.textContent='لم أتمكن من توليد إجابة حقيقية الآن، لذلك لم أعرض إجابة تخمينية. '+(e.message||'تحقق من الاتصال وإعداد Workers AI ثم أعد المحاولة.');
  if(status)status.textContent='غير متصل · لم يتم استخدام إجابة محلية بديلة.';
 }finally{
  if(askButton)askButton.disabled=false;
 }
}
async function clearAdminAssistantConversation(){
 if(!['owner','deputy_ceo','secret_agent'].includes(me?.role))return;
 const answer=$('assistantAnswer'),status=$('assistantStatus');
 if(answer)answer.textContent='جارٍ مسح ذاكرة المحادثة…';
 try{
  await api('assistant-chat',{method:'POST',body:JSON.stringify({action:'clear'})});
  adminAssistantHistory=[];
  if(answer)answer.textContent='تم مسح ذاكرة محادثة المساعد الخاصة بحسابك. بيانات الشركة لم تتغير.';
  if(status)status.textContent='تم مسح ذاكرة المحادثة من الخادم.';
 }catch(e){
  if(answer)answer.textContent='تعذر مسح ذاكرة المحادثة من الخادم: '+(e.message||'حاول مرة أخرى.');
  if(status)status.textContent='لم يتم تأكيد المسح.';
 }
}

function normalizeAssistantDigits(value){return String(value).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g,'.')}
function parseAdminAssistantCommand(raw){
 if(me?.role!=='owner')return null;
 const q=normalizeAssistantDigits(String(raw||'').trim());
 let m;
 if((m=q.match(/(?:غيّر|غير|عدل|عدّل)\s*(?:سعر|أسعار)\s*(?:باقة\s*)?(الانطلاقة|التعزيز|الاحترافية|الاحترافى|start|boost|pro)\s*(?:إلى|الى|بـ?|=)\s*([0-9]+(?:\.[0-9]{1,2})?)/i))){
  const key=/الانطلاقة|start/i.test(m[1])?'start':/التعزيز|boost/i.test(m[1])?'boost':'pro',price=Number(m[2]);
  if(!Number.isFinite(price)||price<1||price>1000000||Math.round(price*100)!==price*100)return {error:'السعر يجب أن يكون من 1 إلى 1,000,000 ريال وبحد أقصى خانتين عشريتين.'};
  const names={start:'باقة الانطلاقة',boost:'باقة التعزيز',pro:'الباقة الاحترافية'};
  return {type:'price',payload:{key,price},description:'تغيير سعر '+names[key]+' إلى '+moneySAR(price)};
 }
 if((m=q.match(/(?:اجعل|اجعل|غيّر|غير|عدل|عدّل)\s*(?:مكافأة الدعوة|نقاط الدعوة)\s*(?:إلى|الى|بـ?|=)\s*([0-9]+)/))){
  const value=Number(m[1]);if(!Number.isInteger(value)||value<1||value>1000)return {error:'مكافأة الدعوة يجب أن تكون بين 1 و1000 نقطة.'};
  return {type:'referral',payload:{referral_points:value},description:'تغيير مكافأة الدعوة الناجحة إلى '+value+' نقطة'};
 }
 if((m=q.match(/(?:اجعل|غيّر|غير|عدل|عدّل)\s*(?:كل\s*)?([0-9]+)\s*نقطة\s*(?:مقابل|تساوي|=)\s*خصم\s*5\s*%/))){
  const value=Number(m[1]);if(!Number.isInteger(value)||value<1||value>10000)return {error:'عدد النقاط يجب أن يكون بين 1 و10000.'};
  return {type:'redemption',payload:{points_per_5_percent:value},description:'تحديد '+value+' نقطة مقابل خصم 5% (والحد الأقصى يبقى 50%)'};
 }
 if((m=q.match(/(?:سجل|أضف|اضف)\s*(إيراد|ايراد|مصروف)\s*([0-9]+(?:\.[0-9]{1,2})?)\s*(?:ريال)?(?:\s*(?:بعنوان|لـ|عن|وصفه|وصف)\s*(.+))?/))){
  const amount=Number(m[2]),description=String(m[3]||'قيد أضيف عبر مساعد الإدارة').trim();
  if(!Number.isFinite(amount)||amount<=0||amount>100000000)return {error:'المبلغ يجب أن يكون أكبر من صفر ولا يتجاوز 100,000,000 ريال.'};
  const kind=/مصروف/.test(m[1])?'مصروف':'إيراد',entry_date=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Riyadh'});
  return {type:'finance',payload:{kind,amount,description,entry_date},description:'تسجيل '+kind+' بقيمة '+moneySAR(amount)+'، الوصف: '+description+'، بتاريخ '+entry_date};
 }
 if((m=q.match(/(?:غيّر|غير|حدّث|حدث)\s*(?:حالة\s*)?الطلب\s+([a-z0-9-]{6,})\s*(?:إلى|الى)\s*(جديد|مقبول|قيد التنفيذ|مكتمل|ملغي)/i))){
  const order=(adminAssistantData?.orders||[]).find(o=>String(o.id)===m[1]||String(o.id).startsWith(m[1]));
  if(!order)return {error:'لم أجد طلباً بهذا الرقم في البيانات المحمّلة. حدّث البيانات واستخدم معرّف الطلب الظاهر في لوحة الطلبات.'};
  return {type:'order',payload:{id:order.id,status:m[2]},description:'تغيير حالة طلب '+order.id+' إلى «'+m[2]+'»'};
 }
 return null;
}
function submitAdminAssistantQuestion(){
 if(!['owner','deputy_ceo','secret_agent'].includes(me?.role))return;
 const q=$('assistantQuestion').value.trim();if(!q)return;
 const command=parseAdminAssistantCommand(q);
 if(command?.error){pendingAdminAssistantCommand=null;$('assistantAnswer').innerHTML='<div class="notice error">'+esc(command.error)+'</div>';return}
 if(command){
  pendingAdminAssistantCommand=command;
  $('assistantAnswer').innerHTML='<div class="notice"><b>مراجعة الأمر قبل التنفيذ</b><p>'+esc(command.description)+'</p><p>لن يتم تنفيذ أي تغيير قبل ضغطك على زر التأكيد.</p><button type="button" onclick="executeAdminAssistantCommand()">تأكيد وتنفيذ الأمر</button> <button type="button" class="secondary" onclick="cancelAdminAssistantCommand()">إلغاء</button></div>';
  return;
 }
 pendingAdminAssistantCommand=null;askAdminAssistant(q);
}
function cancelAdminAssistantCommand(){pendingAdminAssistantCommand=null;$('assistantAnswer').textContent='تم إلغاء الأمر. لم يتم إجراء أي تغيير.'}
// Expose the inline HTML action explicitly so the admin button always reaches this handler.
window.submitAdminAssistantQuestion=submitAdminAssistantQuestion;
window.askAdminAssistant=askAdminAssistant;
async function executeAdminAssistantCommand(){
 if(me?.role!=='owner'||!pendingAdminAssistantCommand)return;
 const command=pendingAdminAssistantCommand;pendingAdminAssistantCommand=null;
 $('assistantAnswer').textContent='جارٍ تنفيذ الأمر بعد تأكيدك…';
 try{
  if(command.type==='price'){
   const current=await api('prices'),prices=Object.fromEntries(current.prices.map(x=>[x.id,Number(x.price)]));prices[command.payload.key]=command.payload.price;
   await api('prices',{method:'PUT',body:JSON.stringify({prices})});
  }else if(command.type==='referral'||command.type==='redemption'){
   const current=await api('reward-settings');
   const body={referral_points:command.payload.referral_points??current.referral_points,points_per_5_percent:command.payload.points_per_5_percent??current.points_per_5_percent};
   await api('reward-settings',{method:'PUT',body:JSON.stringify(body)});
  }else if(command.type==='finance'){
   await api('finance',{method:'POST',body:JSON.stringify(command.payload)});
  }else if(command.type==='order'){
   await api('orders/'+encodeURIComponent(command.payload.id),{method:'PATCH',body:JSON.stringify({status:command.payload.status})});
  }
  $('assistantAnswer').innerHTML='<div class="notice"><b>تم تنفيذ الأمر بنجاح.</b><p>'+esc(command.description)+'</p><p>تم حفظ العملية من خلال صلاحيات الخادم وسجل الرقابة.</p></div>';
  await refreshAdminAssistant();
 }catch(e){$('assistantAnswer').innerHTML='<div class="notice error">لم يكتمل التنفيذ: '+esc(e.message)+'</div>'}
}
async function logout(){try{await api('logout',{method:'POST'})}finally{location.reload()}}
// زر الدخول يستدعي authenticate مباشرة من HTML لتجنب الاعتماد على توقيت DOMContentLoaded.
init();


/* Payroll UI handlers: keep these definitions available before any panel invokes them. */
async function loadPayroll(){
 if(!['owner','manager'].includes(me?.role))return;
 const box=$('payrollPeople');if(box)box.textContent='جارٍ تحميل الرواتب والخصومات…';
 try{
  const r=await api('payroll');
  const people=r.people||[],deductions=r.deductions||[],payments=r.payments||[];
  for(const id of ['salaryUser','deductionUser','paymentUser']){
   const el=$(id);if(!el)continue;
   const previous=el.value;
   el.innerHTML=people.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' — '+roleName(p.role)+'</option>').join('');
   if(previous&&people.some(p=>p.id===previous))el.value=previous;
  }
  if(box)box.innerHTML=people.map(p=>{
   const base=Number(p.monthly_salary)||0,ded=Number(p.month_deductions)||0;
   return '<div class="task"><b>'+esc(p.name)+'</b><p>'+esc(roleName(p.role))+' · الراتب الأساسي: '+(me.role==='owner'?moneySAR(base):'غير معروض')+'</p><p>خصومات الشهر: '+moneySAR(ded)+(me.role==='owner'?' · الصافي قبل الصرف: '+moneySAR(Math.max(0,base-ded)):'')+'</p></div>';
  }).join('')||'<p class="muted">لا توجد حسابات تابعة لعرضها.</p>';
  const hist=$('payrollHistory');if(hist)hist.innerHTML=deductions.map(d=>'<div class="task"><b>'+esc(d.user_name)+'</b><p>'+moneySAR(d.amount)+' · '+esc(d.reason||'خصم')+'</p><small>'+esc(d.month)+' · '+formatDate(d.created_at)+'</small></div>').join('')||'<p class="muted">لا توجد خصومات مسجلة.</p>';
  const pays=$('payrollPayments');if(pays)pays.innerHTML=payments.map(p=>'<div class="task"><b>'+esc(p.user_name)+'</b><p>'+moneySAR(p.amount)+' · '+esc(p.month)+'</p><small>'+formatDate(p.paid_at)+'</small></div>').join('')||'<p class="muted">لا توجد عمليات صرف مسجلة.</p>';
 }catch(e){if(box)box.textContent='تعذر تحميل الرواتب: '+e.message;sfvReportFault('تحميل الرواتب',e.message,'payroll');}
}
async function loadMyPayslip(){
 const el=$('myPayslipData');if(!el)return;
 try{const r=await api('payroll/my');el.textContent='الشهر '+r.month+' · الأساسي '+moneySAR(r.salary)+' · الخصومات '+moneySAR(r.deductions)+' · المصروف '+moneySAR(r.paid)+' · المتبقي '+moneySAR(r.remaining);}
 catch(e){el.textContent='تعذر تحميل كشف المستحقات: '+e.message;}
}
function toggleDeductionType(){
 const percent=$('deductionType')?.value==='percentage';
 $('deductionFixedWrap')?.classList.toggle('hidden',percent);
 $('deductionPercentWrap')?.classList.toggle('hidden',!percent);
}
async function saveSalary(){
 try{const user_id=$('salaryUser')?.value,monthly_salary=Number($('salaryAmount')?.value);
 if(!user_id||!Number.isFinite(monthly_salary)||monthly_salary<0)throw Error('اختر الحساب وأدخل راتباً صحيحاً.');
 await api('payroll/salary',{method:'POST',body:JSON.stringify({user_id,monthly_salary})});
 alert('تم حفظ الراتب.');await loadPayroll();
 }catch(e){alert(e.message);}
}
async function addDeduction(){
 try{const user_id=$('deductionUser')?.value,deduction_type=$('deductionType')?.value||'fixed';
 const payload={user_id,deduction_type,amount:Number($('deductionAmount')?.value),percentage:Number($('deductionPercentage')?.value),reason:$('deductionReason')?.value,basis:$('deductionBasis')?.value};
 if(!user_id)throw Error('اختر الحساب.');
 await api('payroll/deduction',{method:'POST',body:JSON.stringify(payload)});
 alert('تم تسجيل الخصم.');$('deductionAmount').value='';$('deductionPercentage').value='';$('deductionReason').value='';$('deductionBasis').value='';await loadPayroll();
 }catch(e){alert(e.message);}
}
async function recordSalaryPayment(){
 try{const payload={user_id:$('paymentUser')?.value,month:$('paymentMonth')?.value,amount:Number($('paymentAmount')?.value),note:$('paymentNote')?.value};
 if(!payload.user_id||!payload.month||!Number.isFinite(payload.amount)||payload.amount<=0)throw Error('أكمل الحساب والشهر والمبلغ.');
 await api('payroll/payment',{method:'POST',body:JSON.stringify(payload)});
 alert('تم تسجيل الصرف.');$('paymentAmount').value='';$('paymentNote').value='';await loadPayroll();
 }catch(e){alert(e.message);}
}



/* Restored admin panel handlers that were referenced by the UI but missing. */
function renderAssistantDailyReports(reports){
 const box=$('assistantDailyReports');if(!box)return;
 if(!reports?.length){box.innerHTML='<p class="muted">لم يصل أول تقرير مجدول بعد. سيُحفظ التقرير اليومي تلقائياً عند الساعة 7:00 مساءً بتوقيت السعودية.</p>';return;}
 box.innerHTML=reports.map(r=>{
  const money=n=>Number(n||0).toLocaleString('ar-SA',{maximumFractionDigits:2})+' ر.س';
  const tasks=r.tasks||{},orders=r.orders||{},attendance=r.attendance?.movements_by_type||{},finance=r.finance||{},ops=r.operations||{},company=r.company||{};
  const staff=Array.isArray(company.staff_by_department)?company.staff_by_department:[];
  const groups=new Map();
  staff.forEach(person=>{const key=person.department||'غير محدد';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(person)});
  const staffHtml=[...groups.entries()].map(([department,people])=>'<div class="task"><b>'+esc(department)+'</b><p class="muted">عدد الأعضاء: '+people.length+'</p>'+people.map(person=>'<div class="sfv-activity-item"><b>'+esc(person.name||'عضو الفريق')+'</b> · '+esc(roleName(person.role))+' <span class="vs-badge">'+esc(person.attendance_status||'لم يسجل حركة')+'</span>'+(person.attendance_at?' <small>'+esc(formatDate(person.attendance_at))+'</small>':'')+'</div>').join('')+'</div>').join('');
  const activity=(ops.activity||[]).slice(0,12).map(x=>'<li>'+esc(x.message||'نشاط')+' · '+esc(x.user_name||'')+'</li>').join('');
  return '<article class="task"><div class="section-title"><b>تقرير يوم '+esc(r.date||'')+'</b><small>'+esc(formatDate(r.generated_at||''))+'</small></div>'+
   '<div class="stats"><div class="stat">زوار المتجر الجديد<b>'+Number(r.visitors?.new_store_unique_today??r.visitors?.unique_today??0).toLocaleString('ar-SA')+'</b></div><div class="stat">طلبات المتجر الجديد<b>'+Number(orders.created_today||0).toLocaleString('ar-SA')+'</b></div><div class="stat">مهام أُنشئت<b>'+Number(tasks.created_today||0)+'</b></div><div class="stat">مهام اعتمد إنجازها<b>'+Number(tasks.completed_and_approved_today||0)+'</b></div></div>'+
   '<p>الموظفون النشطون: '+Number(company.active_staff||0)+' · المديرون: '+Number(company.active_managers||0)+' · الموظفون: '+Number(company.active_employees||0)+'</p>'+
   '<p>قيمة طلبات المتجر المكتملة: '+money(orders.completed_value_today??orders.total_value_today)+' · المبالغ المحصلة: '+money(orders.collected_value_today??orders.paid_purchase_value_today)+'</p>'+
   '<p>الربح الإجمالي التقديري للطلبات المكتملة ذات تكلفة الجملة المسجلة: '+money(orders.estimated_gross_profit_today||0)+' · طلبات أمكن حساب تكلفتها: '+Number(orders.orders_with_known_wholesale_cost_today||0)+' · عناصر بلا تكلفة جملة مسجلة: '+Number(orders.missing_wholesale_cost_items_today||0)+'</p>'+
   '<p>زيارات السجل القديم (تاريخية ومنفصلة): '+Number(r.visitors?.legacy_unique_today||0)+' · طلبات النظام القديم المسجلة اليوم (منفصلة): '+Number(r.legacy_orders?.created_today||0)+'</p>'+
   '<div class="stats"><div class="stat">إيرادات اليوم<b>'+money(finance.income_today)+'</b></div><div class="stat">مصروفات اليوم<b>'+money(finance.expenses_today)+'</b></div><div class="stat">صافي اليوم<b>'+money(finance.net_today)+'</b></div></div>'+
   '<p>الحركات المسجلة: حضور '+Number(attendance['حضور']||0)+' · غياب '+Number(attendance['غياب']||0)+' · انصراف '+Number(attendance['انصراف']||0)+'</p>'+
   '<details><summary>توزيع الموظفين والمديرين حسب القسم وحالة الدوام ('+staff.length+')</summary>'+(staffHtml||'<p class="muted">لا توجد حسابات موظفين نشطة مسجلة.</p>')+'</details>'+
   '<details><summary>توزيع المهام والتكليفات ('+Number(tasks.assignments_total||0)+')</summary>'+
   '<p class="muted">عدد المهام لكل منفّذ، مع توضيح الشخص الذي أصدر التكليف ووصف المهمة وحالتها.</p>'+
   (tasks.assignments_by_person||[]).map(person=>'<div class="task"><b>'+esc(person.person)+'</b><p>إجمالي المهام المسندة: '+Number(person.total||0)+' · أُسندت اليوم: '+Number(person.assigned_today||0)+'</p>'+
   (tasks.assignments||[]).filter(item=>(item.assignee_id||'unassigned')===person.id).map(item=>'<div class="sfv-activity-item"><b>'+esc(item.title)+'</b><p>المكلِّف: '+esc(item.assigned_by_name)+' · المنفّذ: '+esc(item.assignee_name)+' · الحالة: '+esc(item.status)+'</p>'+(item.description?'<p>'+esc(item.description)+'</p>':'')+'<small>تاريخ التكليف: '+esc(formatDate(item.created_at))+'</small></div>').join('')+'</div>').join('')+
   ((tasks.assignments||[]).length?((tasks.assignments||[]).some(item=>item.assignee_name==='غير محدد')?'<div class="task"><b>مهام دون منفّذ محدد</b><p>'+(tasks.assignments||[]).filter(item=>item.assignee_name==='غير محدد').length+'</p></div>':''):'<p class="muted">لا توجد مهام مسجلة.</p>')+'</details>'+
   '<p>طلبات الإجازة: '+Number(r.leaves?.requests_today||0)+' · الاقتراحات: '+Number(ops.suggestions_today||0)+' · مراجعات الموظفين: '+Number(ops.staff_reviews_today||0)+'</p>'+
   '<details><summary>تفاصيل حركة اليوم ('+Number(ops.activity_count||0)+')</summary><ul>'+ (activity||'<li>لا توجد حركات مسجلة.</li>') +'</ul><p>حالات الطلبات: '+esc(JSON.stringify(orders.status_counts_today||{}))+'</p><p>حالات المهام الحالية: '+esc(JSON.stringify(tasks.current_status_counts||{}))+'</p></details></article>';
 }).join('');
}
async function generateAssistantDailyReport(){
 if(me?.role!=='owner')return;
 const button=$('generateDailyReportButton'),status=$('assistantStatus');
 if(button){button.disabled=true;button.textContent='جارٍ إنشاء التقرير…';}
 if(status)status.textContent='يجمع النظام بيانات اليوم ويحفظ التقرير في الأرشيف…';
 try{
  const result=await api('assistant-daily-reports',{method:'POST',body:JSON.stringify({})});
  await refreshAdminAssistant();
  if(status)status.textContent=result.message||'تم إنشاء التقرير وحفظه في الأرشيف.';
  const archive=$('reportArchive');
  if(archive&&!archive.classList.contains('hidden'))archive.scrollIntoView({behavior:'smooth',block:'start'});
 }catch(e){
  if(status)status.textContent='تعذر إنشاء التقرير: '+e.message;
 }finally{
  if(button){button.disabled=false;button.textContent='إنشاء التقرير الآن';}
 }
}
async function refreshAdminAssistant(){
 if(me?.role!=='owner')return;
 const status=$('assistantStatus');
 if(status)status.textContent='جارٍ تحديث بيانات المساعد والتقارير اليومية…';
 try{
  const [summary,finance,orders,daily]=await Promise.all([api('owner-summary'),api('finance'),api('orders'),api('assistant-daily-reports')]);
  adminAssistantData={summary,finance,orders:orders.orders||[],dailyReports:daily.reports||[],loadedAt:new Date().toISOString()};
  renderAssistantDailyReports(adminAssistantData.dailyReports);
  if(status)status.textContent='تم تحديث بيانات المساعد والتقارير المحفوظة · '+formatDate(adminAssistantData.loadedAt);
 }catch(e){
  if(status)status.textContent='تعذر تحديث بيانات المساعد: '+e.message;
  sfvReportFault('تحديث بيانات المساعد',e.message,'owner-summary / finance / orders / assistant-daily-reports');
 }
}

async function loadAttendance(){
 const box=$('attendanceList');if(box)box.textContent='جارٍ تحميل سجل الحضور…';
 try{
  const r=await api('attendance'),records=r.records||[],targets=r.targets||[],select=$('attendanceTarget');
  if(select){
   const previous=select.value;
   select.innerHTML='<option value="">اختر الشخص التابع لك</option>'+targets.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' — '+esc(roleName(x.role))+'</option>').join('');
   if(previous&&targets.some(x=>x.id===previous))select.value=previous;
  }
  $('attendanceCheckout')?.classList.toggle('hidden',!targets.length);
  if(box)box.innerHTML=records.map(x=>'<article class="task"><div class="section-title"><b>'+esc(x.user_name||'الموظف')+'</b><span class="vs-badge">'+esc(x.kind)+'</span></div><p>'+esc(roleName(x.user_role))+' · '+esc(formatDate(x.created_at))+'</p>'+(x.notes?'<small>'+esc(x.notes)+'</small>':'')+'</article>').join('')||'<p class="muted">لا توجد حركات حضور مسجلة اليوم.</p>';
 }catch(e){if(box)box.textContent='تعذر تحميل الحضور: '+e.message;sfvReportFault('تحميل الحضور',e.message,'attendance')}
}
async function recordAttendance(kind){
 try{
  const payload={kind};
  if(kind!=='حضور'){
   payload.user_id=$('attendanceTarget')?.value||'';
   if(!payload.user_id)throw Error('اختر الشخص أولاً.');
   if(kind==='انصراف'){
    payload.time=$('attendanceTime')?.value||'';
    if(!payload.time)throw Error('أدخل وقت الانصراف.');
   }
  }
  await api('attendance',{method:'POST',body:JSON.stringify(payload)});
  if($('attendanceTime'))$('attendanceTime').value='';
  alert(kind==='حضور'?'تم تسجيل حضورك.':kind==='غياب'?'تم تسجيل الغياب.':'تم تسجيل الانصراف.');
  await loadAttendance();
 }catch(e){alert(e.message)}
}
async function loadLeaves(){
 const box=$('leaveList');if(box)box.textContent='جارٍ تحميل طلبات الإجازات…';
 try{
  const r=await api('leaves'),requests=r.requests||[],canReview=['owner','deputy_ceo','manager'].includes(me?.role);
  if(box)box.innerHTML=requests.map(x=>'<article class="task"><div class="section-title"><b>'+esc(x.user_name||'طلب إجازة')+'</b><span class="vs-badge">'+esc(x.status)+'</span></div><p>من '+esc(x.start_date)+' إلى '+esc(x.end_date)+'</p><p>'+esc(x.reason)+'</p><small>'+esc(formatDate(x.created_at))+'</small>'+(canReview&&x.status==='قيد المراجعة'&&x.user_id!==me?.id?'<div class="row" style="margin-top:8px"><button type="button" class="leave-review" data-id="'+esc(x.id)+'" data-status="مقبولة">قبول</button><button type="button" class="secondary leave-review" data-id="'+esc(x.id)+'" data-status="مرفوضة">رفض</button></div>':'')+'</article>').join('')||'<p class="muted">لا توجد طلبات إجازة.</p>';
  box?.querySelectorAll('.leave-review').forEach(btn=>btn.addEventListener('click',()=>reviewLeave(btn.dataset.id,btn.dataset.status)));
 }catch(e){if(box)box.textContent='تعذر تحميل الإجازات: '+e.message;sfvReportFault('تحميل الإجازات',e.message,'leaves')}
}
async function submitLeave(){
 const start_date=$('leaveStart')?.value||'',end_date=$('leaveEnd')?.value||'',reason=$('leaveReason')?.value.trim()||'';
 if(!start_date||!end_date||!reason)return alert('أكمل تاريخ البداية والنهاية وسبب الإجازة.');
 try{
  await api('leaves',{method:'POST',body:JSON.stringify({start_date,end_date,reason})});
  $('leaveReason').value='';alert('تم إرسال طلب الإجازة للمراجعة.');await loadLeaves();
 }catch(e){alert(e.message)}
}
async function reviewLeave(id,status){
 if(!id||!['مقبولة','مرفوضة'].includes(status))return;
 try{await api('leaves/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status})});await loadLeaves()}
 catch(e){alert(e.message)}
}

async function loadFinance(){
 if(me?.role!=='owner')return;
 const box=$('financeList');if(box)box.textContent='جارٍ تحميل السجل المالي…';
 try{
  const r=await api('finance'),t=r.totals||{};
  $('financeOpening').textContent=moneySAR(t.opening_balance||0);
  $('financeIncome').textContent=moneySAR(t.income||0);
  $('financeExpenses').textContent=moneySAR(t.expenses||0);
  $('financeNet').textContent=moneySAR(t.current_balance||0);
  if($('financeDate')&&!$('financeDate').value)$('financeDate').value=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Riyadh'});
  if(box)box.innerHTML=(r.entries||[]).map(x=>'<article class="task"><div class="section-title"><b>'+esc(x.kind)+'</b><b>'+moneySAR(x.amount)+'</b></div><p>'+esc(x.description)+'</p><small>'+esc(x.entry_date)+' · '+esc(x.creator_name||'')+' · '+esc(formatDate(x.created_at))+'</small></article>').join('')||'<p class="muted">لا توجد قيود مالية مسجلة.</p>';
 }catch(e){if(box)box.textContent='تعذر تحميل السجل المالي: '+e.message;sfvReportFault('تحميل المالية',e.message,'finance')}
}
async function addFinanceEntry(){
 const payload={kind:$('financeKind')?.value,amount:Number($('financeAmount')?.value),entry_date:$('financeDate')?.value,description:$('financeDescription')?.value.trim()};
 if(!payload.entry_date||!payload.description||!Number.isFinite(payload.amount)||payload.amount<=0)return alert('أكمل نوع القيد والمبلغ والتاريخ والوصف بشكل صحيح.');
 try{await api('finance',{method:'POST',body:JSON.stringify(payload)});$('financeAmount').value='';$('financeDescription').value='';alert('تم حفظ القيد المالي.');await loadFinance()}
 catch(e){alert(e.message)}
}

async function loadEmployeeFiles(){
 const box=$('employeeFilesList');if(box)box.textContent='جارٍ تحميل سجلات المستندات…';
 try{
  const r=await api('employee-files'),people=r.people||[],select=$('fileUser');
  $('fileCreate')?.classList.toggle('hidden',me?.role!=='owner');
  if(select){const previous=select.value;select.innerHTML=people.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' — '+esc(roleName(x.role))+'</option>').join('');if(previous&&people.some(x=>x.id===previous))select.value=previous}
  if(box)box.innerHTML=(r.files||[]).map(x=>'<article class="task"><b>'+esc(x.title)+'</b><p>'+esc(x.user_name||'')+'</p>'+(x.reference?'<p><a href="'+esc(x.reference)+'" target="_blank" rel="noopener noreferrer">فتح المرجع</a></p>':'')+(x.note?'<p>'+esc(x.note)+'</p>':'')+'<small>'+esc(formatDate(x.created_at))+'</small></article>').join('')||'<p class="muted">لا توجد سجلات مستندات.</p>';
 }catch(e){if(box)box.textContent='تعذر تحميل سجلات المستندات: '+e.message;sfvReportFault('تحميل ملفات الموظفين',e.message,'employee-files')}
}
async function addEmployeeFile(){
 const payload={user_id:$('fileUser')?.value,title:$('fileTitle')?.value.trim(),reference:$('fileReference')?.value.trim(),note:$('fileNote')?.value.trim()};
 if(!payload.user_id||!payload.title)return alert('اختر الموظف واكتب عنوان المستند.');
 try{await api('employee-files',{method:'POST',body:JSON.stringify(payload)});for(const id of ['fileTitle','fileReference','fileNote'])$(id).value='';alert('تم حفظ سجل المستند.');await loadEmployeeFiles()}
 catch(e){alert(e.message)}
}

async function loadInvoices(){
 if(me?.role!=='owner')return;
 const box=$('invoiceList');if(box)box.textContent='جارٍ تحميل الفواتير…';
 try{
  const r=await api('invoices'),rows=r.invoices||[];
  if(box)box.innerHTML=rows.map(x=>'<article class="task"><div class="section-title"><b>فاتورة '+esc(x.invoice_no)+'</b><span class="vs-badge">'+esc(x.status)+'</span></div><p>'+esc(x.customer_name)+' · '+esc(x.customer_phone||'—')+'</p><p>'+esc(x.description)+'</p><b>'+moneySAR(x.amount)+'</b><small style="display:block">'+esc(formatDate(x.created_at))+'</small>'+(x.status==='غير مدفوعة'?'<div class="row" style="margin-top:8px"><button type="button" class="invoice-status" data-id="'+esc(x.id)+'" data-status="مدفوعة">تسجيل مدفوعة</button><button type="button" class="secondary invoice-status" data-id="'+esc(x.id)+'" data-status="ملغاة">إلغاء</button></div>':'')+'</article>').join('')||'<p class="muted">لا توجد فواتير حتى الآن.</p>';
  box?.querySelectorAll('.invoice-status').forEach(btn=>btn.addEventListener('click',()=>updateInvoiceStatus(btn.dataset.id,btn.dataset.status)));
 }catch(e){if(box)box.textContent='تعذر تحميل الفواتير: '+e.message;sfvReportFault('تحميل الفواتير',e.message,'invoices')}
}
async function updateInvoiceStatus(id,status){
 if(!id||!['مدفوعة','ملغاة','غير مدفوعة'].includes(status))return;
 try{await api('invoices/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status})});await loadInvoices()}
 catch(e){alert(e.message)}
}
async function createInvoice(){
 const payload={invoice_no:$('invoiceNo')?.value.trim(),customer_name:$('invoiceCustomer')?.value.trim(),customer_phone:$('invoicePhone')?.value.trim(),amount:Number($('invoiceAmount')?.value),description:$('invoiceDescription')?.value.trim()};
 if(!payload.invoice_no||!payload.customer_name||!payload.description||!Number.isFinite(payload.amount)||payload.amount<=0)return alert('أكمل رقم الفاتورة واسم العميل والوصف والمبلغ.');
 try{await api('invoices',{method:'POST',body:JSON.stringify(payload)});for(const id of ['invoiceNo','invoiceCustomer','invoicePhone','invoiceAmount','invoiceDescription'])$(id).value='';alert('تم إنشاء الفاتورة.');await loadInvoices()}
 catch(e){alert(e.message)}
}

async function loadReports(){
 const box=$('reportsList');if(box)box.textContent='جارٍ تحميل التقارير…';
 try{
  const r=await api('reports'),tasks=r.tasks||[],reviews=r.reviews||[];
  if(box)box.innerHTML='<h3>إنجاز المهام</h3>'+(tasks.map(x=>'<article class="task"><b>'+esc(x.name)+'</b><p>'+esc(roleName(x.role))+' · إجمالي '+Number(x.total||0)+' · مكتملة '+Number(x.completed||0)+' · مفتوحة '+Number(x.open||0)+'</p></article>').join('')||'<p class="muted">لا توجد بيانات مهام.</p>')+'<h3>متوسط التقييمات</h3>'+(reviews.map(x=>'<article class="task"><b>'+esc(x.name)+'</b><p>المتوسط: '+(x.average===null?'لا يوجد':Number(x.average).toFixed(2)+' / 5')+' · عدد التقييمات: '+Number(x.count||0)+'</p></article>').join('')||'<p class="muted">لا توجد تقييمات.</p>');
 }catch(e){if(box)box.textContent='تعذر تحميل التقارير: '+e.message;sfvReportFault('تحميل التقارير',e.message,'reports')}
}
async function loadAudit(){
 if(me?.role!=='owner')return;
 const box=$('auditList');if(box)box.textContent='جارٍ تحميل سجل الرقابة…';
 try{
  const r=await api('audit'),rows=r.records||[];
  if(box)box.innerHTML=rows.map(x=>'<article class="task"><b>'+esc(x.user_name||'حساب غير متاح')+'</b><p>'+esc(x.message)+'</p><small>'+esc(formatDate(x.created_at))+' · '+esc(x.user_role||'')+'</small></article>').join('')||'<p class="muted">لا توجد عمليات مسجلة.</p>';
 }catch(e){if(box)box.textContent='تعذر تحميل سجل الرقابة: '+e.message;sfvReportFault('تحميل سجل الرقابة',e.message,'audit')}
}


const SFV_AVATAR_FALLBACK='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 80 80%22%3E%3Ccircle cx=%2240%22 cy=%2240%22 r=%2240%22 fill=%22%23173345%22/%3E%3Ccircle cx=%2240%22 cy=%2229%22 r=%2214%22 fill=%22%2356d8cb%22/%3E%3Cpath d=%22M10 80c3-20 14-30 30-30s27 10 30 30%22 fill=%22%2356d8cb%22/%3E%3C/svg%3E';
function sfvSafePhotoSrc(value){const src=String(value||'');return src.length<=500000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(src)?src:SFV_AVATAR_FALLBACK}
function sfvPhotoDecodeFallback(img){if(!img)return;img.onerror=null;img.src=SFV_AVATAR_FALLBACK}
function sfvApplyPhoto(img,value){if(!img)return;img.onerror=()=>sfvPhotoDecodeFallback(img);img.src=sfvSafePhotoSrc(value)}
async function sfvPhotoData(file){if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('اختر صورة JPG أو PNG أو WEBP.');if(file.size>6*1024*1024)throw Error('حجم الصورة يجب ألا يتجاوز 6 ميجابايت.');const bmp=await createImageBitmap(file);const scale=Math.min(1,500/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close?.();return c.toDataURL('image/jpeg',.75)}
async function sfvUploadPhoto(){try{const f=$('sfvPhotoFile').files[0];if(!f)throw Error('اختر صورة أولاً.');const image_data=await sfvPhotoData(f);await api('profile-photo',{method:'POST',body:JSON.stringify({image_data})});$('sfvPhotoFile').value='';await refresh();alert('تم تحديث الصورة الشخصية.')}catch(e){alert(e.message)}}
async function sfvDeleteMyPhoto(){if(!confirm('حذف صورتك الشخصية؟'))return;try{await api('profile-photo',{method:'POST',body:JSON.stringify({action:'remove-self'})});await refresh()}catch(e){alert(e.message)}}
async function sfvDeleteAllPhotos(){if(me?.role!=='owner')return;if(!confirm('حذف جميع الصور الشخصية نهائياً؟ لن تُحذف الحسابات أو السجلات.'))return;if(!confirm('تأكيد أخير لحذف جميع الصور؟'))return;try{await api('profile-photo',{method:'POST',body:JSON.stringify({action:'remove-all'})});await refresh();alert('تم حذف الصور.')}catch(e){alert(e.message)}}
async function sfvDeleteStaffPhoto(uid){if(me?.role!=='owner'||!confirm('حذف صورة هذا الموظف؟'))return;try{await api('profile-photo',{method:'POST',body:JSON.stringify({action:'remove-user',user_id:uid})});await refresh()}catch(e){alert(e.message)}}


async function loadControlCenter(){
 if(me?.role!=='owner')return;
 const status=$('ccStatus'),updated=$('ccUpdated'),tasksBox=$('ccAlerts');
 if(status)status.textContent='جارٍ جمع مؤشرات الإدارات…';
 try{
  const results=await Promise.allSettled([api('dashboard'),api('finance'),api('orders'),api('business-analytics'),api('reports'),api('audit')]);
  const [d,f,o,b,reports,audit]=results.map(x=>x.status==='fulfilled'?x.value:{});
  const failures=results.map((x,i)=>x.status==='rejected'?['الفريق والمهام','المالية','الطلبات','المتجر والتحليلات','التقارير','سجل الرقابة'][i]:null).filter(Boolean);
  const tasks=d.tasks||[],staff=(d.staff||[]).filter(x=>x.active&&!x.terminated_at&&x.role!=='owner'),orders=o.orders||[];
  const openTasks=tasks.filter(x=>!['مكتملة','ملغاة'].includes(x.status));
  const lateTasks=openTasks.filter(x=>Date.now()-Date.parse(x.created_at||Date.now())>48*3600000);
  const pendingOrders=orders.filter(x=>!['مكتمل','تم التسليم','ملغي','ملغى'].includes(x.status));
  const lateOrders=pendingOrders.filter(x=>Date.now()-Date.parse(x.created_at||Date.now())>48*3600000);
  const totals=b.totals||{},finance=f.totals||{};
  const set=(id,value)=>{const el=$(id);if(el)el.textContent=String(value)};
  set('ccStaff',staff.length.toLocaleString('ar-SA'));set('ccTasks',tasks.length.toLocaleString('ar-SA'));set('ccOpenTasks',openTasks.length.toLocaleString('ar-SA'));set('ccLateTasks',lateTasks.length.toLocaleString('ar-SA'));
  set('ccOrders',orders.length.toLocaleString('ar-SA'));set('ccPendingOrders',pendingOrders.length.toLocaleString('ar-SA'));set('ccVisitors',Number(totals.visitors||0).toLocaleString('ar-SA'));
  set('ccCollected',moneySAR(totals.paid_revenue||0));set('ccProfit',moneySAR(totals.estimated_gross_profit||0));set('ccBalance',moneySAR(finance.current_balance||0));
  set('ccVisualOrders',orders.length.toLocaleString('ar-SA'));set('ccVisualVisitors',Number(totals.visitors||0).toLocaleString('ar-SA'));set('ccVisualRevenue',moneySAR(totals.paid_revenue||0));set('ccVisualPending',pendingOrders.length.toLocaleString('ar-SA'));
  set('ccVisualHealth',failures.length?'PARTIAL DATA':'SYSTEM ONLINE');set('ccVisualAudit',results[5].status==='fulfilled'?'سجل الرقابة متاح · '+(audit.records||[]).length+' عملية':'تعذر التحقق من سجل الرقابة');

  const alerts=[];
  if(failures.length)alerts.push('تعذر تحميل: '+failures.join('، ')+'.');
  if(lateTasks.length)alerts.push('هناك '+lateTasks.length+' مهمة تجاوزت 48 ساعة دون إكمال.');
  if(lateOrders.length)alerts.push('هناك '+lateOrders.length+' طلباً تجاوز 48 ساعة دون اكتمال.');
  if(Number(totals.missing_cost_items||0))alerts.push('تكلفة الجملة غير مسجلة لـ '+Number(totals.missing_cost_items)+' بنداً؛ لذلك قد يكون تقدير الربح الإجمالي غير شامل.');
  if(sfvPerformance.failures.length)alerts.push('مستشعر الواجهة رصد '+sfvPerformance.failures.length+' طلبات API فاشلة مؤخراً.');
  if(tasksBox)tasksBox.innerHTML=alerts.map(x=>'<div class="task" style="border-color:#806b36">⚠️ '+esc(x)+'</div>').join('')||'<div class="notice">لا توجد تنبيهات تشغيلية بارزة وفق البيانات المتاحة.</div>';
  set('ccHealth',failures.length?'بيانات جزئية':'تم تحميل المؤشرات');
  if(status)status.textContent=failures.length?'تم تحميل جزء من البيانات؛ تعذر جلب بعض المؤشرات.':'تم تحديث مؤشرات الإدارات بنجاح.';
  if(updated)updated.textContent='آخر تحديث: '+formatDate(new Date().toISOString())+' · مؤشرات مجمعة من وحدات النظام الحالية.';
 }catch(e){if(status)status.textContent='تعذر تحميل مركز القيادة: '+e.message;if(tasksBox)tasksBox.innerHTML='<div class="task">تعذر جمع المؤشرات. تحقق من الاتصال ثم أعد المحاولة.</div>';}
}


let sfvWorkspaceCustomize=false;
function sfvWorkspaceConfig(){
 const key='sfv_workspace_v1_'+(me?.id||'guest');
 try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}
}
function sfvWorkspaceSave(config){
 const key='sfv_workspace_v1_'+(me?.id||'guest');
 try{localStorage.setItem(key,JSON.stringify(config))}catch(e){console.warn('SFV workspace preference was not saved',e)}
}
function sfvOpenWorkspace(id,focus){
 const buttons=[...document.querySelectorAll('.sfv-sidebar .tab')];
 const btn=buttons.find(x=>(x.getAttribute('onclick')||'').includes("'"+id+"'"))||null;
 showTab(id,btn);
 if(focus){
  setTimeout(()=>{const target=$(focus);if(target&&!target.classList.contains('hidden'))target.scrollIntoView({behavior:'smooth',block:'center'})},80);
 }
}
function sfvWorkspaceToggleCustomize(){
 sfvWorkspaceCustomize=!sfvWorkspaceCustomize;renderSFVWorkspace();
}
function sfvWorkspaceMove(key,delta){
 const cfg=sfvWorkspaceConfig(),order=Array.isArray(cfg.order)?cfg.order.slice():[];
 const groups=['daily','team','store','finance','leadership'];
 const current=order.length?groups.filter(x=>order.includes(x)).concat(groups.filter(x=>!order.includes(x))):groups.slice();
 const at=current.indexOf(key),next=at+delta;if(at<0||next<0||next>=current.length)return;
 [current[at],current[next]]=[current[next],current[at]];cfg.order=current;sfvWorkspaceSave(cfg);renderSFVWorkspace();
}
function sfvWorkspaceHide(key,hidden){
 const cfg=sfvWorkspaceConfig(),list=new Set(Array.isArray(cfg.hidden)?cfg.hidden:[]);
 if(hidden)list.add(key);else list.delete(key);
 cfg.hidden=[...list];sfvWorkspaceSave(cfg);renderSFVWorkspace();
}
function renderSFVWorkspace(){
 const box=$('sfvWorkspace');if(!box||!me)return;
 const active=(data.staff||[]).filter(x=>x.active&&!x.terminated_at);
 const tasks=data.tasks||[],open=tasks.filter(x=>!['مكتملة','ملغاة'].includes(x.status));
 const cfg=sfvWorkspaceConfig(),groups=[
  {key:'daily',title:'عملك اليوم',icon:'◷',desc:'مساحة تنفيذ مهامك اليومية والحضور والتواصل.',items:[['tasks','المهام'],['attendance','الحضور والانصراف'],['leaves','الإجازات'],['rooms','قاعات الفريق']],metrics:[{label:'المهام المفتوحة',value:open.length,tab:'tasks'},{label:'إجمالي المهام',value:tasks.length,tab:'tasks'}]},
  {key:'team',title:'إدارة الفريق',icon:'♙',desc:'افتح بيانات الفريق وإدارة الموظفين والأقسام والصلاحيات.',items:[['staff','ملفات الموظفين'],['departments','الأقسام'],['files','ملفات الفريق'],['staffMonitor','متابعة الفريق'],['ownerData','تفاصيل الموظفين والصلاحيات']],metrics:[{label:'الموظفون النشطون',value:active.length,tab:'staff'},{label:'الأقسام',value:(data.departments||[]).length,tab:'departments'}]},
  {key:'store',title:'المتجر والعملاء',icon:'▣',desc:'إدارة المنتجات والطلبات والعملاء ومتابعة تجربة الشراء.',items:[['storeManagement','إدارة المتجر'],['orders','طلبات العملاء'],['customers','العملاء'],['reviews','التقييمات'],['customerSuggestions','اقتراحات العملاء'],['customerEngagement','تفاعل العملاء']],metrics:[{label:'فتح إدارة المتجر',value:'↗',tab:'storeManagement'},{label:'متابعة الطلبات',value:'↗',tab:'orders'}]},
  {key:'finance',title:'المال والتقارير',icon:'◈',desc:'الوصول إلى السجلات المالية والتقارير والتحليلات المصرح بها.',items:[['finance','المالية'],['invoices','الفواتير'],['reports','تقارير الأداء'],['reportArchive','أرشيف التقارير'],['businessAnalytics','تحليلات الأعمال'],['audit','سجل الرقابة']],metrics:[{label:'التقارير',value:'↗',tab:'reports'},{label:'السجل الرقابي',value:'↗',tab:'audit'}]},
  {key:'leadership',title:'القيادة والأمان',icon:'⬡',desc:'أدوات القيادة والحماية والرقابة حسب الرتبة.',items:[['controlCenter','مركز القيادة'],['assistant','المساعد التنفيذي'],['ownerDashboard','أداء الشركة'],['secretAgent','المتابعة الخاصة'],['secretRoom','الغرفة السرية'],['roleLab','مختبر الصلاحيات']],metrics:[{label:'مركز القيادة',value:'↗',tab:'controlCenter'},{label:'الصلاحيات',value:'↗',tab:'roleLab'}]}
 ];
 const order=Array.isArray(cfg.order)?cfg.order:[],hidden=new Set(Array.isArray(cfg.hidden)?cfg.hidden:[]);
 groups.sort((a,b)=>{const ai=order.indexOf(a.key),bi=order.indexOf(b.key);return (ai<0?99:ai)-(bi<0?99:bi)});
 const visible=groups.filter(g=>g.items.some(x=>sfvMenuAllowed(x[0]))||g.metrics.some(x=>sfvMenuAllowed(x.tab)));
 const canAddStaff=!!data.permissions?.manage_staff&&sfvMenuAllowed('staff');
 box.innerHTML='<div class="sfv-workspace-toolbar"><div><b>مساحة العمل الرقمية</b><small>مؤشرات مرتبطة ببيانات حسابك وصلاحياتك</small></div><button type="button" class="secondary" onclick="sfvWorkspaceToggleCustomize()">'+(sfvWorkspaceCustomize?'إنهاء التخصيص':'تخصيص شاشتي')+'</button></div>'+
 visible.filter(g=>sfvWorkspaceCustomize||!hidden.has(g.key)).map((g,index)=>{
  const metrics=g.metrics.filter(m=>sfvMenuAllowed(m.tab));
  const items=g.items.filter(x=>sfvMenuAllowed(x[0]));
  const teamActions=g.key==='team'?((canAddStaff?'<button type="button" onclick="sfvOpenWorkspace(\\'staff\\',\\'staffCreate\\')">＋ إضافة موظف</button>':'')+(me?.role==='owner'?'<button type="button" class="secondary" onclick="sfvOpenWorkspace(\\'ownerData\\')">عرض بيانات الموظفين والصلاحيات</button>':'')):'';
  return '<article class="sfv-workspace-card '+(hidden.has(g.key)?'sfv-workspace-hidden':'')+'"><div class="sfv-workspace-top"><span class="sfv-workspace-icon">'+g.icon+'</span><div><h3>'+g.title+'</h3><span class="muted">'+items.length+' أدوات متاحة</span></div></div><p>'+g.desc+'</p><div class="sfv-workspace-metrics">'+metrics.map(m=>'<button type="button" class="sfv-workspace-metric" onclick="sfvOpenWorkspace(\\''+m.tab+'\\')"><small>'+m.label+'</small><b>'+m.value+'</b><span>فتح التفاصيل ←</span></button>').join('')+'</div><div class="sfv-workspace-actions">'+items.map(x=>'<button type="button" class="secondary" onclick="sfvOpenWorkspace(\\''+x[0]+'\\')">'+x[1]+'</button>').join('')+teamActions+'</div>'+(sfvWorkspaceCustomize?'<div class="sfv-workspace-edit"><button type="button" class="secondary" onclick="sfvWorkspaceMove(\\''+g.key+'\\',-1)" '+(index===0?'disabled':'')+'>↑ تحريك لأعلى</button><button type="button" class="secondary" onclick="sfvWorkspaceMove(\\''+g.key+'\\',1)" '+(index===visible.length-1?'disabled':'')+'>↓ تحريك لأسفل</button><button type="button" class="secondary" onclick="sfvWorkspaceHide(\\''+g.key+'\\','+(!hidden.has(g.key))+')">'+(hidden.has(g.key)?'إظهار القسم':'إخفاء من شاشتي')+'</button></div>':'')+'</article>';
 }).join('')+
 (sfvWorkspaceCustomize?'<div class="sfv-workspace-hint">تُحفظ تغييرات الترتيب والإظهار لهذه الشاشة على هذا الجهاز ولكل حساب بشكل مستقل. إخفاء بطاقة لا يغيّر صلاحياتك ولا يحذف بيانات القسم.</div>':'<div class="sfv-workspace-hint">اضغط على أي مؤشر لفتح بياناته الفعلية وإدارته. مثلاً: عدد الموظفين يفتح قائمة الفريق، ومنها الإضافة والتعديل والإيقاف ومراجعة الصلاحيات وفق رتبتك.</div>');
}
