const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const cookieId=req=>{const raw=req.headers.get("Cookie")||"";const m=raw.match(/(?:^|; )tvx=([a-f0-9-]{36})/);return m?.[1]||null};
const validId=s=>typeof s==="string"&&/^[a-f0-9-]{36}$/i.test(s);
async function profile(db,id){return db.prepare("SELECT id,nickname,created_at,updated_at FROM profiles WHERE id=?").bind(id).first()}
export default {async fetch(req,env){const u=new URL(req.url);if(u.pathname.startsWith("/api/"))return api(req,env,u);return env.ASSETS.fetch(req)}};
async function api(req,env,u){
 if(!env.DB)return json({error:"database_unavailable"},503);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{allow:"GET,POST,PUT,DELETE,OPTIONS"}});
 if(u.pathname==="/api/account"){
  let id=cookieId(req),p=id?await profile(env.DB,id):null;
  if(req.method==="GET"){if(!p)return json({profile:null},401);return json({profile:p})}
  if(req.method==="POST"){
   let body;try{body=await req.json()}catch{return json({error:"invalid_json"},400)}
   const nickname=String(body.nickname||body.name||"").trim();if(nickname.length<2||nickname.length>32)return json({error:"invalid_nickname"},400);
   if(!id||!p){id=crypto.randomUUID();await env.DB.prepare("INSERT INTO profiles(id,nickname) VALUES(?,?)").bind(id,nickname).run();p=await profile(env.DB,id);return json({profile:p},201,{"set-cookie":`tvx=${id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`})}
   await env.DB.prepare("UPDATE profiles SET nickname=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(nickname,id).run();return json({profile:await profile(env.DB,id)})
  }
  if(req.method==="DELETE"){if(!p)return json({profile:null},401);await env.DB.prepare("DELETE FROM profiles WHERE id=?").bind(id).run();return json({ok:true},{"set-cookie":"tvx=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"})}
  return json({error:"method_not_allowed"},405,{allow:"GET,POST,DELETE,OPTIONS"});
 }
 const id=cookieId(req);if(!id||!await profile(env.DB,id))return json({error:"unauthorized"},401);
 if(u.pathname==="/api/backup"){
  if(req.method==="GET"){const b=await env.DB.prepare("SELECT version,ciphertext,updated_at FROM backups WHERE profile_id=?").bind(id).first();return json(b?{version:b.version,data:b.ciphertext,updatedAt:b.updated_at}:{version:null,data:null})}
  if(req.method==="PUT"){const version=req.headers.get("X-Version"),ciphertext=await req.text();if(ciphertext.length<20||ciphertext.length>1500000)return json({error:"invalid_payload"},413);const old=await env.DB.prepare("SELECT version FROM backups WHERE profile_id=?").bind(id).first();if((old?.version||null)!==(version||null))return json({error:"conflict"},409);const next=crypto.randomUUID();await env.DB.prepare("INSERT INTO backups(profile_id,version,ciphertext) VALUES(?,?,?) ON CONFLICT(profile_id) DO UPDATE SET version=excluded.version,ciphertext=excluded.ciphertext,updated_at=CURRENT_TIMESTAMP").bind(id,next,ciphertext).run();return json({version:next})}
  if(req.method==="POST"){const version=req.headers.get("X-Version"),b=await env.DB.prepare("SELECT version,ciphertext FROM backups WHERE profile_id=?").bind(id).first();if(!b)return json({error:"not_found"},404);if(version&&version!==b.version)return json({error:"conflict"},409);return json({version:b.version,data:b.ciphertext})}
  if(req.method==="DELETE"){const version=req.headers.get("X-Version");const b=await env.DB.prepare("SELECT version FROM backups WHERE profile_id=?").bind(id).first();if(!b)return json({ok:true});if(version&&version!==b.version)return json({error:"conflict"},409);await env.DB.prepare("DELETE FROM backups WHERE profile_id=?").bind(id).run();return json({ok:true})}
  return json({error:"method_not_allowed"},405,{allow:"GET,PUT,POST,DELETE,OPTIONS"});
 }
 if(u.pathname==="/api/workouts"){
  if(req.method==="GET"){const rows=await env.DB.prepare("SELECT id,title,completed_at AS completedAt,duration_minutes AS durationMinutes,sets,payload FROM workouts WHERE profile_id=? ORDER BY completed_at DESC LIMIT 200").bind(id).all();return json({workouts:rows.results})}
  if(req.method==="POST"){let b;try{b=await req.json()}catch{return json({error:"invalid_json"},400)}const title=String(b.title||"Workout").slice(0,100),duration=Math.max(0,Math.min(600,Number(b.durationMinutes)||0)),sets=Math.max(0,Math.min(500,Number(b.sets)||0)),wid=crypto.randomUUID();await env.DB.prepare("INSERT INTO workouts(id,profile_id,title,completed_at,duration_minutes,sets,payload) VALUES(?,?,?,CURRENT_TIMESTAMP,?,?,?)").bind(wid,id,title,duration,sets,JSON.stringify(b.payload||{}).slice(0,20000)).run();return json({ok:true,id:wid},201)}
  return json({error:"method_not_allowed"},405,{allow:"GET,POST,OPTIONS"});
 }
 if(u.pathname==="/api/health")return json({ok:true,service:"TRAINVEX"});
 return json({error:"not_found"},404)
}
