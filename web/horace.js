(function(root){
 const el=id=>document.getElementById(id),finite=n=>typeof n==='number'&&Number.isFinite(n),pence=n=>Math.round(n*100),cash=n=>Number.isFinite(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n):'—';
 function oddsNumber(value){const s=String(value??'').trim();if(/^evens?$/i.test(s))return 2;const m=/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(s);if(m&&+m[2]>0&&+m[1]>0){const n=1+(+m[1])/(+m[2]);return finite(n)&&n<=10001?n:null}if(!/^\d+(?:\.\d+)?$/.test(s))return null;const n=Number(s);return finite(n)&&n>1&&n<=10001?n:null}
 function returns(odds,amount,eachWay=false,fraction=null){if(!finite(odds)||odds<=1||!finite(amount)||amount<0||amount>1000000)return null;const unit=pence(amount);if(eachWay&&(!finite(fraction)||fraction<=0||fraction>=1))return null;const total=unit*(eachWay?2:1),win=pence(unit/100*odds),place=eachWay?pence(unit/100*(1+(odds-1)*fraction)):0;return {total:total/100,winReturn:(win+place)/100,winProfit:(win+place-total)/100,placeReturn:place/100,placeProfit:(place-total)/100,loseProfit:-total/100,placeOdds:eachWay?1+(odds-1)*fraction:null}}
 function budget(pot,spent,percent,ready){if(!finite(pot)||pot<0||!finite(spent)||spent<0||!finite(percent)||percent<0||percent>100)return null;const remaining=Math.max(0,pence(pot)-pence(spent))/100;const limit=Math.min(remaining,Math.floor(pence(pot)*percent/100)/100);return {remaining,limit,percent:pot>0?limit/pot*100:0,ready:!!ready}}
 function underdog(rows,fieldCoverage,scheduled){if(!scheduled||!finite(fieldCoverage)||fieldCoverage<.6)return null;const eligible=(rows||[]).filter(h=>!h.withdrawn&&finite(h.index)&&h.coverage>=70).sort((a,b)=>b.index-a.index);return eligible.slice(0,Math.max(2,Math.ceil(eligible.length/3))).filter(h=>h.fresh&&finite(h.price)&&h.price>=7&&h.index>=65).sort((a,b)=>b.index-a.index||a.price-b.price)[0]||null}
function racePick(rows,fieldCoverage,scheduled){
  if(!scheduled||!finite(fieldCoverage)||fieldCoverage<.6)return null;
  const eligible=(rows||[]).filter(h=>!h.withdrawn&&finite(h.index)&&h.coverage>=70).sort((a,b)=>b.index-a.index);
  const top=eligible[0];
  if(top?.fresh&&top.coverage>=90&&fieldCoverage>=.8&&top.index>=80&&finite(top.price)&&top.price>=2.8&&top.price<=7)
    return {...top,flag:'Big bet',tier:'big',reason:'Leading historical form, high evidence coverage and a moderate exchange price'};
  const contender=eligible.slice(0,Math.max(2,Math.ceil(eligible.length/3))).find(h=>h.fresh&&h.index>=65&&finite(h.price)&&h.price>=2.8&&h.price<=20);
  return contender?{...contender,flag:'Small bet',tier:'small',reason:contender.price>=7?'Strong historical form at long exchange odds; higher uncertainty':'Strong historical form, but not enough evidence for the higher tier'}:null;
 }
 function stakeAdvice(pick,pot,b){
  if(!pick||!b||!finite(pot)||pot<=0)return 0;
  const ceiling=Math.min(pence(b.limit),Math.floor(pence(pot)*.02));
  return Math.max(0,Math.floor(ceiling*(pick.tier==='big'?1:.5)))/100;
 }
 root.HoraceMath={oddsNumber,returns,budget,underdog,racePick,stakeAdvice};
 let context=null,activeKey='',priceMode='auto',potDate='',stored={};const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const numeric=id=>{const v=el(id).value.trim();return v===''?null:Number(v)};
 function loadBudget(){potDate=day();try{stored=JSON.parse(localStorage.getItem('paddock-race-day-budget')||'{}')||{}}catch{stored={}}const saved=stored[potDate]||{};el('horace-pot').value=saved.pot??'';el('horace-spent').value=saved.spent??'0';el('horace-percent').value=saved.percent??'1'}
 function saveBudget(){if(potDate!==day())potDate=day();stored[potDate]={pot:el('horace-pot').value,spent:el('horace-spent').value,percent:el('horace-percent').value};stored=Object.fromEntries(Object.entries(stored).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,7));try{localStorage.setItem('paddock-race-day-budget',JSON.stringify(stored))}catch{}}
 function setContext(c){context=c;const key=c?.horse?c.id+'|'+c.horse:'';if(key!==activeKey){activeKey=key;priceMode='auto';el('horace-odds').value=c?.fresh&&c.price?String(c.price):'';}
 else if(priceMode==='auto')el('horace-odds').value=c?.fresh&&c.price?String(c.price):'';
 el('horace-quote').textContent=c?.horse?(c.fresh&&c.price?'Selected '+c.horse+' · exchange '+c.price.toFixed(2)+' (pre-race)':c.horse+' · no fresh exchange quote'):'Enter odds manually or select a runner on Race day.';
 render()}
 function render(){
  if(potDate!==day())loadBudget();
  const pot=numeric('horace-pot'),spent=numeric('horace-spent')??0,percent=numeric('horace-percent'),stake=numeric('horace-stake'),odds=oddsNumber(el('horace-odds').value),ew=el('horace-bet-type').value==='ew',fractionText=el('horace-fraction').value,places=numeric('horace-places'),fraction=fractionText?Number(fractionText):null;
  const enough=!!(context?.fresh&&context?.coverage>=70&&context?.fieldCoverage>=.6&&context?.scheduled&&!context?.withdrawn),b=budget(pot,spent,percent,enough);
  el('horace-remaining').textContent=b?cash(b.remaining):'—';el('horace-limit').textContent=b?cash(b.limit):'—';el('horace-limit-percent').textContent=b?b.percent.toFixed(2)+'% of day pot':'Set your pot and limit';el('horace-budget-feedback').textContent=pot===null?'Enter your day pot to calculate your allowance.':!b?'Enter non-negative amounts and a ceiling from 0% to 100%.':b.remaining===0?'Your remaining allowance is £0.00.':!enough?'Allowance calculated. Race evidence is separate; a ceiling is not a suggested stake.':'Allowance calculated. Your ceiling is not a suggested stake.';
  const capCalc=b&&b.limit>0&&odds?returns(odds,Math.floor(b.limit*100/(ew?2:1))/100,ew,fraction):null;el('horace-limit-example').textContent=capCalc?'Illustration at your chosen ceiling: if the horse wins, '+cash(capCalc.winReturn)+' return ('+cash(capCalc.winProfit)+' net). '+(ew?'If it qualifies for place only: '+cash(capCalc.placeReturn)+' return.':''):'';el('horace-limit-use').disabled=!(b&&b.limit>0);
  const pick=context?.underdog,recommendation=context?.recommendation,amount=stakeAdvice(recommendation,pot,b);
  const adviceEl=el('horace-advice'),flagEl=el('horace-advice-flag');
  flagEl.textContent=recommendation?(b&&amount<=0?'No bet':recommendation.flag):'No bet';
  flagEl.className='advice-flag '+(recommendation&&(!b||amount>0)?recommendation.tier:'skip');
  el('horace-advice-runner').textContent=recommendation?recommendation.name+' · '+recommendation.index+'/100 · '+recommendation.price.toFixed(2)+' decimal':'No qualifying runner';
  el('horace-advice-stake').textContent=recommendation&&(!b||amount>0)?(b?cash(amount):'Set day pot'):'£0.00';
  el('horace-advice-detail').textContent=recommendation?(b&&amount<=0?'Your allowance or ceiling does not leave room for a stake.':recommendation.reason+'. '+(b?'Illustrative total stake: '+(pot?100*amount/pot:0).toFixed(2)+'% of day pot.':'Set your day pot and personal ceiling to see an amount.')):'No fresh qualifying price and sufficiently strong form in the available field. Skipping is fine.';
  el('horace-advice-method').textContent='Heuristic only: Big bet is capped at the lower of your personal ceiling and 2% of your starting day pot; Small bet is half that. A form index is not a win probability, and the market price is not proof of value. Check actual bookmaker terms; no wager is placed.';
  const greeting="I think you should buy a bottle of bubbly for the stakeholders. 🥂";
  const caution=" Long odds still mean a low market-implied chance; the form index isn't a probability or proof of value.";
  let message=greeting;
  if(b&&b.remaining<=0)message="Your day allowance is used up. Time for a break.";
  else if(recommendation){message=(recommendation.tier==='big'?'Form star watch! ':'Contender watch! ')+recommendation.name+' scores '+recommendation.index+'/100 with '+recommendation.coverage+'% evidence at '+recommendation.price.toFixed(2)+' decimal. '+(recommendation.tier==='big'?'Higher tier within your limit.':'Keep any stake modest.')+' '+(recommendation.price>=7?caution:'The historical index is not a win probability or a value estimate.');}
  else if(pick)message="Underdog watch! "+pick.name+" has a strong historical form index ("+pick.index+"/100, "+pick.coverage+"% evidence) at "+pick.price.toFixed(2)+" decimal exchange odds. Worth a closer look."+caution;
  else if(context?.horse){
   if(!context.scheduled)message="The scheduled off time has passed or the race is unavailable. "+greeting;
   else if(!context.fresh)message="The odds are missing or stale. I’d wait for a current quote. "+greeting;
   else if(!enough)message="The evidence is incomplete for this field. "+greeting;
   else message="The field has enough historical evidence to compare, but that doesn't establish a betting edge. "+greeting;
  }
  el('horace-bubble').textContent=message;
  el('horace-bubble').classList.toggle('horace-highlight',!!pick&&!(b&&b.remaining<=0));
  el('horace-ew-fields').hidden=!ew;
  const total=stake===null?null:stake*(ew?2:1),result=odds&&stake!==null&&(!ew||(fraction&&places&&Number.isInteger(places)&&places>=2&&places<=30))?returns(odds,stake,ew,fraction):null;
  el('horace-total').textContent=total===null||!finite(total)||total<0?'—':cash(total);
  const messages=[];if(pot!==null&&!b)messages.push('Enter a non-negative allowance/spend and a ceiling from 0% to 100%.');if(total!==null&&finite(total)&&total>=0&&b){if(total>b.remaining)messages.push('This exceeds your remaining daily budget.');if(total>b.limit)messages.push('This exceeds your chosen per-race ceiling.');}
  if(total!==null&&finite(total)&&total<0)messages.push('Stake must be non-negative.');
  if(ew&&!fraction)messages.push('Enter the actual bookmaker place fraction and number of places.');
  if(ew&&priceMode==='auto'&&context?.price)messages.push('Exchange win odds are only an illustration for each-way; enter your actual each-way bookmaker quote.');
  if(el('horace-odds').value&&!odds)messages.push('Enter decimal odds greater than 1 or fractional odds such as 5/1.');
  el('horace-warning').textContent=messages.join(' ');
  for(const [id,key] of [['horace-win','winReturn'],['horace-win-profit','winProfit'],['horace-place','placeReturn'],['horace-place-profit','placeProfit'],['horace-loss','loseProfit']])el(id).textContent=result?cash(result[key]):'—';
  el('horace-place-card').hidden=!ew;el('horace-stake-label').textContent=ew?'Stake per leg (£)':'Stake (£)';
  el('horace-compare').textContent=result?(ew?(result.placeProfit<0?'A place without a win still loses '+cash(-result.placeProfit)+' of the combined stake.':result.placeProfit===0?'A qualifying place without a win breaks even on the combined stake.':'A qualifying place without a win returns '+cash(result.placeProfit)+' above the combined stake.'):'Win-only pays only if your selection finishes first. Each-way splits the stake into two parts; use your bookmaker’s actual terms to compare.'): 'Returns are conditional on the actual result, not an estimate of what you will win.';
 }
 function init(){loadBudget();for(const id of ['horace-pot','horace-spent','horace-percent'])el(id).oninput=()=>{saveBudget();render()};for(const id of ['horace-stake','horace-bet-type','horace-fraction','horace-places'])el(id).oninput=render;el('horace-odds').oninput=()=>{priceMode='manual';render()};el('horace-use-quote').onclick=()=>{priceMode='auto';el('horace-odds').value=context?.fresh&&context.price?String(context.price):'';render()};el('horace-limit-use').onclick=()=>{const b=budget(numeric('horace-pot'),numeric('horace-spent')??0,numeric('horace-percent'),!!(context?.fresh&&context?.coverage>=70&&context?.fieldCoverage>=.6&&context?.scheduled&&!context?.withdrawn));if(b){el('horace-stake').value=(Math.floor(b.limit*100/(el('horace-bet-type').value==='ew'?2:1))/100).toFixed(2);render()}};render()}
 root.Horace={init,setContext};
})(globalThis);
