import {askPlans} from "./askPlans";
import {benchImpact} from "./benchImpact";
import {directory,type AskSnapshot} from "./askSnapshot";
import {profile} from "./football";
import {formation,leaders,id,xp,min,rnd,total,arm,expiry} from "./strategy26";
import {audit} from "./paths26";
import {lineOf} from "./decisionCheck";
import {leagueLens} from "./leagueLens";
import {landscape,leagueBrief,leagueOptions} from "./liveStrategy";
import type {AskCard,AskScenario} from "./askTypes";
import {makePlan,type TransferPlan} from "./transferplan";
import {legal as legalSquad} from "./decisionGate";
import type {ScoredPlayer} from "./recommend";

export const intents=["transferir","comparar","onze","capitao","chips","informar","estrategia","esclarecer"] as const;
export type Intent={mode:typeof intents[number];buy:number[];sell:number[];keep:number[];focus:number[];clarify:string};
export type Turn={question:string;focus:number[];buy:number[];sell:number[];keep:number[];answer:string;moves:string[];pairs:number[][]};
const name=(p:ScoredPlayer)=>p.element.web_name;
const chipLabel:Record<string,string>={freehit:"Free Hit",bboost:"Bench Boost",wildcard:"Wildcard","3xc":"Triplo capitão"};
const describe=(p:TransferPlan)=>p.moves.map(m=>name(m.out)+" → "+name(m.in));
// XI order varies between the weekly optimiser and the interactive solver.
// Bench priority, armband and chip are decisions and must remain distinct.
const short=(p:TransferPlan)=>({onze:p.xi.map(id).sort((a,b)=>a-b),banco:p.bench.map(id),capitao:p.captain?.element.id,vice:p.viceCaptain?.element.id});
const pos=["","GR","DEF","MED","AVA"];
function safeUrl(s:string){try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}}
function planCard(p:TransferPlan,s:AskSnapshot,label:string,chip:string|null):AskScenario{
 const hold=s.hold,free=s.state.freeTransfers;
 const temporary=chip==="freehit";
 const stable=p.squad.every(x=>hold.squad.some(y=>id(x)===id(y)));
 const stress=audit(p,hold);
 return {label,moves:describe(p),bank:temporary?s.state.bankM:p.bankAfterM,hit:p.hitCost,
  nextFT:temporary||chip==="wildcard"?free:Math.min(5,Math.max(0,free-p.moves.length)+1),
  delta:rnd(total(p.xi,xp)-total(hold.xi,xp)-p.hitCost),
  five:temporary?null:stable?0:stress.base,worst:temporary||stable?null:stress.conjunto,
  xi:p.xi.map(name),bench:p.bench.map(name),captain:p.captain?name(p.captain):"—",
  vice:p.viceCaptain?name(p.viceCaptain):"—",chip:chip?chipLabel[chip]??chip:null};
}
function forceStart(base:TransferPlan,k:number,asCaptain:boolean){
 const player=base.squad.find(x=>id(x)===k);
 if(!player||!player.pPlay||player.element.chance_of_playing_next_round===0)return null;
 const {xi,bench}=formation(base.squad,0,k);
 if(!xi.some(x=>id(x)===k))return null;
 const order=leaders(xi).map(x=>x.captain);
 const captain=asCaptain?player:order[0];
 const vice=order.find(x=>id(x)!==captain?.element.id);
 if(!captain||!vice)return null;
 return {...base,xi,bench,captain,viceCaptain:vice,xiNextPoints:rnd(total(xi,xp)),xiWindowPoints:rnd(total(xi,v=>v.expectedPoints))};
}

export function analyse(s:AskSnapshot,intent:Intent,allowHit:boolean,oneTarget?:number){
 const book=directory(s),by=new Map(s.pool.map(p=>[id(p),p]));
 const own=new Set(s.state.owned.map(p=>p.elementId));
 const focus=[...new Set([...intent.focus,...intent.buy,...intent.sell,...intent.keep])];
 const choices:{p:TransferPlan;card:AskScenario}[]=[];
 const lens=leagueLens(s.rivals,s.event);
 const notes:string[]=[];
 const add=(p:TransferPlan,label:string,chip:string|null=null)=>{
  if(oneTarget!==undefined&&p!==s.hold&&(chip||p.moves.length!==1||id(p.moves[0].in)!==oneTarget||
      intent.sell.some(k=>k!==id(p.moves[0].out))))return;
  if(!lineOf(p,chip)||p.hitCost>(allowHit?4:0)||p.bankAfterM<0)return;
  if(intent.keep.some(k=>own.has(k)&&!p.squad.some(x=>id(x)===k)))return;
   if(p.moves.some(m=>!own.has(id(m.out))||own.has(id(m.in))))return;
   const old=choices.find(v=>v.card.chip===(chip?chipLabel[chip]??chip:null)&&
      JSON.stringify(short(v.p))===JSON.stringify(short(p)));
   if(old)return;
   choices.push({p,card:planCard(p,s,label,chip)});
 };
 add(s.hold,"Manter");
 if(!s.plan.hitCost||allowHit)add(s.plan,"Plano semanal",s.chip);
 else notes.push("O plano semanal custa pontos e ficou fora das opções sem penalização.");
 if(!s.chip&&s.plan.moves.length){
   const prices=new Map(s.state.owned.map(p=>[p.elementId,p.sellingPriceM]));
   for(const b of benchImpact(s.plan,s.hold,s.state,s.run?.event===s.event?s.run:undefined)){
     // Pairing two sales with two purchases for display doesn't require a
     // specific sale when the manager wants just one of the purchases.
     if(!b.alternative||(!focus.includes(b.id)&&!s.plan.moves.some(m=>focus.includes(id(m.in)))))continue;
     for(const a of [b.alternative,...(b.other??[])]){
       const keep=s.hold.squad.find(x=>id(x)===a.keepId);
       if(!keep)continue;
       const restore=(p:ScoredPlayer)=>id(p)===b.id?keep:p;
       const label="Adiar "+b.player+" e manter "+a.keep;
       const alt=makePlan(s.plan.moves.length===1?"manter":a.hit?"com-hit":"gratuitas",label,
         s.plan.squad.map(restore),s.hold.squad,s.state,prices,0,new Set(),new Set());
       const {xi,captain,viceCaptain,xiNextPoints,xiWindowPoints}=s.plan;
       const next={...alt,xi,captain,viceCaptain,xiNextPoints,xiWindowPoints,bench:s.plan.bench.map(restore)};
       if(next.bankAfterM===a.bank&&next.hitCost===a.hit&&legalSquad(next,s.hold,s.state.freeTransfers))
         add(next,label);
     }
   }
 }
 if(lens&&intent.mode==="estrategia"&&!focus.length){
   for(const p of leagueOptions(lens,{hold:s.hold,pool:s.pool,state:s.state,event:s.event,tilt:0,consensus:{}})){
     add(p,p.moves.length?(lens.mode==="chase"?"Diferencial da liga":"Cobrir os rivais"):"Outra braçadeira");
   }
 }
 const request=(buy:number[])=>{
   const r=askPlans(s.pool,s.state,s.event,{buy,sell:intent.sell,keep:intent.keep,allowHit});
   const target=buy.map(k=>name(by.get(k)!)).join(" + ");
   if(oneTarget===undefined||!r.plans.length||r.plans.some(p=>p.moves.length===1))
     notes.push([target,r.reason].filter(Boolean).join(" · "));
   for(const p of r.plans)add(p,[target,p.label].filter(Boolean).join(" · "));
 };
 if(intent.mode==="comparar"){
   const candidates=(intent.buy.length?intent.buy:focus).filter(k=>!own.has(k));
   for(const k of candidates.slice(0,4))request([k]);
 }else if(intent.buy.length||intent.sell.length||intent.keep.length)request(intent.buy);
 if(["onze","capitao","comparar"].includes(intent.mode)){
   for(const k of focus.filter(k=>own.has(k)).slice(0,4)){
     const starter=forceStart(s.hold,k,intent.mode==="capitao");
     if(starter)add(starter,(intent.mode==="capitao"?"Capitão · ":"Titular · ")+name(by.get(k)!));
     else notes.push(name(by.get(k)!)+" sem projeção válida para o onze.");
   }
 }
 if(oneTarget!==undefined&&!choices.some(c=>c.p.moves.length===1))
   notes.push("Não foi validada uma troca direta para este jogador com as restrições pedidas.");
 const involved=[...new Set([...focus,...choices.flatMap(c=>c.p.moves.flatMap(m=>[id(m.in),id(m.out)])),
   ...choices.flatMap(c=>c.p.squad.map(id)),...own])];
 const sources:{title:string;url:string}[]=[];
 function cite(title:string,url:string){
   if(!safeUrl(url))return null;
   let ix=sources.findIndex(a=>a.url===url);
   if(ix<0){if(sources.length>=24)return null;ix=sources.push({title,url})-1;}
   return ix+1;
 }
 const run=s.run?.event===s.event?s.run:undefined;
 const outlook=landscape(s.hold,run,lens);
 const rivals=s.rivals.filter(x=>!x.isMe).map(r=>({...r,xi:r.projectionXi??(r.temporary?[]:r.xi)}))
   .filter(r=>r.xi.length===11&&new Set(r.xi).size===11);
 const captains=rivals.filter(r=>!r.temporary&&r.captainId&&r.xi.includes(r.captainId));
 const me=s.rivals.find(x=>x.isMe);
 const ahead=me?rivals.filter(x=>x.rank<me.rank).sort((a,b)=>b.rank-a.rank)[0]:null;
 const cards:AskCard[]=[];
 const players=involved.map(k=>{
   const p=by.get(k)!;
   const e=p.element;
   const v=s.news?.views[k],recent=s.recent?.[k];
   const start=v?.start??p.pStart??null;
   const observations=s.news?.press.filter(a=>a.id===k&&!a.status.startsWith("Referência no título")&&
      Date.parse(a.at)<=s.at&&s.at-Date.parse(a.at)<=72*3600000&&Date.parse(a.at)<Date.parse(s.deadline)).slice(0,3)??[];
   const signals=v?.signals.map(a=>({ref: cite(a.source+" · onze previsto",a.url),source:a.source,
       titular:a.xi,fiabilidade:a.reliability,nota:a.notes?.slice(0,330)}))??[];
   const news=observations.map(a=>({ref:cite(a.source+" · "+a.at.slice(0,10),a.url),fonte:a.source,data:a.at,
       indício:a.status,excerto:a.context.slice(0,360)}));
   const summary=[...(e.news?[e.news]:[]),...signals.map(a=>a.source+(a.titular?" prevê titular":" deixa fora do onze previsto")),
     ...observations.map(a=>a.source+" · "+a.status)];
   if(!signals.length)summary.push("Sem onze externo validado para esta jornada.");
   const minutes=Math.round(min(p));
   cards.push({name:name(p),club:p.team.short_name,xp:rnd(xp(p)),start,minutes,
      recent:recent?.minutes.slice(-6)??[],conflict:!!v?.conflict,notes:[...new Set(summary)].slice(0,5)});
   return {id:k,nome:name(p),clube:p.team.short_name,pos:pos[e.element_type],preco:p.priceM,
     venda:s.state.owned.find(o=>o.elementId===k)?.sellingPriceM,
     xp:rnd(xp(p)),janela:rnd(p.expectedPoints),adversarios:p.nextOpponents,minutos:minutes,
     titularEstimado:start,previsões:signals,divergem:v?.conflict,noticias:news,
     minutosRecentes:recent?.minutes,arranquesRecentes:recent?.starts,
     avisoFPL:e.news||null,publicado:e.news_added,estado:e.status,
     perfil:profile(p),funcao:p.contextForm?.role,penaltis:e.penalties_order,cantos:e.corners_and_indirect_freekicks_order,
     capitao:arm(p),elitePct:s.elite?.own[k]??null,capElitePct:s.elite?.cap[k]??null,
     semelhantesPct:s.news?.similar.managers?s.news.similar.own[k]??0:null,
     futuro:run?.points[k],proximosRivais:lens?.players[k],
     ligaXI:rivals.filter(x=>x.xi.includes(k)).length,ligaCap:captains.filter(x=>x.captainId===k).length,
     rivalProvavel:ahead?(ahead.projectionXi??(ahead.temporary?null:ahead.xi))?.includes(k):null};
 });
 const plans=choices.map(({p,card})=>{
   const chip=Object.keys(chipLabel).find(c=>chipLabel[c]===card.chip)??null;
   return {...card,estrategia:outlook(p,chip)};
 });
 // One-week sensitivity, re-picking the XI in each world. The linear
 // minutes stress is not a new probability of playing.
 const atMinutes=(p:TransferPlan,k:number,m:number)=>{
   const adjusted=p.squad.map(x=>id(x)!==k?x:{...x,expectedMinutesNext:m,
     expectedPointsNext:xp(x)*(m+15)/(min(x)+15)});
   return total(formation(adjusted).xi,xp)-p.hitCost;
 };
 const analysis=choices.map(({p,card},j)=>({
   indice:j,...card,estrategia:plans[j].estrategia,...short(p),apto:!intent.keep.some(k=>!p.squad.some(x=>id(x)===k)),
   deltaComCapSemChip:rnd(card.delta+(p.captain?xp(p.captain):0)-(s.hold.captain?xp(s.hold.captain):0)),
   comprasNoBanco:p.bench.filter(x=>p.moves.some(m=>id(m.in)===id(x))).map(name),
   impactoBanco:benchImpact(p,s.hold,s.state,run,Object.keys(chipLabel).find(c=>chipLabel[c]===card.chip)),
   trocasPorId:p.moves.map(m=>[id(m.out),id(m.in)]),
   minutosHipoteticos:p.moves.length<=6?p.moves.flatMap(m=>[m.in,m.out]).filter(x=>min(x)>0&&min(x)<=90).map(x=>({
     jogador:id(x),deltaJornadaComOnzeRefeito:[30,60,90].map(t=>[t,rnd(atMinutes(p,id(x),t)-atMinutes(s.hold,id(x),t))])
   })):[],
   retornoSeEntradasFalharem:p.moves.length&&card.chip!=="Free Hit"?audit(p,s.hold).comprasMenos20:null
 }));
 const legal=analysis.filter(v=>v.apto).map(v=>v.indice);
 const facts={jornada:s.event,fecho:s.deadline,dados:new Date(s.at).toISOString(),
   plantelPermanente:book.filter(x=>x.owned).map(x=>[x.id,x.name,x.club]),
   plantelDe:s.state.fromEvent,aposFreeHit:s.state.fromEvent!==s.previous,livres:s.state.freeTransfers,
   saldo:s.state.bankM,vendaEstimada:s.state.sellingPriceIsEstimated,permitirMenos4:allowHit,
   chips:s.state.chips.map(x=>({nome:x.label,restantes:x.remaining,usado:x.usedAtEvents})),
   expira:expiry(s.event),agenda:s.calendar,janela:Math.min(5,39-s.event),condicoes:notes,
   ligaPrivada:leagueBrief(lens),
   escolhasPublicas:{jornada:s.previous,liga:rivals.length,capLiga:captains.length,elite:s.elite?.managers??0,semelhantes:s.news?.similar.managers??0,
     aRecuperar:me&&ahead?ahead.totalPoints-me.totalPoints:null},
   opcoes:analysis,indicesPermitidos:legal,jogadores:players};
 return {facts,legal,plans,sources,cards:cards.filter((_,i)=>focus.includes(involved[i])).slice(0,4),
   notes,focus};
}
