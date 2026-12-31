import {source,chunk,memo,prefix,type H} from "./replayData";
import {getRedis} from "./kv";
import {reconstructBootstrapAsOf,reconstructFixturesAsOf} from "./backtest";
import {buildScoredPlayers,isValidSquad,orderBench,pickBestXI,pickCaptain,type ScoredPlayer as P} from "./recommend";
import {planTransfers,solveSquad} from "./transferplan";
import {EMPTY_SQUAD_STATE} from "./squadstate";
import {loadLastSeasonTable} from "./jobs";
import {simulateLineup,type SimulatedPlayer} from "./lineupsettlement";
import type {ForwardSnapshot} from "./forwardbenchmark";
const chips=["wildcard","freehit","3xc","bboost"];
type State={paid:Record<number,number>;bank:number;free:number;used:string[]};
const initial:State={paid:{},bank:1000,free:1,used:[]};
const id=(p:P)=>p.element.id;
const sum=(a:number[])=>a.reduce((s,n)=>s+n,0);
const round=(n:number)=>Math.round(n*10)/10;
const xp=(p:P)=>p.expectedPointsNext;
const price=(p:P)=>p.element.now_cost;
function sale(s:State,p:P){const v=price(p);return v-Math.ceil(Math.max(0,v-(s.paid[id(p)]??v))/2)}
async function context(g:number){
 const {b,f,weeks,h}=await source(),{p,live}=weeks[g-1];
 const table=await loadLastSeasonTable();
 const data=new Map((await Promise.all(Array.from({length:Math.ceil(b.elements.length/60)},(_,i)=>chunk(i)))).flat());
 const archive=await getRedis()!.get<ForwardSnapshot>("fpl:forward:snapshot:"+g);
 const frozen=new Map(archive&&Date.parse(archive.capturedAt)<Date.parse(b.events[g-1].deadline_time)?archive.players.map(x=>[x.id,x]):[]);
 const fx=reconstructFixturesAsOf(f.filter(x=>x.event!==null),g);
 const hist=new Map<number,H[]>(),values=new Map<number,H>();
 for(const [k,a] of data){
  const r=a.find(x=>x.round===g);
  if(!r?.value)continue;
  values.set(k,r);
  hist.set(k,a.filter(x=>Number(x.round)<g&&Date.parse(f.find(z=>z.id===x.fixture)?.kickoff_time??"")+7200000<Date.parse(b.events[g-1].deadline_time)));
 }
 const boot=reconstructBootstrapAsOf(b,hist,g,[...values.keys()]);
 for(const e of boot.elements){
  const r=values.get(e.id)!,match=fx.find(x=>x.id===r.fixture);
  if(match)e.team=r.was_home?match.team_h:match.team_a;
  e.now_cost=r.value!;
  const prev=hist.get(e.id)!;
  const prior=table.get(e.id);
  const opening=Math.max(0.5,(e.now_cost/10-[0,4,4,4.5,4.5][e.element_type])*0.53+1.6+(prior?Math.min(1.7,prior.minutes/1800):0));
  const baseline=g===1?opening:Number(e.points_per_game);
  Object.assign(e,{penalties_order:null,corners_and_indirect_freekicks_order:null,direct_freekicks_order:null,
   expected_goals:String(sum(prev.map(x=>Number(x.expected_goals??0)))),expected_assists:String(sum(prev.map(x=>Number(x.expected_assists??0)))),
   influence:"0",creativity:"0",threat:"0",ict_index:"0",expected_goal_involvements:undefined,expected_goal_involvements_per_90:undefined,
   transfers_in_event:0,transfers_out_event:0,cost_change_event:0,cost_change_start:0,ep_next:String(frozen.get(e.id)?.fpl??baseline)});
 }
 const pool=buildScoredPlayers(boot,fx,g,5,null,[],undefined,table);
 const by=new Map(pool.map(x=>[id(x),x]));
 const real=p.picks.map(x=>by.get(x.element)!).sort((a,b)=>id(a)-id(b));
 const players=new Map<number,SimulatedPlayer>();
 for(const [k,m,pts] of live)if(by.has(k))players.set(k,{id:k,minutes:m,points:pts,position:by.get(k)!.element.element_type as SimulatedPlayer["position"]});
 const actual=h.current.find(x=>x.event===g)!;
 const cost=actual.event_transfers_cost;
 const check=sum(p.picks.map(x=>x.multiplier*players.get(x.element)!.points))-cost;
 const official=actual.points-cost;
 if(b.events[g-1].finished&&check!==official)throw Error("reconcile J"+g);
 return {pool,by,real,players,official,check,cost,chip:p.active_chip??"",prior:table.size,arch:frozen.size};
}
type C=Awaited<ReturnType<typeof context>>;
function lineup(a:P[],style=0){
 const adjusted=a.map(p=>({...p,expectedPointsNext:style?0.65*xp(p)+0.35*Number(p.element.form)+0.6*p.pPlay:xp(p)}));
 const xi=pickBestXI(adjusted),bench=orderBench(adjusted.filter(x=>!xi.includes(x)));
 const {captain,viceCaptain}=pickCaptain(xi);
 return {xi:xi.map(id),bench:bench.map(id),captain:id(captain!),vice:id(viceCaptain!)};
}
function option(c:C,s:State,g:number,a:P[],chip="",style=0,fix=false){
 const ids=a.map(id),sell=Object.keys(s.paid).map(Number).filter(x=>!ids.includes(x)),buy=a.filter(x=>!s.paid[id(x)]);
 const bank=s.bank+sum(sell.map(x=>sale(s,c.by.get(x)!)))-sum(buy.map(price));
 const unlimited=g===1||chip==="wildcard"||chip==="freehit";
 const hit=fix?c.cost:unlimited?0:4*Math.max(0,buy.length-s.free);
 if(!isValidSquad(a,1000)||new Set(ids).size!==15||(!fix&&(bank<0||s.used.includes(chip))))throw Error("illegal "+g+" "+chip+" "+bank);
 const line=lineup(a,style);
 const state:State={bank,paid:Object.fromEntries(a.map(p=>[id(p),s.paid[id(p)]??price(p)])),free:unlimited?s.free:Math.min(5,Math.max(0,s.free-buy.length)+1),used:chip?[...s.used,chip]:s.used};
 if(chip==="freehit")Object.assign(state,{bank:s.bank,paid:s.paid});
 return {line,state,chip,hit,buy:buy.map(id),sell};
}
type O=ReturnType<typeof option>;
function menu(c:C,s:State,g:number){
 const opts:O[]=[];
 function add(a:P[],chip="",style=0){
  if(!a?.length)return;
  const o=option(c,s,g,a,chip,style);
  if(!opts.some(x=>x.chip===chip&&JSON.stringify(x.line)===JSON.stringify(o.line)))opts.push(o);
 }
 if(g===1){
  for(const w of [0,0.6,1]){
   const pool=c.pool.map(p=>({...p,expectedPoints:(1-w)*p.expectedPoints+w*5*xp(p)}));
   const a=solveSquad({pool,ownedIds:new Set(),costM:new Map(pool.map(p=>[id(p),p.priceM])),budgetM:100,maxTransfers:15,freeTransfers:15,allowHits:false,beta:0,retention:0});
   if(a)add(a.map(p=>c.by.get(id(p))!));
  }
 }else{
 const owned=Object.keys(s.paid).map(k=>c.by.get(+k)!);
 const squadValueM=sum(owned.map(x=>sale(s,x)))/10;
 const state={...EMPTY_SQUAD_STATE,available:true,reason:null,fromEvent:g-1,squadValueM,bankM:s.bank/10,totalBudgetM:squadValueM+s.bank/10,freeTransfers:s.free,
 chips:chips.map(name=>({name,label:name,usedAtEvents:[],remaining:+!s.used.includes(name)})),
 owned:owned.map(p=>({elementId:id(p),priceM:p.priceM,sellingPriceM:sale(s,p)/10,wasStarter:false,wasCaptain:false,wasViceCaptain:false}))};
 const advice=planTransfers(c.pool,state,{currentEvent:g,compareFreeSizes:true});
 const normal=advice.recommended?.key==="wildcard"?owned:advice.recommended?.squad??owned;
 const available=advice.scenarios.filter(x=>x.available&&x.plan?.feasible&&!s.used.includes(x.chip));
 const best=available.filter(x=>x.advised).sort((a,b)=>(b.gainWindow??b.gainNext)-(a.gainWindow??a.gainNext))[0];
 if(best)add(best.chip==="3xc"||best.chip==="bboost"?normal:best.plan!.squad,best.chip);
 add(normal);add(owned);
 for(const x of [...advice.plans,...advice.smallerPlans??[]])if(x.feasible&&!x.unguarded&&x.key!=="wildcard"&&x.hitCost<=4)add(x.squad);
 for(const x of available)add(x.chip==="3xc"||x.chip==="bboost"?normal:x.plan!.squad,x.chip);
 if(opts.some(o=>o.hit>8||(!["wildcard","freehit"].includes(o.chip)&&o.buy.length>Math.max(3,s.free))))throw Error("unexpected plan J"+g);
 }
 if(!opts.length)throw Error("no plans");
 if(g===1)for(const chip of ["3xc","bboost"])add([...opts[0].line.xi,...opts[0].line.bench].map(k=>c.by.get(k)!),chip);
 return opts;
}
function score(c:C,o:O){
 const result=simulateLineup({...o.line,players:c.players,chip:o.chip,hitCost:o.hit});
 if(!result.reliable)throw Error(result.reason);
 const name=(k:number)=>c.by.get(k)!.element.web_name;
 return {line:o.line,pts:result.points,chip:o.chip,hit:o.hit,cap:name(o.line.captain),vice:name(o.line.vice),xi:o.line.xi.map(name),bench:o.line.bench.map(name),sell:o.sell.map(name),buy:o.buy.map(name),bank:o.state.bank,free:o.state.free};
}
const fixed=(c:C)=>option(c,initial,1,c.real,c.chip,0,true);
export async function dry(g:number):Promise<{s:State;model:ReturnType<typeof score>;fixed:ReturnType<typeof score>;real:number;official:number;count:number;arch:number;prior:number}>{
 return memo("math"+g,async()=>{
 const s=g===1?initial:(await dry(g-1)).s;
 const c=await context(g);
 const choices=menu(c,s,g);
 return {s:choices[0].state,model:score(c,choices[0]),fixed:score(c,fixed(c)),real:c.check,official:c.official,count:choices.length,arch:c.arch,prior:c.prior};
 });
}
function variants(c:C,bases:O[]){
 const opts:O[]=[];
 for(const o of bases){
  const squad=[...o.line.xi,...o.line.bench].map(k=>c.by.get(k)!);
  for(const style of [0,1]){
   const line=lineup(squad,style);
   const sorted=line.xi.map(k=>c.by.get(k)!).sort((a,b)=>xp(b)-xp(a));
   const candidates=[line.captain,...sorted.slice(0,3).filter(p=>xp(sorted[0])-xp(p)<=1.5).map(id)];
   for(const captain of new Set(candidates)){
    const vice=captain===line.captain?line.vice:id(sorted.find(x=>id(x)!==captain)!);
    const v={...o,line:{...line,captain,vice}};
    if(!opts.some(x=>x.chip===o.chip&&JSON.stringify(x.line)===JSON.stringify(v.line)))opts.push(v);
   }
  }
 }
 return opts;
}
function brief(c:C,opts:O[]){
 const used=new Set(opts.flatMap(o=>[...o.line.xi,...o.line.bench]));
 const p=(k:number)=>c.by.get(k)!;
 return {players:[...used].map(k=>[k,p(k).element.element_type,xp(p(k)),p(k).expectedPoints,p(k).expectedMinutesNext,Number(p(k).element.form),p(k).element.minutes,price(p(k))]),
 options:opts.map(({chip,line:l,hit,state},i)=>[i,chip||"-",hit,state.free,state.bank,l.captain,l.vice,l.xi,l.bench,round(sum(l.xi.map(k=>xp(p(k))))+xp(p(l.captain))*(chip==="3xc"?2:1)+(chip==="bboost"?sum(l.bench.map(k=>xp(p(k)))):0)-hit),round(sum(l.xi.map(k=>p(k).expectedPoints))-hit)])};
}
export const resultKey=(g:number)=>prefix+(g===1?"locked:":"v2:")+g;
export type Outcome=Awaited<ReturnType<typeof dry>>&{ai:ReturnType<typeof score>;managed:ReturnType<typeof score>;next:State;g:number};
export async function play(g:number){
 const db=getRedis()!;
 if(!Number.isInteger(g)||g<1||g>18||process.env.VERCEL_ENV!=="production"||!process.env.OPENAI_API_KEY)throw Error("unavailable");
 const existing=await db.get<Outcome>(resultKey(g));
 if(existing)return existing;
 const prev=g===1?initial:(await db.get<Outcome>(resultKey(g-1)))?.next;
 if(!prev)throw Error("previous missing");
 const c=await context(g),math=await dry(g); if(g===18){math.fixed=score(c,fixed(c));math.model=score(c,menu(c,(await dry(17)).s,18)[0]);}
 const A=variants(c,[fixed(c)]),B=variants(c,menu(c,prev,g));
 if(!A.length||!B.length)throw Error("empty");
 for(const o of [...A,...B])score(c,o);
 const system="És o decisor semanal de Fantasy Premier League. Escolhe independentemente duas opções para maximizar pontos. A: só onze, banco e capitão nesta jornada com plantel e chip fixos, ignora saldo e livres. B: gere a época até J38. Podes contrariar a referência matemática (índice 0). Pondera forma, minutos, rotação, calendário refletido nas projeções, ganhos a cinco jornadas, custo e flexibilidade. Os chips disponíveis caducam no fim da J19, só um por semana. Free Hit reverte. Previsões iniciais incertas, evita reagir a um só jogo e gastar cedo sem ganho robusto. Não uses resultados externos. Jogadores=[ID, posição, previsão agora, previsão em 5 jornadas, minutos previstos, forma, minutos acumulados, preço em décimas]. Opções=[índice, chip, custo em pontos, livres seguintes, saldo em décimas, capitão, vice, onze, banco por ordem, projeção líquida agora incluindo capitão e chip, projeção do onze a 5 jornadas sem capitão, com penalização]. Escolhe um índice por equipa.";
 const data={jornada:g,livres:prev.free,plantelAnterior:Object.keys(prev.paid),chips:chips.filter(x=>!prev.used.includes(x)),A:brief(c,A),B:brief(c,B)};
 if(!await db.set(prefix+"busy:"+g,1,{nx:true,ex:90}))throw Error("busy");
 const quota="weekly:quota:"+new Date().toISOString().slice(0,10);
 const ok=await db.eval("local v=tonumber(redis.call('GET',KEYS[1]) or 0); if v>=20 then return 0 end; redis.call('INCR',KEYS[1]);redis.call('EXPIRE',KEYS[1],172800);return 1",[quota],[]);
 if(!ok){await db.del(prefix+"busy:"+g);throw Error("quota")}
 const prop=(opts:O[])=>({type:"integer",enum:opts.map((_,i)=>i)});
 const r=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(45000),
 headers:{Authorization:"Bearer "+process.env.OPENAI_API_KEY,"Content-Type":"application/json"},
 body:JSON.stringify({model:"gpt-6-luna",store:false,reasoning_effort:"low",max_completion_tokens:1600,messages:[{role:"system",content:system},{role:"user",content:JSON.stringify(data)}],response_format:{type:"json_schema",json_schema:{name:"choices",strict:true,schema:{type:"object",additionalProperties:false,required:["A","B"],properties:{A:prop(A),B:prop(B)}}}}})});
 if(!r.ok)throw Error("status "+r.status);
 const answer=JSON.parse((await r.json()).choices[0].message.content);
 const x=A[answer.A],y=B[answer.B];
 if(!x||!y)throw Error("invalid");
 const first=await db.get<Outcome>(prefix+"locked:"+g);
 const result={...math,g,ai:first?.ai??score(c,x),managed:score(c,y),next:y.state};
 await db.set(resultKey(g),result,{ex:31536000,nx:true});
 return result;
}
export async function resumeReplay(){
 const db=getRedis();
 if(!db||Date.now()>Date.parse("2027-01-06")||await db.exists(resultKey(18)))return;
 if(!await db.set(prefix+"runner",1,{nx:true,ex:290}))return;
 const until=Date.now()+205000;
 try{
 for(let g=2;g<=18&&Date.now()<until;g++){
  if(await db.exists(resultKey(g)))continue;
  const quota="weekly:quota:"+new Date().toISOString().slice(0,10);
  if(Number(await db.get(quota))>=17)return;
  await play(g);
 }
 }finally{await db.del(prefix+"runner")}
}
export async function audit18(){
 const db=getRedis()!;
 const rows=await db.mget<Outcome[]>(...Array.from({length:18},(_,i)=>resultKey(i+1)));
 const audit=[];
 for(const a of rows.slice(1)){
  const prev=rows[a.g-2].next;
  const c=await context(a.g);
  const old=Object.keys(prev.paid).map(x=>c.by.get(+x)!);
  const noMove=option(c,prev,a.g,old,["3xc","bboost"].includes(a.managed.chip)?a.managed.chip:"");
  const actual=a.managed.line;
  const now=[...actual.xi,...actual.bench].map(x=>c.by.get(x)!);
  const current=option(c,prev,a.g,now,a.managed.chip);
  if(current.state.bank!==a.next.bank||current.hit!==a.managed.hit||current.state.free!==a.next.free||Object.keys(current.state.paid).join()!==Object.keys(a.next.paid).join())throw Error("state "+a.g);
  const hold=score(c,noMove);
  const selected=score(c,current);
  const lineupScore=(o:O)=>simulateLineup({...o.line,players:c.players,hitCost:o.hit,chip:o.chip,captain:null,vice:null}).points;
  audit.push([a.g,hold.pts,selected.pts,a.managed.pts,hold.cap,selected.cap,lineupScore(current)-lineupScore(noMove),menu(c,prev,a.g).filter(x=>!x.chip).length]);
 }
 return audit;
}
