import {replayCore as core,resultKey,type Outcome} from "./replay";
import {getRedis} from "./kv";
import {prefix} from "./replayData";
import {arm,formation,id,leaders,min,refine,rnd,schedule,singles,total,wcSafe,xp} from "./strategy26";
import {computeDynamicTeamFactors} from "./teamrating";
import {buildFixtureExpectations} from "./matchmodel";
import {projectChipsByEvent} from "./chipschedule";
import {simulateLineup} from "./lineupsettlement";
import type {ScoredPlayer as P} from "./recommend";
type C=Awaited<ReturnType<typeof core.context>>;
type S=typeof core.initial;
type O=ReturnType<typeof core.option>;
const tag=prefix+"strategy2:";
export const studyKey=(g:number)=>tag+g;
type Sum={n:number;expected:number;points:number};
export type Row={g:number;real:number;managed:ReturnType<typeof core.score>;model:ReturnType<typeof core.score>;fixed:ReturnType<typeof core.score>;ai:ReturnType<typeof core.score>;next:S;s:S;stats:Sum[];plans:number;slot:ReturnType<typeof schedule>;control:number;matches:number;changes:number[]};
function line(a:P[],style=0,force=0){
 const {xi,bench}=formation(a,style,force);
 const pair=leaders(xi,style===2?1:0)[0];
 if(!pair)throw Error("captain");
 return {xi:xi.map(id),bench:bench.map(id),captain:id(pair.captain),vice:id(pair.vice)};
}
function squad(c:C,o:O){return [...o.line.xi,...o.line.bench].map(k=>c.by.get(k)!)}
function choose(c:C,s:S,g:number){
 const pool=c.pool;
 const options=core.menu(c,s,g);
 const owned=Object.keys(s.paid).map(k=>c.by.get(+k)!);
 const hold=g===1?options[0]:core.option(c,s,g,owned);
 const candidates=[hold,...options];
 if(g>1&&s.free)for(const x of singles(pool,owned,s.bank/10,p=>core.sale(s,p)/10)){
  if(x.incoming.expectedPoints-x.out.expectedPoints>1||x.gain>1.3)candidates.push(core.option(c,s,g,x.a));
 }
 const proj=buildFixtureExpectations(c.boot.teams,c.fx,null,computeDynamicTeamFactors(c.boot.teams,c.fx));
 const ref=formation(squad(c,hold));
 const projections=projectChipsByEvent(ref.xi,ref.bench,proj,g,20-g,leaders(ref.xi)[0].captain);
 const remaining=["wildcard","freehit","bboost","3xc"].filter(x=>!s.used.includes(x));
 const slot=schedule(g,remaining,projections);
 const seen=new Set<string>();
 const value=(o:O)=>total(o.line.xi.map(k=>c.by.get(k)!),p=>p.expectedPoints);
 const now=(o:O)=>total(o.line.xi.map(k=>c.by.get(k)!),xp);
 const choices:O[]=[];
 const regular=candidates.filter(x=>!x.chip&&x.hit===0);
 const base=Math.max(...regular.map(value));
 const short=Math.max(...regular.map(now));
 const missing=owned.filter(p=>min(p)<35).length;
 for(const o of candidates){
  const a=squad(c,o),key=a.map(id).sort((a,b)=>a-b).join(",")+o.chip;
  if(seen.has(key)||o.state.bank<0||o.hit>4||o.chip&&s.used.includes(o.chip))continue;
  const gain=value(o)-base;
  if(o.chip==="wildcard"&&!wcSafe(g,o.state.bank/10,gain,o.buy.length,missing))continue;
  if(o.chip==="freehit"&&(g<5&&missing<4||now(o)-short<(g<14?11:g<17?7:4)&&missing<3))continue;
  if(o.chip==="3xc"||o.chip==="bboost"){
   const bb=o.chip==="bboost";
   const benefit=bb?total(o.line.bench.map(k=>c.by.get(k)!),xp):xp(leaders(formation(a).xi)[0].captain);
   const future=Math.max(0,...projections.slice(1).map(x=>bb?x.benchBoost:x.tripleCaptain));
   if(g<=3||benefit<(bb?10:6)&&g<16||benefit<future*.93&&g<17||bb&&a.filter(x=>min(x)<45).length>1)continue;
  }
  if(g>1&&!o.chip&&o.buy.length&&(o.hit||g<=4)&&value(o)-value(hold)<o.hit+o.buy.length*(g<=4?5:3))continue;
  seen.add(key);choices.push({...o,line:line(a)});
 }
 const rank=(o:O)=>{
  const a=squad(c,o),cap=c.by.get(o.line.captain)!;
  const cost=g===1?0:o.hit+(!o.chip?o.buy.length*(s.free>=4?.25:1.55):0);
  const utility=.28*value(o)+.65*now(o)+arm(cap).value+.08*total(a,p=>p.expectedPoints);
  if(o.chip==="freehit")return .28*value(hold)+.65*now(o)+arm(cap).value+.08*total(squad(c,hold),p=>p.expectedPoints)-(g<15?6:2);
  if(o.chip==="wildcard")return utility-4;
  if(o.chip)return utility+(slot.some(x=>x.chip===o.chip&&x.event===g)?3:-1)-cost;
  return utility-cost;
 };
 choices.sort((a,b)=>rank(b)-rank(a));
 return {choices,slot,hold};
}
function describe(c:C,options:O[]){
 const players=new Map<number,P>();
 const plans=options.map((o,i)=>{
 const a=squad(c,o);for(const p of a)players.set(id(p),p);
 const xi=o.line.xi.map(k=>c.by.get(k)!);
 return [i,o.chip||"-",o.hit,o.state.free,o.state.bank,o.line.xi,o.line.bench,o.line.captain,o.line.vice,rnd(total(xi,xp)-o.hit),rnd(total(xi,p=>p.expectedPoints)-o.hit)];
 });
 return {plans,players:Array.from(players.values(),p=>[id(p),p.element.element_type,xp(p),p.expectedPoints,Math.round(min(p)),p.formNum,p.priceM,arm(p).value,arm(p).multi,arm(p).haul,p.nextOpponents])};
}
type Decision={plan:number;style:number;captain:number;start:number;first:number};
function apply(c:C,opts:O[],d:Decision){
 const o=opts[d.plan];if(!o)throw Error("plan");
 const a=squad(c,o),b=line(a,d.style,d.start);
 const eligible=leaders(b.xi.map(k=>c.by.get(k)!));
 const pair=eligible.find(x=>id(x.captain)===d.captain)??eligible[0];
 const chosen=b.bench.find(k=>k===d.first&&c.by.get(k)!.element.element_type!==1);
 if(chosen)b.bench=[b.bench[0],chosen,...b.bench.slice(1).filter(k=>k!==chosen)];
 return {...o,line:{...b,captain:id(pair.captain),vice:id(pair.vice)}};
}
export async function playStudy(g:number){
 const db=getRedis()!;
 if(!Number.isInteger(g)||g<1||g>18||!process.env.OPENAI_API_KEY||process.env.VERCEL_ENV!=="production")throw Error("configuration");
 const saved=await db.get<Row>(studyKey(g));if(saved)return saved;
 const before=g>1?await db.get<Row>(studyKey(g-1)):null;
 if(g>1&&!before)throw Error("previous");
 const old=await db.get<Outcome>(resultKey(g));
 if(!old)throw Error("original absent");
 const s=before?.next??core.initial,ms=before?.s??core.initial;
 const c=await core.context(g);
 if(c.check!==old.real||c.arch!==old.arch||c.prior!==old.prior)throw Error("different source "+g+" "+c.check+" "+c.arch+" "+c.prior);
 const stats=before?.stats??Array.from({length:5},()=>({n:0,expected:0,points:0}));
 c.pool=c.pool.map(p=>{
 const e=stats[p.element.element_type],ratio=e.n<300?1:Math.max(.9,Math.min(1.1,(e.points+1800)/(e.expected+1800)));
 return refine(p,g,(c.hist.get(id(p))??[]).map(r=>r.minutes??0),c.table,c.fx,ratio);
 });
 c.by=new Map(c.pool.map(p=>[id(p),p]));
 const real=c.real.map(p=>c.by.get(id(p))!);
 const a={...core.option(c,core.initial,1,real,c.chip,0,true),line:line(real)};
 const b=choose(c,s,g),math=choose(c,ms,g);
 const A=describe(c,[a]),B=describe(c,b.choices);
 const prompt="Decide independently as an FPL manager before this deadline. A uses the real squad and chip, ignore cash. B is a separate rolling season with your own transfers and chips (one set expires J19). Choose a plan by index. For each, construct your XI by style 0 projection, 1 secure minutes, 2 upside. start can force one player ID into XI. first can promote one reserve. captain chooses an ID in your XI, with reliable minutes. 0 means trust optimiser. No external results. Players: ID, position 1 GK to 4 FWD, xP, xP5, minutes, form, price, armband score, estimated 2+ goals probability, approximate 10+ probability, fixtures. Plans: index, chip, hit, free next, bank tenths, XI, bench, C, V, xP and xP5 excluding captain and chip, net of hit. Use upside, role, price prior, long-term reliability and opponent. Avoid chasing one high return or unnecessary hits. Compare full XI against hold. Protect flexible moves and future chip opportunities. Calendar is tentative. Use independent reasoning for both.";
 const payload={week:g,free:s.free,priorSquad:Object.keys(s.paid),used:s.used,calendar:b.slot,A,B};
 const field=(n:number)=>({type:"object",additionalProperties:false,required:["plan","captain","style","start","first"],properties:{plan:{type:"integer",enum:Array.from({length:n},(_,i)=>i)},style:{type:"integer",enum:[0,1,2]},captain:{type:"integer"},start:{type:"integer"},first:{type:"integer"}}});
 if(!await db.set(tag+"lock"+g,1,{nx:true,ex:120}))throw Error("busy");
 if(!await db.eval("local n=tonumber(redis.call('GET',KEYS[1]) or 0); if n>=18 then return 0 end; redis.call('INCR',KEYS[1]);return 1",[tag+"count"],[]))throw Error("limit");
 const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(60000),
 headers:{Authorization:"Bearer "+process.env.OPENAI_API_KEY,"Content-Type":"application/json"},
 body:JSON.stringify({model:"gpt-6-luna",store:false,reasoning_effort:"low",max_completion_tokens:2400,messages:[{role:"system",content:prompt},{role:"user",content:JSON.stringify(payload)}],response_format:{type:"json_schema",json_schema:{name:"study",strict:true,schema:{type:"object",additionalProperties:false,required:["A","B"],properties:{A:field(1),B:field(b.choices.length)}}}}})});
 if(!response.ok)throw Error("API "+response.status);
 const answer=JSON.parse((await response.json()).choices[0].message.content);
 const selected=apply(c,b.choices,answer.B),fixed=apply(c,[a],answer.A);
 const model=math.choices[0];
 const scoring=(o:O)=>core.score(c,o);
 const noCap=(o:O)=>simulateLineup({...o.line,captain:null,vice:null,players:c.players,hitCost:o.hit}).points;
 for(const p of c.pool){
 const actual=c.players.get(id(p));if(!actual||min(p)<45)continue;
 const e=stats[p.element.element_type];e.n++;e.expected+=xp(p);e.points+=actual.points;
 }
 const result:Row={g,real:c.check,managed:scoring(selected),model:scoring(model),fixed:scoring(a),ai:scoring(fixed),next:selected.state,s:model.state,stats,plans:B.plans.length,slot:b.slot,control:noCap(b.hold),matches:noCap(selected),changes:[]};
 await db.set(studyKey(g),result,{nx:true,ex:31536000});
 return result;
}
