import assert from 'node:assert/strict';import '../web/horace.js';
const H=globalThis.HoraceMath;
assert.equal(H.oddsNumber('5/1'),6);assert.equal(H.oddsNumber('evens'),2);assert.equal(H.oddsNumber('6.5'),6.5);assert.equal(H.oddsNumber('1/0'),null);assert.equal(H.oddsNumber('1'),null);
const w=H.returns(6,10);assert.equal(w.total,10);assert.equal(w.winReturn,60);assert.equal(w.winProfit,50);assert.equal(w.loseProfit,-10);
const ew=H.returns(6,5,true,.2);assert.equal(ew.total,10);assert.equal(ew.winReturn,40);assert.equal(ew.winProfit,30);assert.equal(ew.placeReturn,10);assert.equal(ew.placeProfit,0);assert.equal(ew.loseProfit,-10);
const loss=H.returns(3,5,true,.2);assert.equal(loss.placeProfit,-3);assert.equal(H.returns(6,5,true,null),null);
assert.deepEqual(H.budget(100,20,1,true),{remaining:80,limit:1,percent:1});assert.deepEqual(H.budget(100,20,1,false),{remaining:80,limit:0,percent:0});assert.equal(H.budget(100,99.5,1,true).limit,.5);assert.equal(H.budget(100,110,1,true).remaining,0);assert.equal(H.budget(100,0,6,true),null);
console.log('Win and each-way returns, losses, place-only outcomes, budget and data-gated limits passed');
