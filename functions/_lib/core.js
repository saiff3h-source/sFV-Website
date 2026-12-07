export const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'no-referrer','cross-origin-resource-policy':'same-origin'}});
export const fail=(msg,status=400)=>json({error:msg},status);
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const rand=n=>crypto.getRandomValues(new Uint8Array(n));
export async function hashPassword(password,saltHex){const salt=saltHex?Uint8Array.from(saltHex.match(/../g).map(x=>parseInt(x,16))):rand(16);const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:100000,hash:'SHA-256'},key,256);return {salt:hex(salt),hash:hex(bits)}}
export async function checkPassword(password,salt,expected){const x=await hashPassword(password,salt);return x.hash===expected}
export async function sessionUser(request,env){const token=request.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith('sfv_session='))?.slice(12);if(!token)return null;const digest=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));const row=await env.DB.prepare('SELECT u.id,u.name,u.email,u.whatsapp_phone,u.role,u.department_id,d.name department_name,u.active FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN departments d ON d.id=u.department_id WHERE s.token_hash=? AND s.expires_at>? AND u.active=1').bind(digest,Date.now()).first();return row||null}
export function cookie(value,maxAge){return `sfv_session=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`}
export async function log(env,userId,message){
 const now=new Date().toISOString();
 const [,actor]=await Promise.all([env.DB.prepare('INSERT INTO activity(user_id,message,created_at) VALUES(?,?,?)').bind(userId,message,now).run(),env.DB.prepare('SELECT role,department_id FROM users WHERE id=?').bind(userId).first()]);
 if(actor?.role==='assistant_manager'&&actor.department_id){
  const managers=await env.DB.prepare("SELECT id FROM users WHERE role='manager' AND active=1 AND department_id=?").bind(actor.department_id).all();
  if(managers.results.length) await env.DB.batch(managers.results.map(m=>env.DB.prepare('INSERT INTO notifications(id,recipient_id,actor_id,message,created_at,read_at) VALUES(?,?,?,?,?,NULL)').bind(crypto.randomUUID(),m.id,userId,message,now)));
 }
}
export const id=()=>crypto.randomUUID();
export function canManageStaff(u,target){return u.role==='owner'||(u.role==='deputy_ceo'&&target.role!=='owner'&&target.id!==u.id)||(['manager','deputy_manager'].includes(u.role)&&u.department_id===target.department_id&&(u.role==='manager'?['deputy_manager','assistant_manager','employee']:['assistant_manager','employee']).includes(target.role))}
export function canSeeUser(u,target){return u.role==='owner'||(u.role==='deputy_ceo'&&target.role!=='owner')||(['manager','assistant_manager'].includes(u.role)&&u.department_id===target.department_id)||u.id===target.id}
