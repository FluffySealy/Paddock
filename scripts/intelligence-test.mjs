import assert from 'node:assert/strict';
import '../web/intelligence.js';
const I=globalThis.PaddockIntel;
const c={form:'11231',overall:{starts:8,wins:2,places:5},track:{starts:4,wins:2,places:3},distance:{starts:4,wins:2,places:3},conditions:{good:{starts:4,wins:2,places:3}}};
const full=I.score(c,'Good 4');assert.equal(full.coverage,100);assert.equal(full.available,5);assert.ok(full.overall>60&&full.overall<=100);assert.equal(I.score({form:'11111'},'Good').overall,null);assert.equal(I.score({...c,track:{starts:1,wins:1,places:1}},'Good to Soft').coverage,70);assert.equal(I.score(null,'Good').overall,null);assert.ok(I.signposts(c,'Good 4').some(x=>x.label==='Course specialist'));assert.ok(!I.signposts({...c,track:{starts:1,wins:1,places:1}},'Good').some(x=>x.label==='Course specialist'));assert.equal(I.conditionKey('Good to Soft'),null);assert.equal(I.record({starts:3,wins:2,places:1}),null);
const now=Date.now(),r={id:'r',off:new Date(now+3600000).toISOString(),runners:[{id:'a',name:'A',price:5,seen:new Date(now-1000).toISOString()}]};let h=I.updateHistory({},[r],now);assert.equal(I.movement(h,r,r.runners[0],now),null);
h=I.updateHistory(h,[r],now);assert.equal(I.movement(h,r,r.runners[0],now),null);
const r2={...r,runners:[{...r.runners[0],price:4,seen:new Date(now).toISOString()}]};h=I.updateHistory(h,[r2],now);const m=I.movement(h,r2,r2.runners[0],now);assert.equal(m.pct,-20);assert.equal(m.kind,'Shortening');assert.equal(m.probDelta,5);assert.equal(I.movement(h,r2,r2.runners[0],now+180000).stale,true);
console.log('Index coverage, small sample shrinkage, signposts, observed quote history and stale movement tested');
