import {json,fail,sessionUser,log,id} from '../../_lib/core.js';

const readBody=async request=>{try{const raw=await request.text();if(raw.length>30000)return {};return JSON.parse(raw)}catch{return {}}};
const clean=(v,max=180)=>String(v??'').trim().slice(0,max);
const money=v=>Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100000000&&Math.round(Number(v)*100)===Number(v)*100;
const allowedStatus=['جديد','قيد التفاوض','معتمد','موقوف'];
async function ensure(env){
 await env.DB.prepare(`CREATE TABLE IF NOT EXISTS sfv_suppliers(
 id TEXT PRIMARY KEY,name TEXT NOT NULL,country TEXT NOT NULL DEFAULT 'السعودية',city TEXT NOT NULL DEFAULT '',
 categories TEXT NOT NULL DEFAULT '',contact_name TEXT NOT NULL DEFAULT '',phone TEXT NOT NULL DEFAULT '',
 email TEXT NOT NULL DEFAULT '',website TEXT NOT NULL DEFAULT '',address TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'جديد',payment_terms TEXT NOT NULL DEFAULT '',shipping_terms TEXT NOT NULL DEFAULT '',
 warranty_terms TEXT NOT NULL DEFAULT '',minimum_order TEXT NOT NULL DEFAULT '',notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,updated_at TEXT NOT NULL,archived INTEGER NOT NULL DEFAULT 0
 )`).run();
 await env.DB.prepare(`CREATE TABLE IF NOT EXISTS sfv_supplier_offers(
 id TEXT PRIMARY KEY,supplier_id TEXT NOT NULL REFERENCES sfv_suppliers(id),product_name TEXT NOT NULL,
 brand TEXT NOT NULL DEFAULT '',model_number TEXT NOT NULL DEFAULT '',category TEXT NOT NULL DEFAULT '',
 image_url TEXT NOT NULL DEFAULT '',currency TEXT NOT NULL DEFAULT 'SAR',wholesale_price REAL,
 retail_price REAL,minimum_quantity INTEGER NOT NULL DEFAULT 1,shipping_days TEXT NOT NULL DEFAULT '',
 warranty TEXT NOT NULL DEFAULT '',availability TEXT NOT NULL DEFAULT 'يحتاج تأكيد',
 notes TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL,archived INTEGER NOT NULL DEFAULT 0
 )`).run();
 await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_sfv_suppliers_status ON sfv_suppliers(archived,status,name)').run();
 await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_sfv_supplier_offers_supplier ON sfv_supplier_offers(supplier_id,archived,product_name)').run();
}
export async function onRequest({request,env}){
 if(!env.DB)return fail('قاعدة البيانات غير متاحة.',503);
 if(!['GET','HEAD','OPTIONS'].includes(request.method)){
  const origin=request.headers.get('Origin');if(origin!==new URL(request.url).origin)return fail('طلب غير مسموح.',403);
 }
 try{
  const user=await sessionUser(request,env);
  if(!user)return fail('يلزم تسجيل الدخول.',401);
  if(user.role!=='owner')return fail('مركز الموردين متاح لرئيس التنفيذ فقط.',403);
  await ensure(env);
  const url=new URL(request.url),parts=url.pathname.replace(/^\/api\/?/,'').split('/').filter(Boolean);
  const route=parts[0]||'',sub=parts[1],third=parts[2],method=request.method;
  if(route==='suppliers'&&method==='GET'){
   const rows=await env.DB.prepare('SELECT * FROM sfv_suppliers ORDER BY archived ASC,updated_at DESC').all();
   const offers=await env.DB.prepare('SELECT * FROM sfv_supplier_offers ORDER BY archived ASC,updated_at DESC').all();
   return json({suppliers:rows.results||[],offers:offers.results||[]});
  }
  if(route==='suppliers'&&method==='POST'){
   const b=await readBody(request),name=clean(b.name,180);
   if(!name)return fail('اسم المورد مطلوب.');
   const status=allowedStatus.includes(b.status)?b.status:'جديد',now=new Date().toISOString(),sid=id();
   await env.DB.prepare('INSERT INTO sfv_suppliers(id,name,country,city,categories,contact_name,phone,email,website,address,status,payment_terms,shipping_terms,warranty_terms,minimum_order,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(sid,name,clean(b.country,80)||'السعودية',clean(b.city,100),clean(b.categories,500),clean(b.contact_name,140),clean(b.phone,50),clean(b.email,180),clean(b.website,500),clean(b.address,300),status,clean(b.payment_terms,500),clean(b.shipping_terms,500),clean(b.warranty_terms,500),clean(b.minimum_order,200),clean(b.notes,2000),now,now).run();
   await log(env,user.id,'إضافة مورد إلى مركز الموردين: '+name);
   return json({ok:true,id:sid});
  }
  if(route==='suppliers'&&sub&&third==='offers'&&method==='POST'){
   const b=await readBody(request),supplier=await env.DB.prepare('SELECT id FROM sfv_suppliers WHERE id=? AND archived=0').bind(sub).first();
   if(!supplier)return fail('المورد غير موجود.');
   const name=clean(b.product_name,180);if(!name)return fail('اسم المنتج مطلوب.');
   if(b.wholesale_price!==''&&b.wholesale_price!==null&&b.wholesale_price!==undefined&&!money(b.wholesale_price))return fail('سعر الجملة غير صحيح.');
   if(b.retail_price!==''&&b.retail_price!==null&&b.retail_price!==undefined&&!money(b.retail_price))return fail('سعر البيع غير صحيح.');
   const now=new Date().toISOString(),oid=id();
   await env.DB.prepare('INSERT INTO sfv_supplier_offers(id,supplier_id,product_name,brand,model_number,category,image_url,currency,wholesale_price,retail_price,minimum_quantity,shipping_days,warranty,availability,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(oid,sub,name,clean(b.brand,100),clean(b.model_number,100),clean(b.category,100),clean(b.image_url,1000),['SAR','USD','CNY'].includes(b.currency)?b.currency:'SAR',b.wholesale_price===''||b.wholesale_price==null?null:Number(b.wholesale_price),b.retail_price===''||b.retail_price==null?null:Number(b.retail_price),Math.max(1,Math.min(100000,Number(b.minimum_quantity)||1)),clean(b.shipping_days,100),clean(b.warranty,500),clean(b.availability,80)||'يحتاج تأكيد',clean(b.notes,1000),now,now).run();
   await log(env,user.id,'إضافة عرض منتج من مورد: '+name);
   return json({ok:true,id:oid});
  }
  if(route==='suppliers'&&sub&&method==='PATCH'){
   const b=await readBody(request),exists=await env.DB.prepare('SELECT id FROM sfv_suppliers WHERE id=?').bind(sub).first();if(!exists)return fail('المورد غير موجود.',404);
   if(b.status&&!allowedStatus.includes(b.status))return fail('حالة المورد غير صحيحة.');
   const fields=['name','country','city','categories','contact_name','phone','email','website','address','status','payment_terms','shipping_terms','warranty_terms','minimum_order','notes'];
   const sets=[],vals=[];for(const key of fields)if(b[key]!==undefined){sets.push(key+'=?');vals.push(clean(b[key],key==='notes'?2000: key==='categories'?500:500))}
   if(!sets.length)return fail('لا توجد تعديلات.');
   sets.push('updated_at=?');vals.push(new Date().toISOString(),sub);
   await env.DB.prepare('UPDATE sfv_suppliers SET '+sets.join(',')+' WHERE id=?').bind(...vals).run();
   await log(env,user.id,'تعديل بيانات مورد');return json({ok:true});
  }
  if(route==='suppliers'&&sub&&method==='DELETE'){
   await env.DB.prepare('UPDATE sfv_suppliers SET archived=1,updated_at=? WHERE id=?').bind(new Date().toISOString(),sub).run();
   await log(env,user.id,'أرشفة مورد');return json({ok:true});
  }
  if(route==='supplier-offers'&&sub&&method==='PATCH'){
   const b=await readBody(request),exists=await env.DB.prepare('SELECT id FROM sfv_supplier_offers WHERE id=?').bind(sub).first();if(!exists)return fail('العرض غير موجود.',404);
   const fields=['product_name','brand','model_number','category','image_url','currency','shipping_days','warranty','availability','notes','minimum_quantity','wholesale_price','retail_price'];
   const sets=[],vals=[];for(const key of fields)if(b[key]!==undefined){let value=b[key];if(key==='wholesale_price'||key==='retail_price'){if(value!==''&&value!==null&&!money(value))return fail('السعر غير صحيح.');value=value===''?null:value===null?null:Number(value)}else if(key==='minimum_quantity')value=Math.max(1,Math.min(100000,Number(value)||1));else if(key==='currency'&&!['SAR','USD','CNY'].includes(value))return fail('العملة غير صحيحة.');else value=clean(value, key==='notes'?1000:500);sets.push(key+'=?');vals.push(value)}
   if(!sets.length)return fail('لا توجد تعديلات.');sets.push('updated_at=?');vals.push(new Date().toISOString(),sub);
   await env.DB.prepare('UPDATE sfv_supplier_offers SET '+sets.join(',')+' WHERE id=?').bind(...vals).run();await log(env,user.id,'تعديل عرض مورد');return json({ok:true});
  }
  if(route==='supplier-offers'&&sub&&method==='DELETE'){
   await env.DB.prepare('UPDATE sfv_supplier_offers SET archived=1,updated_at=? WHERE id=?').bind(new Date().toISOString(),sub).run();await log(env,user.id,'أرشفة عرض مورد');return json({ok:true});
  }
  return fail('المسار غير موجود.',404);
 }catch(error){return fail('تعذر تنفيذ العملية في مركز الموردين.',500)}
}