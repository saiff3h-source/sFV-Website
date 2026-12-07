import {json,fail,sessionUser,log,id} from '../../_lib/core.js';

const readBody=async request=>{try{const raw=await request.text();if(raw.length>20000)return {};return JSON.parse(raw)}catch{return {}}};
const clean=(v,max=120)=>String(v??'').trim().slice(0,max);
const money=v=>Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1000000&&Math.round(Number(v)*100)===Number(v)*100;
async function ensureStore(env){
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_categories(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE,slug TEXT NOT NULL UNIQUE,description TEXT NOT NULL DEFAULT '',sort_order INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_products(id TEXT PRIMARY KEY,category_id TEXT NOT NULL REFERENCES store_categories(id),name TEXT NOT NULL,brand TEXT NOT NULL DEFAULT '',model_number TEXT NOT NULL,sku TEXT NOT NULL UNIQUE,description TEXT NOT NULL DEFAULT '',price REAL NOT NULL CHECK(price>=0),compare_at_price REAL,image_url TEXT,attributes_json TEXT NOT NULL DEFAULT '{}',stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK(stock_quantity>=0),active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_stock_movements(id TEXT PRIMARY KEY,product_id TEXT NOT NULL REFERENCES store_products(id),movement_type TEXT NOT NULL,quantity_change INTEGER NOT NULL,quantity_after INTEGER NOT NULL,reason TEXT NOT NULL,created_by TEXT NOT NULL,created_at TEXT NOT NULL)").run();
 await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_store_products_category_active ON store_products(category_id,active,name)").run();
 await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_store_stock_product_created ON store_stock_movements(product_id,created_at)").run();
 const defaults=[['shoes','الأحذية','shoes','أحذية رياضية ويومية وموديلات متنوعة',1],['electronics','الإلكترونيات','electronics','أجهزة وملحقات تقنية',2],['clothing','الملابس','clothing','ملابس رجالية ونسائية ورياضية',3],['accessories','الإكسسوارات','accessories','ساعات وحقائب ونظارات وإضافات',4]];
 for(const [idv,name,slug,description,sort] of defaults)await env.DB.prepare("INSERT OR IGNORE INTO store_categories(id,name,slug,description,sort_order,active,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?)").bind(idv,name,slug,description,sort,new Date().toISOString(),new Date().toISOString()).run();
}
async function owner(request,env){const user=await sessionUser(request,env);return user?.role==='owner'?user:null}
export async function onRequest({request,env,params}){
 try{
  await ensureStore(env);
  const method=request.method.toUpperCase(),parts=new URL(request.url).pathname.replace(/^\/api\/store\/?/,'').split('/').filter(Boolean),route=parts[0]||'',sub=parts[1]||'';
  if(method==='GET'&&route==='categories'){
   const admin=new URL(request.url).searchParams.get('admin')==='1';
   if(admin&&!await owner(request,env))return fail('هذه البيانات لرئيس التنفيذ فقط.',403);
   const rows=await env.DB.prepare('SELECT c.*, (SELECT COUNT(*) FROM store_products p WHERE p.category_id=c.id AND p.active=1) product_count FROM store_categories c '+(admin?'':'WHERE c.active=1')+' ORDER BY c.sort_order,c.name').all();
   return json({categories:rows.results||[]});
  }
  if(method==='GET'&&route==='products'){
   const admin=new URL(request.url).searchParams.get('admin')==='1';
   if(admin&&!await owner(request,env))return fail('هذه البيانات لرئيس التنفيذ فقط.',403);
   const category=new URL(request.url).searchParams.get('category')||'';
   const rows=await env.DB.prepare('SELECT p.*,c.name category_name,c.slug category_slug FROM store_products p JOIN store_categories c ON c.id=p.category_id WHERE '+(admin?'1=1':'p.active=1 AND c.active=1')+(category?' AND (p.category_id=? OR c.slug=?)':'')+' ORDER BY c.sort_order,p.name LIMIT 500').bind(...(category?[category,category]:[])).all();
   return json({products:(rows.results||[]).map(p=>{const {stock_quantity,...visible}=p;return {...visible,availability:Number(stock_quantity)>0?'متوفر':'غير متوفر',in_stock:Number(stock_quantity)>0,attributes:(()=>{try{return JSON.parse(p.attributes_json)}catch{return {}}})()}})});
  }
  if(method==='GET'&&route==='inventory'){
   if(!await owner(request,env))return fail('المخزون متاح لرئيس التنفيذ فقط.',403);
   const rows=await env.DB.prepare('SELECT p.id,p.name,p.brand,p.model_number,p.sku,p.price,p.stock_quantity,p.active,c.name category_name FROM store_products p JOIN store_categories c ON c.id=p.category_id ORDER BY c.name,p.name').all();
   const summary=await env.DB.prepare('SELECT COUNT(*) products,COALESCE(SUM(stock_quantity),0) units,COALESCE(SUM(stock_quantity*price),0) retail_value FROM store_products WHERE active=1').first();
   return json({items:rows.results||[],summary});
  }
  if(!['POST','PUT','DELETE'].includes(method))return fail('المسار غير موجود.',404);
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return fail('مصدر الطلب غير مسموح.',403);
  const user=await owner(request,env);if(!user)return fail('هذه العملية لرئيس التنفيذ فقط.',403);
  const b=await readBody(request),now=new Date().toISOString();
  if(route==='categories'&&method==='POST'){
   const name=clean(b.name,70),slug=clean(b.slug,70).toLowerCase().replace(/[^a-z0-9-]/g,'-');
   if(!name||!slug)return fail('أدخل اسم القسم ورمزه الإنجليزي.');
   const cid=id();await env.DB.prepare('INSERT INTO store_categories(id,name,slug,description,sort_order,active,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?)').bind(cid,name,slug,clean(b.description,240),Math.max(0,Math.min(99,Number(b.sort_order)||0)),now,now).run();
   await log(env,user.id,'إضافة قسم متجر: '+name);return json({ok:true,id:cid});
  }
  if(route==='categories'&&sub&&method==='PUT'){
   const name=clean(b.name,70);if(!name)return fail('اسم القسم مطلوب.');
   await env.DB.prepare('UPDATE store_categories SET name=?,description=?,sort_order=?,active=?,updated_at=? WHERE id=?').bind(name,clean(b.description,240),Math.max(0,Math.min(99,Number(b.sort_order)||0)),b.active===false?0:1,now,sub).run();
   await log(env,user.id,'تعديل قسم متجر: '+name);return json({ok:true});
  }
  if(route==='categories'&&sub&&method==='DELETE'){
   const count=await env.DB.prepare('SELECT COUNT(*) n FROM store_products WHERE category_id=? AND active=1').bind(sub).first();
   if(Number(count?.n)>0)return fail('لا يمكن حذف قسم يحتوي على منتجات نشطة. انقل المنتجات أو أرشفها أولاً.');
   await env.DB.prepare('UPDATE store_categories SET active=0,updated_at=? WHERE id=?').bind(now,sub).run();
   await log(env,user.id,'أرشفة قسم متجر '+sub);return json({ok:true});
  }
  if(route==='products'&&method==='POST'){
   const category=clean(b.category_id,100),name=clean(b.name,120),brand=clean(b.brand,80),model=clean(b.model_number,80),sku=clean(b.sku,60),price=Number(b.price),stock=Number(b.stock_quantity||0),image=clean(b.image_url,500),compare=b.compare_at_price===''||b.compare_at_price==null?null:Number(b.compare_at_price);
   const cat=await env.DB.prepare('SELECT id FROM store_categories WHERE id=? AND active=1').bind(category).first();
   if(!cat||!name||!model||!sku||!money(price)||!Number.isInteger(stock)||stock<0||stock>1000000||!/^https:\/\//i.test(image)&&image)return fail('تحقق من القسم والاسم ورقم الموديل وSKU والسعر والكمية ورابط الصورة HTTPS.');
   if(compare!==null&&!money(compare))return fail('سعر المقارنة غير صحيح.');
   const pid=id();await env.DB.prepare('INSERT INTO store_products(id,category_id,name,brand,model_number,sku,description,price,compare_at_price,image_url,attributes_json,stock_quantity,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)').bind(pid,category,name,brand,model,sku,clean(b.description,1200),price,compare,image||null,JSON.stringify(b.attributes&&typeof b.attributes==='object'?b.attributes:{}),stock,now,now).run();
   if(stock>0)await env.DB.prepare('INSERT INTO store_stock_movements(id,product_id,movement_type,quantity_change,quantity_after,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id(),pid,'رصيد افتتاحي',stock,stock,'إضافة منتج جديد',user.id,now).run();
   await log(env,user.id,'إضافة منتج للمتجر: '+name+' / '+model);return json({ok:true,id:pid});
  }
  if(route==='products'&&sub&&method==='PUT'){
   const category=clean(b.category_id,100),name=clean(b.name,120),model=clean(b.model_number,80),sku=clean(b.sku,60),price=Number(b.price),stock=Number(b.stock_quantity),image=clean(b.image_url,500),compare=b.compare_at_price===''||b.compare_at_price==null?null:Number(b.compare_at_price);
   if(!name||!model||!sku||!money(price)||!Number.isInteger(stock)||stock<0||stock>1000000)return fail('تحقق من اسم المنتج والموديل ورقم SKU والسعر والكمية.');
   if(compare!==null&&!money(compare))return fail('سعر المقارنة غير صحيح.');
   const old=await env.DB.prepare('SELECT stock_quantity FROM store_products WHERE id=?').bind(sub).first();if(!old)return fail('المنتج غير موجود.',404);
   const delta=stock-Number(old.stock_quantity),statements=[env.DB.prepare('UPDATE store_products SET category_id=?,name=?,brand=?,model_number=?,sku=?,description=?,price=?,compare_at_price=?,image_url=?,attributes_json=?,stock_quantity=?,active=?,updated_at=? WHERE id=?').bind(category,name,clean(b.brand,80),model,sku,clean(b.description,1200),price,compare,image||null,JSON.stringify(b.attributes&&typeof b.attributes==='object'?b.attributes:{}),stock,b.active===false?0:1,now,sub)];
   if(delta)statements.push(env.DB.prepare('INSERT INTO store_stock_movements(id,product_id,movement_type,quantity_change,quantity_after,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id(),sub,'تعديل يدوي',delta,stock,'تعديل كمية المنتج',user.id,now));
   await env.DB.batch(statements);await log(env,user.id,'تعديل منتج المتجر: '+name);return json({ok:true});
  }
  if(route==='products'&&sub&&method==='DELETE'){
   await env.DB.prepare('UPDATE store_products SET active=0,updated_at=? WHERE id=?').bind(now,sub).run();await log(env,user.id,'أرشفة منتج المتجر '+sub);return json({ok:true});
  }
  if(route==='stock'&&sub&&method==='POST'){
   const delta=Number(b.quantity_change),reason=clean(b.reason,240);if(!Number.isInteger(delta)||delta===0||Math.abs(delta)>100000||!reason)return fail('أدخل تغيير كمية صحيحاً وسبب الحركة.');
   const p=await env.DB.prepare('SELECT stock_quantity FROM store_products WHERE id=? AND active=1').bind(sub).first();if(!p)return fail('المنتج غير موجود.',404);
   const next=Number(p.stock_quantity)+delta;if(next<0)return fail('لا يمكن أن يصبح المخزون بالسالب.');
   await env.DB.batch([env.DB.prepare('UPDATE store_products SET stock_quantity=?,updated_at=? WHERE id=?').bind(next,now,sub),env.DB.prepare('INSERT INTO store_stock_movements(id,product_id,movement_type,quantity_change,quantity_after,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id(),sub,delta>0?'توريد':'سحب',delta,next,reason,user.id,now)]);
   await log(env,user.id,'حركة مخزون: '+p.id+' ('+delta+')');return json({ok:true,stock_quantity:next});
  }
  return fail('المسار غير موجود.',404);
 }catch(error){console.error('SFV store API error',error?.stack||error);return fail(String(error?.message||'تعذر تنفيذ العملية.').includes('UNIQUE constraint failed')?'القيمة مستخدمة مسبقاً؛ تحقق من رمز القسم أو SKU.':'حدث خطأ في المتجر أو قاعدة البيانات.',500)}
}
