import {getRedis} from "./kv";
import {replayCore as core,resultKey,type Outcome} from "./replay";
import {thirdKey,type Row,experimentTools as t} from "./third";
import {refine,id,min,xp,rnd,arm,total} from "./strategy26";
import {bridges} from "./paths26";
import {evidence} from "./roleEvidence";
import type {ForwardSnapshot} from "./forwardbenchmark";
import {rounds} from "./replayData";
import {refresh18} from "./thirdResults";
type C=Awaited<ReturnType<typeof core.context>>;
type O=ReturnType<typeof core.option>;
type S=typeof core.initial;
type Score=ReturnType<typeof core.score>;
type Result={g:number;test:number;real:number;points:Score[];state:S;tokens:number;minutes:number;estimated:number;calls:number};
const tag="isolated26:1:";
const key=(g:number,test:number,ai:boolean)=>tag+Number(ai)+":"+test+":"+g;
export const names=["Modelo","Futebol","Minutos","Elite","Estratégia e chips","Auditoria","Combinado","Equipa real"];
function menu(c:C,s:S,g:number,strategy:boolean){
 const b=t.choose(c,s,g);
 if(!strategy||g===1||!s.free||b.choices.every(x=>x.chip))return b;
 const owned=Object.keys(s.paid).map(k=>c.by.get(+k)!);
 const seen=new Set(b.choices.map(o=>t.squad(c,o).map(id).sort().join()));
 for(const r of bridges(c.pool,owned,s.bank/10,p=>core.sale(s,p)/10).slice(0,4)){
 const a=s.free>=2?r.b:r.a;
 if(seen.has(a.map(id).sort().join()))continue;
 const o=core.option(c,s,g,a);
 if(o.hit)continue;
 seen.add(a.map(id).sort().join());
 b.choices.push({...o,line:t.line(a)});
 }
 return b;
}
function stress(c:C,o:O,hold:O){
 const purchase=total(o.line.xi.filter(k=>o.buy.includes(k)).map(k=>c.by.get(k)!),p=>p.expectedPoints*.2);
 const recovery=total(hold.line.xi.filter(k=>o.sell.includes(k)).map(k=>c.by.get(k)!),p=>min(p)>=70?0:xp(p)*Math.min(.6,(90-min(p))/Math.max(30,min(p))));
 const value=(x:O)=>total(x.line.xi.map(k=>c.by.get(k)!),p=>p.expectedPoints)-x.hit;
 return [rnd(purchase),rnd(recovery),rnd(value(o)-value(hold)-purchase-recovery)];
}
export async function frame(g:number){
 const db=getRedis()!;
 const [raw,old,prior,archive]=await Promise.all([core.context(g),db.get<Outcome>(resultKey(g)),g>1?db.get<Row>(thirdKey(g-1)):null,db.get<ForwardSnapshot>("fpl:forward:snapshot:"+g)]);
 if(!old||raw.check!==old.real||raw.arch!==old.arch||raw.prior!==old.prior||g>1&&!prior)throw Error("arquivo divergente J"+g);
 const deadline=raw.boot.events.find(x=>x.id===g)!.deadline_time;
 const frozen=new Map(archive?.event===g&&Date.parse(archive.capturedAt)<Date.parse(deadline)?archive.players.map(x=>[x.id,x]):[]);
 const pool=raw.pool.map(p=>{
 const e=prior?.stats[p.element.element_type];
 const ratio=!e||e.n<300?1:Math.max(.9,Math.min(1.1,(e.points+1800)/(e.expected+1800)));
 return refine(p,g,(raw.hist.get(id(p))??[]).map(r=>r.minutes??0),raw.table,raw.fx,ratio);
 });
 const entry=g===1?{state:core.initial,estimated:0}:await t.permanentBefore(g,raw);
 return {raw,pool,frozen,entry};
}
type Frame=Awaited<ReturnType<typeof frame>>;
function prepare(f:Frame,g:number,test:number,s:S){
 const football=test===2||test===7,timing=test===3||test===7,strategy=test===5||test===7,review=test===6||test===7;
 const pool=f.pool.map(p=>{
 const role=football?evidence(f.raw.hist.get(id(p))??[],p.element.element_type):null;
 const shift=role?.trend.startsWith("Mais ")?0.035:role?.trend.startsWith("Menor ")?-.035:0;
 const prior=timing?f.frozen.get(id(p)):null;
 const minutes=prior&&Number.isFinite(prior.expectedMinutes)&&prior.expectedMinutes>=0&&prior.expectedMinutes<=90&&min(p)<=90?.65*min(p)+.35*prior.expectedMinutes:min(p);
 const next=rnd(xp(p)*(1+shift)*Math.min(1.2,Math.max(.55,(minutes+15)/(min(p)+15))));
 return {...p,expectedPointsNext:next,expectedPoints:rnd(p.expectedPoints+next-xp(p)),expectedMinutesNext:minutes};
 });
 const c:C={...f.raw,pool,by:new Map(pool.map(p=>[id(p),p]))};
 const real=c.real.map(p=>c.by.get(id(p))!);
 const a={...core.option(c,core.initial,1,real,c.chip,0,true),line:t.line(real)};
 const b=menu(c,s,g,strategy),reset=g===1?{choices:[a],slot:[],hold:a}:menu(c,f.entry.state,g,strategy);
 const defaults=(v:typeof b)=>{
 const top=v.choices[0];
 if(review&&g>1&&top.buy.length&&!top.chip&&stress(c,top,v.hold)[2]<0&&v.choices.some(x=>!x.chip&&!x.buy.length))return {...v.hold,line:t.line(t.squad(c,v.hold))};
 if(strategy&&g>1&&!top.chip){
 const measure=(o:O)=>total(o.line.xi.map(k=>c.by.get(k)!),p=>p.expectedPoints+xp(p)*.5)+arm(c.by.get(o.line.captain)!).value-o.hit-o.buy.length*1.5;
 return v.choices.filter(x=>!x.chip).sort((a,b)=>measure(b)-measure(a))[0];
 }
 return top;
 };
 const describe=(v:typeof b)=>{
 const x=t.describe(c,v.choices);
 return {plans:x.plans,players:x.players.map(p=>football?p:p.slice(0,11)),calendar:strategy?v.slot:undefined,
 stress:review?v.choices.map(o=>stress(c,o,v.hold)):undefined,
 recent:timing?x.players.map(p=>[p[0],f.frozen.get(Number(p[0]))?.expectedMinutes,(c.hist.get(Number(p[0]))??[]).slice(-5).map(x=>x.minutes)]):undefined};
 };
 return {c,a,b,reset,defaults,describe};
}
export async function run(g:number,test:number,ai:boolean,f:Frame){
 const db=getRedis()!;
 if(!rounds.includes(g)||![1,2,3,5,6,7].includes(test)||test===1&&ai)throw Error("variant");
 const k=key(g,test,ai);
 const saved=await db.get<Result>(k);if(saved)return saved;
 const before=g===1?null:await db.get<Result>(key(g-1,test,ai));
 if(g>1&&!before)throw Error("falta J"+(g-1));
 const s=before?.state??core.initial;
 const {c,a,b,reset,defaults,describe}=prepare(f,g,test,s);
 let A=a,B=defaults(b),C=g===1?a:defaults(reset),tokens=0,calls=0;
 if(ai)throw Error("inativo");
 const points=[A,B,C].map(o=>core.score(c,o));
 const row:Result={g,test,real:c.check,points,state:B.state,tokens,calls,minutes:f.frozen.size,estimated:f.entry.estimated};
 await db.set(k,row,{ex:31536000,nx:true});
 return row;
}
export async function results(ai:boolean){
 const db=getRedis();if(!db)return null;
 const rows=await Promise.all([1,2,3,5,6,7].map(test=>db.mget<(Result|null)[]>(...rounds.map(g=>key(g,test,test!==1&&ai)))));
 const group=rows.map(a=>a.filter((x):x is Result=>!!x));
 const last=group.flat().filter(x=>x.g===18);
 const closed=last.length?await refresh18(last,last.flatMap(x=>x.points)).catch(()=>false):false;
 return {closed,group:group.map(a=>a.map(x=>({g:x.g,test:x.test,real:x.real,scores:x.points.map(y=>y.pts),chips:x.points.map(y=>y.chip),calls:x.calls,tokens:x.tokens,minutes:x.minutes,estimated:x.estimated})))};
}
