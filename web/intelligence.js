/* Transparent historical-form index. No forecast or implied win probability. */
(function(root){
 const finite=x=>typeof x==='number'&&Number.isFinite(x),clamp=x=>Math.max(0,Math.min(100,x));
 const formPositions=s=>[...String(s||'')].filter(c=>/[0-9]/.test(c)).map(Number);
 const formScore=s=>{const f=formPositions(s).slice(-5).reverse();if(f.length<3)return null;const w=[5,4,3,2,1],v=[0,10,8,6,4,3,2,0,0,0];return Math.round(f.reduce((a,c,i)=>a+v[c]*w[i],0)/(f.reduce((a,c,i)=>a+w[i],0)*10)*100)};
 function record(s,min=3){if(!s||!finite(s.starts)||s.starts<min||!finite(s.wins)||!finite(s.places)||s.wins<0||s.places<s.wins||s.places>s.starts)return null;const raw=clamp(100*(.6*(s.wins/s.starts)/.30+.4*(s.places/s.starts)/.65));return Math.round((raw*s.starts+40*4)/(s.starts+4))}
 function conditionKey(s){const m=/^(good|soft|heavy|firm|synthetic)(?:\s+[0-9]+)?$/i.exec(String(s||'').trim());return m?m[1].toLowerCase():null}
 function score(c,going){
  const key=conditionKey(going),condition=key?c?.conditions?.[key]:null,f=formPositions(c?.form).slice(-5);
  const attributes=[
   {name:'Recent form',weight:35,value:formScore(c?.form),detail:f.length?f.length+' recorded finishes':'No finish history'},
   {name:'Career',weight:20,value:record(c?.overall,4),detail:desc(c?.overall)},
   {name:'Course',weight:15,value:record(c?.track),detail:desc(c?.track)},
   {name:'Distance',weight:15,value:record(c?.distance),detail:desc(c?.distance)},
   {name:'Going',weight:15,value:record(condition),detail:key?desc(condition)+' · '+key:'No exact going match'}
  ];
  const coverage=attributes.filter(a=>a.value!==null).reduce((a,b)=>a+b.weight,0),overall=coverage>=55?Math.round(attributes.reduce((s,a)=>s+(a.value===null?0:a.value*a.weight),0)/coverage):null;
  return {overall,coverage,attributes,available:attributes.filter(a=>a.value!==null).length};
 }
 function desc(s){return s&&finite(s.starts)&&finite(s.wins)?s.wins+' wins / '+s.starts+' starts':'Not supplied'}
 function signposts(c,going){
  if(!c||c.number==='NR')return [];const p=[],f=formPositions(c.form).slice(-5),w=f.filter(n=>n===1).length,pl=f.filter(n=>n>=1&&n<=3).length;
  if(f.length>=4&&pl>=3)p.push({label:'In-form runner',why:pl+' top-three finishes in '+f.length+' recent starts',tone:'positive'});
  if(w>=2)p.push({label:'Recent winner',why:w+' wins in '+f.length+' recent starts',tone:'positive'});
  for(const [label,s] of [['Course specialist',c.track],['Distance specialist',c.distance],['Proven C&D',c.trackDistance],['Going specialist',c.conditions?.[conditionKey(going)]]]){
    if(s&&finite(s.starts)&&finite(s.wins)&&s.starts>=4&&s.wins>=2&&s.wins/s.starts>=.25)p.push({label,why:desc(s),tone:'positive'});
  }
  if(c.overall&&finite(c.overall.starts)&&c.overall.starts<4)p.push({label:'Limited experience',why:c.overall.starts+' recorded career starts',tone:'caution'});
  if(f.length>=4&&pl===0)p.push({label:'Recent form caution',why:'No top-three finish in '+f.length+' recorded recent starts',tone:'caution'});
  return p;
 }
 function updateHistory(history,races,now=Date.now()){
  for(const r of races){if(!r.id||Date.parse(r.off)<=now)continue;const by=history[r.id]||{off:r.off,runners:{}};by.off=r.off;
   for(const h of r.runners||[]){const t=Date.parse(h.seen),p=h.price;if(!finite(p)||p<=1||!Number.isFinite(t)||t>now+60000||h.unavailable||now-t>900000)continue;const k='horse:'+String(h.id||h.name),arr=by.runners[k]||[];
    const last=arr[arr.length-1];if(last&&t<=last.t)continue;arr.push({t,p});by.runners[k]=arr.length>25?[arr[0],...arr.slice(-24)]:arr;
   }
   if(Object.keys(by.runners).length)history[r.id]=by;
  }
  return Object.fromEntries(Object.entries(history).filter(([,v])=>Date.parse(v.off)>now-86400000).sort((a,b)=>Date.parse(a[1].off)-Date.parse(b[1].off)).slice(0,100));
 }
 function movement(history,race,horse,now=Date.now()){
  const pts=history[race.id]?.runners?.['horse:'+String(horse.id||horse.name)]||[];
  if(pts.length<2)return null;const first=pts[0],last=pts[pts.length-1];
  if(!finite(first.p)||!finite(last.p)||first.p<=1||last.p<=1)return null;
  const pct=100*(last.p-first.p)/first.p,probDelta=100/last.p-100/first.p;
  return {first,last,pts,pct,probDelta,kind:pct<=-8?'Shortening':pct>=8?'Drifting':'Little change',stale:now-last.t>120000};
 }
 root.PaddockIntel={formPositions,score,signposts,updateHistory,movement,record,conditionKey};
})(globalThis);
