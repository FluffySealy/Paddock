const ENC=new TextEncoder(),DEC=new TextDecoder();
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),b64=a=>btoa(String.fromCharCode(...a));
async function key(env){if(!env.PADDOCK_ENCRYPTION_KEY)throw Error('Missing configuration');return crypto.subtle.importKey('raw',bytes(env.PADDOCK_ENCRYPTION_KEY),{name:'AES-GCM'},false,['encrypt','decrypt']);}
async function encrypt(env,uid,value){const iv=crypto.getRandomValues(new Uint8Array(12));const buf=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:ENC.encode(uid)},await key(env),ENC.encode(value));return b64(iv)+'.'+b64(new Uint8Array(buf))}
async function decrypt(env,uid,value){const [iv,blob]=value.split('.');return DEC.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:ENC.encode(uid)},await key(env),bytes(blob)))}
const get=(db,uid)=>db.prepare('SELECT * FROM live_connection WHERE uid = ?').bind(uid).first();
const nowDay=()=>new Date().toISOString().slice(0,10);
const cleanStr=(x,max=180)=>typeof x==='string'?x.slice(0,max):'';
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?new Date(x).toISOString():null;
const dec=p=>typeof p==='number'&&p>=100?1+p/100:typeof p==='number'&&p<=-100?1+100/-p:null;
export function normalizeOdds(data){
 if(!Array.isArray(data))throw Error('Unexpected odds response');
 const results=[];
 for(const e of data){
  const off=iso(e?.commence_time),id=String(e?.id??'').slice(0,120);if(!off||!id||!e.home_team)continue;
  const book=e.bookmakers?.find?.(b=>b.key==='betfair_ex');if(!book)continue;
  const markets=(book.markets||[]).filter(m=>m.key==='race_winner'&&!m.suspended_at);
  if(!markets.length)continue;
  const m=markets.sort((a,b)=>Date.parse(b.last_update||0)-Date.parse(a.last_update||0))[0],updated=iso(m.last_update);
  const runners=[], seen=new Set();
  for(const o of m.outcomes||[]){
   const n=cleanStr(o.name||o.description);if(!n||seen.has(n.toLowerCase()))continue;seen.add(n.toLowerCase());
   const last=iso(o.last_seen_at), price=dec(o.price), available=!(last&&updated&&Date.parse(last)<Date.parse(updated));
   runners.push({name:n,id:cleanStr(String(o.book_outcome_id??n)),price:available&&price!==null?price:null,seen:last||updated,change:iso(o.last_change_at),unavailable:!available})
  }
  if(runners.length)results.push({id,name:cleanStr(e.home_team),off,updated,runners});
 }
 return results.sort((a,b)=>Date.parse(a.off)-Date.parse(b.off));
}
async function propRequest(token){
 const r=await fetch('https://api.prop-line.com/v1/sports/horse_racing/odds?markets=race_winner&bookmakers=betfair_ex',{headers:{'X-API-Key':token,'Accept':'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
 let remaining=r.headers.get('X-Daily-Remaining');remaining=remaining!==null&&/^\d+$/.test(remaining)?Number(remaining):null;
 if(!r.ok)return {error:'Provider returned HTTP '+r.status,status:r.status,remaining};
 try{return {races:normalizeOdds(await r.json()),remaining}}catch{return {error:'Provider response did not match its published schema.',status:502,remaining}}
}
function rowPayload(row,state='snapshot',message=''){return {state,message,races:row?.odds_json?JSON.parse(row.odds_json):[],fetchedAt:row?.fetched_at||null,remaining:row?.remaining??null,used:row?.day===nowDay()?row.used:0}}
function requestDelay(races,course,now){const upcoming=races.filter(r=>r.name.toLowerCase().startsWith(course.toLowerCase())&&Date.parse(r.off)>now);return upcoming.some(r=>Date.parse(r.off)-now<=600000)?10000:30000}
const formGet=(db,uid)=>db.prepare('SELECT * FROM formfav_connection WHERE uid=?').bind(uid).first();
const londonDate=x=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(x));
const normalizeName=s=>String(s||'').toLowerCase().replace(/\s*\([a-z]{2,3}\)\s*$/i,'').replace(/[^a-z0-9]/g,'');
export function matchMeeting(race,data){
 const name=String(race.name||''),m=name.match(/\s+R(\d+)\s*$/i);const course=normalizeName(name.replace(/\s+R\d+\s*$/i,'').replace(/\s+\d{1,2}:\d{2}\s*$/,''));
 const matches=[];
 for(const meeting of data?.meetings||[]) {
  if(normalizeName(meeting.track)!==course || meeting.abandoned || !meeting.slug || !meeting.country)continue;
  for(const r of meeting.races||[])if(!r.abandoned&&Date.parse(r.startTime)===Date.parse(race.off)&&(!m||Number(m[1])===r.raceNumber))matches.push({track:meeting.track,slug:meeting.slug,country:meeting.country,raceNumber:r.raceNumber,off:r.startTime});
 }
 return matches.length===1?matches[0]:null;
}
const nn=x=>Number.isFinite(x)&&x>=0?x:null;
function statsGroup(s){return s&&nn(s.starts)!==null?{starts:s.starts,wins:nn(s.wins),places:nn(s.places),winPercent:s.starts>0&&nn(s.wins)!==null?Math.round(s.wins/s.starts*1000)/10:null,placePercent:s.starts>0&&nn(s.places)!==null?Math.round(s.places/s.starts*1000)/10:null}:null}
export function normalizeForm(data,race,match){
 if(!Array.isArray(data?.runners)||normalizeName(data.track)!==normalizeName(match.track)||Number(data.raceNumber)!==match.raceNumber||Date.parse(data.startTime)!==Date.parse(race.off))return null;
 const formNames=new Map();
 for(const h of data.runners){const n=normalizeName(h.name);if(!n)continue;formNames.set(n,[...(formNames.get(n)||[]),h])}
 const runners=[];
 for(const [n,candidates] of formNames){if(candidates.length!==1)continue;const h=candidates[0],oddsNames=race.runners.filter(r=>normalizeName(r.name)===n);if(oddsNames.length>1)continue;
  runners.push({name:oddsNames[0]?.name||cleanStr(h.name),number:h.scratched?'NR':String(h.number??''),jockey:cleanStr(h.jockey),trainer:cleanStr(h.trainer),form:cleanStr(h.form,25),longForm:cleanStr(h.last20Starts,40),age:nn(h.age),weight:nn(h.weight),barrier:nn(h.barrier),sex:cleanStr(h.sex),sire:cleanStr(h.sire),dam:cleanStr(h.dam),prizeMoney:cleanStr(h.careerPrizeMoney),overall:statsGroup(h.stats?.overall),track:statsGroup(h.stats?.track),distance:statsGroup(h.stats?.distance),trackDistance:statsGroup(h.stats?.trackDistance),conditions:Object.fromEntries(Object.entries(h.stats?.conditions||{}).filter(([k])=>['good','soft','heavy','firm','synthetic'].includes(k)).map(([k,v])=>[k,statsGroup(v)]))})
 }
 if(!runners.length)return null;
 return {id:race.id,course:match.track,off:race.off,name:cleanStr(data.raceName||race.name),going:cleanStr(data.condition),distance:cleanStr(data.distance),status:data.abandoned?'Abandoned':'Card snapshot',raceClass:cleanStr(data.raceClass),runners};
}
export function normalizeMeetings(data,date){
 const out=[];for(const m of data?.meetings||[])for(const r of m.races||[]){
  const off=iso(r.startTime);if(!off||!m.slug||!m.country||!Number.isInteger(r.raceNumber))continue;
  // Only include races whose UK-calendar date is the selected date.
  if(londonDate(off)!==date)continue;
  out.push({id:'ff:'+date+':'+m.country+':'+m.slug+':'+r.raceNumber,name:cleanStr(m.track)+' R'+r.raceNumber,course:cleanStr(m.track),off,region:cleanStr(m.country,4),raceName:cleanStr(r.raceName),distance:cleanStr(r.distance),going:cleanStr(r.condition),raceClass:cleanStr(r.raceClass),abandoned:!!(m.abandoned||r.abandoned),runners:[],declared:nn(r.numberOfRunners)});
 }return out.sort((a,b)=>Date.parse(a.off)-Date.parse(b.off));
}
async function formRequest(token,path,params){
 const url=new URL('https://api.formfav.com'+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 const r=await fetch(url,{headers:{'X-API-Key':token,'Accept':'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('FormFav returned HTTP '+r.status+'.');
 const data=await r.json();return data;
}
async function formCache(db,uid,token,cacheKey,path,params,ttl){
 const now=Date.now(),today=nowDay();const old=await db.prepare('SELECT * FROM formfav_cache WHERE uid=? AND cache_key=?').bind(uid,cacheKey).first();
 if(old&&now-old.fetched_at<ttl)return {data:JSON.parse(old.payload),at:old.fetched_at};
 const claim=await db.prepare('UPDATE formfav_connection SET day=?,used=CASE WHEN day=? THEN used+1 ELSE 1 END,last_attempt=? WHERE uid=? AND (day<>? OR used<300) AND last_attempt<=? RETURNING used').bind(today,today,now,uid,today,now-1100).first();
 if(!claim){if(old)return {data:JSON.parse(old.payload),at:old.fetched_at};throw Error('Form refresh paused; try again shortly.')}
 const data=await formRequest(token,path,params);
 await db.prepare('INSERT INTO formfav_cache (uid,cache_key,fetched_at,payload) VALUES (?,?,?,?) ON CONFLICT(uid,cache_key) DO UPDATE SET fetched_at=excluded.fetched_at,payload=excluded.payload').bind(uid,cacheKey,Date.now(),JSON.stringify(data)).run();
 return {data,at:Date.now()};
}
async function formAPI(request,env,url,uid){
 const db=env.DB,route=url.pathname;
 if(route==='/api/form/status'&&request.method==='GET')return json({connected:!!(await formGet(db,uid))});
 if(route==='/api/form/connect'&&request.method==='POST'){
  let data;try{data=await request.json()}catch{return json({error:'Invalid input.'},400)}
  const token=typeof data.key==='string'?data.key.trim():'';if(!/^fk_[a-f0-9]{64}$/i.test(token))return json({error:'Enter the FormFav key (starts fk_).'},400);
  const date=londonDate(Date.now());let meetings;
  try{meetings=await formRequest(token,'/v1/form/meetings',{date,race_code:'gallops',timezone:'Europe/London'});if(!Array.isArray(meetings.meetings))throw Error('Unexpected FormFav response.')}catch(e){return json({error:e.message},502)}
  await db.prepare('DELETE FROM formfav_cache WHERE uid=?').bind(uid).run();
  await db.prepare('INSERT INTO formfav_connection (uid,api_key,day,used,last_attempt) VALUES (?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET api_key=excluded.api_key,day=excluded.day,used=CASE WHEN day=excluded.day THEN used+1 ELSE 1 END,last_attempt=excluded.last_attempt').bind(uid,await encrypt(env,uid,token),nowDay(),1,Date.now()).run();
  await db.prepare('INSERT INTO formfav_cache (uid,cache_key,fetched_at,payload) VALUES (?,?,?,?)').bind(uid,'meetings:'+date,Date.now(),JSON.stringify(meetings)).run();
  return json({connected:true});
 }
 if(route==='/api/form/disconnect'&&request.method==='POST'){await db.prepare('DELETE FROM formfav_cache WHERE uid=?').bind(uid).run();await db.prepare('DELETE FROM formfav_connection WHERE uid=?').bind(uid).run();return json({connected:false})}
 if(route==='/api/form/meetings'&&request.method==='GET'){
  const f=await formGet(db,uid);if(!f)return json({connected:false,meetings:[]});
  const date=cleanStr(url.searchParams.get('date'),10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Math.abs(Date.parse(date)-Date.now())>172800000)return json({error:'Choose today or tomorrow.'},400);
  try{const result=await formCache(db,uid,await decrypt(env,uid,f.api_key),'meetings:'+date,'/v1/form/meetings',{date,race_code:'gallops',timezone:'Europe/London'},900000);return json({connected:true,meetings:normalizeMeetings(result.data,date),at:result.at})}catch(e){return json({connected:true,meetings:[],message:e.message||'Meeting data unavailable.'})}
 }
 if(route==='/api/form/race'&&request.method==='GET'){
  const f=await formGet(db,uid);if(!f)return json({connected:false});
  const odds=await get(db,uid),id=cleanStr(url.searchParams.get('id')||'',120);let race=(odds?.odds_json?JSON.parse(odds.odds_json):[]).find(x=>x.id===id);
  const explicit=/^ff:(\d{4}-\d{2}-\d{2}):([a-z]{2}):([a-z0-9-]+):(\d{1,2})$/.exec(id);
  if(!race&&!explicit)return json({connected:true,card:null,message:'Race is no longer in the current odds feed.'});
  const date=race?londonDate(race.off):explicit[1];
  if(Math.abs(Date.parse(date)-Date.now())>172800000)return json({connected:true,card:null,message:'Selected race is outside today/tomorrow.'});
  try{const token=await decrypt(env,uid,f.api_key);
   const meetings=await formCache(db,uid,token,'meetings:'+date,'/v1/form/meetings',{date,race_code:'gallops',timezone:'Europe/London'},900000);
   if(!race)race=normalizeMeetings(meetings.data,date).find(r=>r.id===id);
   if(!race)return json({connected:true,card:null,message:'Race not present in current meeting data.'});
   const match=matchMeeting(race,meetings.data);if(!match)return json({connected:true,card:null,message:'No unique FormFav meeting match.'});
   if(Date.now()-meetings.at<1100)await new Promise(resolve=>setTimeout(resolve,1100));
   const result=await formCache(db,uid,token,'card:'+date+':'+match.country+':'+match.slug+':'+match.raceNumber,'/v1/form',{date,track:match.slug,race:match.raceNumber,country:match.country,race_code:'gallops',timezone:'Europe/London'},300000);
   const card=normalizeForm(result.data,race,match);
   return json({connected:true,card,at:result.at,message:card?'':'No unambiguous runner details returned.'})
  }catch(e){return json({connected:true,card:null,message:e.message||'Form unavailable.'})}
 }
 return json({error:'Unknown form route.'},404)
}
async function api(request,env,url){
 const uid=request.headers.get('oai-authenticated-user-id');if(!uid)return json({error:'Sign in to your private Paddock site.'},401);
 if(!env.DB)return json({error:'Storage unavailable.'},503);
 const db=env.DB, route=url.pathname;
 if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return json({error:'Open Paddock directly to continue.'},403);
 if(route.startsWith('/api/form/'))return formAPI(request,env,url,uid);
 if(route==='/api/status'&&request.method==='GET'){const row=await get(db,uid);return json({connected:!!row?.odds_key,...rowPayload(row)})}
 if(route==='/api/connect'&&request.method==='POST'){
  let data;try{data=await request.json()}catch{return json({error:'Invalid input.'},400)}
  if(data.provider==='odds'){
   const token=typeof data.key==='string'?data.key.trim():'';
   if(!token||token.length>300||/[\r\n]/.test(token))return json({error:'Enter the API key from PropLine.'},400);
   const old=await get(db,uid);if(old?.day===nowDay()&&(old.used>=950||Date.now()-old.last_attempt<10000))return json({error:'Wait at least ten seconds or until tomorrow before reconnecting.'},429);
   await db.prepare('INSERT INTO live_connection (uid,day,used,last_attempt) VALUES (?, ?, 1, ?) ON CONFLICT(uid) DO UPDATE SET used=CASE WHEN day=excluded.day THEN used+1 ELSE 1 END, day=excluded.day,last_attempt=excluded.last_attempt').bind(uid,nowDay(),Date.now()).run();
   const result=await propRequest(token).catch(()=>({error:'Could not reach PropLine.',status:503}));if(result.error)return json({error:result.error},Math.min(Math.max(result.status||502,400),599));
   await db.prepare('UPDATE live_connection SET odds_key=?,odds_json=?,fetched_at=?,remaining=? WHERE uid=?').bind(await encrypt(env,uid,token),JSON.stringify(result.races),Date.now(),result.remaining,uid).run();
   return json({connected:true,...rowPayload(await get(db,uid),'connected')})
  }
  return json({error:'Unknown provider.'},400)
 }
 if(route==='/api/disconnect'&&request.method==='POST'){await db.prepare('UPDATE live_connection SET odds_key=NULL,cards_key=NULL,odds_json=NULL,cards_json=NULL,fetched_at=0,cards_at=0 WHERE uid=?').bind(uid).run();return json({connected:false,races:[]})}
 if(route==='/api/live'&&request.method==='GET'){
  let row=await get(db,uid);if(!row?.odds_key)return json({state:'not-connected',races:[],message:'Connect the free odds feed first.'});
  const now=Date.now(),today=nowDay(),course=cleanStr(url.searchParams.get('course')||''),races=row.odds_json?JSON.parse(row.odds_json):[];
  const interval=course?requestDelay(races,course,now):30000;
  if(row.day===today&&(row.used>=950||(row.remaining!==null&&row.remaining<=25)))return json(rowPayload(row,'limit','Daily safety cap reached. Resets at midnight UTC.'));
  // Shared atomic reservation prevents duplicate calls across tabs; provider quota is also authoritative.
  const claimed=await db.prepare('UPDATE live_connection SET day=?,used=CASE WHEN day=? THEN used+1 ELSE 1 END,last_attempt=? WHERE uid=? AND (day<>? OR used<950) AND last_attempt<=? RETURNING used').bind(today,today,now,uid,today,now-interval).first();
  if(!claimed)return json(rowPayload(row,'cached','Shared snapshot; next refresh follows the adaptive interval.'));
  let result;try{result=await propRequest(await decrypt(env,uid,row.odds_key))}catch{result={error:'Unable to reach odds feed.',status:503}}
  if(result.error){if(result.remaining!==undefined&&result.remaining!==null)await db.prepare('UPDATE live_connection SET remaining=? WHERE uid=?').bind(result.remaining,uid).run();row=await get(db,uid);return json(rowPayload(row,result.status===429?'limit':'error',result.error))}
  await db.prepare('UPDATE live_connection SET odds_json=?,fetched_at=?,remaining=? WHERE uid=?').bind(JSON.stringify(result.races),Date.now(),result.remaining,uid).run();
  return json(rowPayload(await get(db,uid),'connected'));
 }
 return json({error:'Not found.'},404)
}
export default {async fetch(request,env){const url=new URL(request.url);if(url.pathname.startsWith('/api/')){try{return await api(request,env,url)}catch{return json({error:'Private feed service unavailable. Try again later.'},503)}}if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});const asset=ASSETS[url.pathname==='/'?'/index.html':url.pathname];if(!asset)return new Response('Not found',{status:404});return new Response(request.method==='HEAD'?null:bytes(asset[1]),{headers:{'Content-Type':asset[0],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})}}
