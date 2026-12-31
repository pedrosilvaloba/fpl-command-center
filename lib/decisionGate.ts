import {allow19,risk19} from "./risk19";
import type {TransferPlan as Plan} from "./transferplan";
import type {ScoredPlayer as P} from "./recommend";

export type Policy={chip:string|null;edge:number};
export type Proof={id:number;source:string;delta:number};
export type Assessment={ok:boolean;reason:string;gain:number;downside:number;today:number;score:number;chip:string|null;scenario?:ReturnType<typeof risk19>;utility?:number};
const id=(p:P)=>p.element.id;
const xp=(p:P)=>p.expectedPointsNext;
const m=(p:P)=>p.expectedMinutesNext??90*p.pPlay;
const sum=(a:P[],f:(p:P)=>number)=>a.reduce((s,p)=>s+f(p),0);
const round=(x:number)=>Math.round(100*x)/100;
const invalid=(reason:string):Assessment=>({ok:false,reason,gain:0,downside:0,today:0,score:0,chip:null});
const arm=(p:Plan)=>xp(p.captain!)+(1-p.captain!.pPlay)*xp(p.viceCaptain!);
const windowPts=(p:Plan)=>sum(p.xi,x=>x.expectedPoints);
const immediate=(p:Plan)=>sum(p.xi,xp)+arm(p)-p.hitCost;
const counts=(p:Plan)=>[1,2,3,4].map(pos=>p.xi.filter(x=>x.element.element_type===pos).length);
export function legal(p:Plan,h:Plan,free:number){
 const xi=p.xi.map(id),squad=new Set(p.squad.map(id)),held=new Set(h.squad.map(id));
 const [g,d,b,a]=counts(p);
 if(!p.feasible||!Number.isFinite(p.bankAfterM)||p.bankAfterM<0||!p.captain||!p.viceCaptain||
    !xi.includes(id(p.captain))||!xi.includes(id(p.viceCaptain))||id(p.captain)===id(p.viceCaptain)||
    xi.length!==11||p.bench.length!==4||squad.size!==15||held.size!==15||g!==1||d<3||d>5||b<2||b>5||a<1||a>3)return false;
 const all=[...xi,...p.bench.map(id)];
 if(new Set(all).size!==15||all.some(k=>!squad.has(k)))return false;
 const n=p.moves.length;
 if(n!==p.transfers||p.hitCost!==(p.key==="wildcard"?0:4*Math.max(0,n-free)))return false;
 for(const x of p.moves){
  if(!held.delete(id(x.out))||held.has(id(x.in))||x.out.element.element_type!==x.in.element.element_type||
   x.in.element.chance_of_playing_next_round===0)return false;
  held.add(id(x.in));
 }
 return all.every(k=>held.has(k));
}
// Frozen XI over the model's five-game window. Only this week's extra captain
// points and chip opportunity edge are credited. Hits are charged once.
export function assessPlan(p:Plan,h:Plan,policy:Policy,wait:Policy,free:number,played?:number):Assessment{
 if(!legal(p,h,free)||!h.captain||!h.viceCaptain)return invalid("Plantel, capitania ou orçamento inválido.");
 if((policy.chip==="wildcard")!==(p.key==="wildcard"))return invalid("Wildcard indisponível.");
 if(policy.chip==="freehit"&&p.moves.length)return invalid("O Free Hit substitui as trocas permanentes.");
 const own=new Set(h.squad.map(id)),next=new Set(p.squad.map(id));
 const loss=sum(p.xi.filter(x=>!own.has(id(x))),x=>Math.max(0,x.expectedPoints)*.2);
 const recovery=sum(h.xi.filter(x=>!next.has(id(x))&&m(x)<70),x=>Math.max(0,xp(x))*Math.min(.6,(90-m(x))/Math.max(30,m(x))));
 const gain=windowPts(p)-windowPts(h)-p.hitCost;
 const downside=gain-loss-recovery;
 const score=gain+arm(p)-arm(h)+policy.edge-wait.edge;
 const today=immediate(p)-immediate(h);
 if(![gain,downside,score,today,p.requiredEdge,p.netGainVsHold].every(Number.isFinite))return invalid("Projeções insuficientes.");
 // The legacy contract remains available to compare historical baselines.
 if(played!==undefined&&p.key!=="wildcard"){
  const scenario=risk19({gain,today:today-arm(p)+arm(h),loss,recovery,free,moves:p.moves.length,hit:p.hitCost,played,confidence:p.confidence});
  const utility=round(scenario.utility+score-gain);
  let reason="";
  if(p.moves.length){
   if(p.unguarded)reason="Alternativa de diagnóstico, sem validação do plantel.";
   else if(!scenario.ok)reason=p.hitCost&&downside<scenario.margin?"O cenário adverso não cobre a margem de uma troca paga.":"Ganho ponderado abaixo da margem de segurança.";
   else if(utility<=0)reason="Manter oferece mais valor com capitão e chips.";
  }
  return {ok:!reason,reason,scenario,utility,gain:round(gain),downside:round(downside),score:round(score),today:round(today),chip:policy.chip};
 }
 const reason=!p.moves.length?"":downside+1e-8<p.requiredEdge?"A troca não resiste ao cenário adverso.":score<=0?"Manter oferece mais valor com capitão e chips.":Math.min(gain,p.netGainVsHold)<p.requiredEdge?"Ganho abaixo da margem de segurança.":"";
 return {ok:!reason,reason,gain:round(gain),downside:round(downside),score:round(score),today:round(today),chip:policy.chip};
}
export function reprice(p:Plan,pool:Map<number,P>):Plan{
 const get=(x:P)=>pool.get(id(x))??x;
 const xi=p.xi.map(get),w=sum(xi,x=>x.expectedPoints);
 return {...p,xi,bench:p.bench.map(get),squad:p.squad.map(get),captain:p.captain&&get(p.captain),viceCaptain:p.viceCaptain&&get(p.viceCaptain),
 moves:p.moves.map(x=>({...x,out:get(x.out),in:get(x.in)})),xiNextPoints:sum(xi,xp),xiWindowPoints:w,netGainVsHold:p.netGainVsHold+w-windowPts(p)};
}
export function fingerprint(p:Plan,chip:string|null){
 return JSON.stringify([p.xi.map(id).sort((a,b)=>a-b),p.bench.map(id),p.captain&&id(p.captain),p.viceCaptain&&id(p.viceCaptain),p.hitCost,chip]);
}
export function adjudicate(base:Plan,proposal:Plan,model:Assessment,agent:Assessment,proof:Proof[],rawAdvantage:number,reason?:string){
 const delta=round((agent.utility??agent.score)-(model.utility??model.score));
 const reject=(reason:string)=>({accept:false,reason,delta,source:""});
 if(!agent.ok)return reject(agent.reason);
 if(!Number.isFinite(rawAdvantage)||!Number.isFinite(model.score))return reject("Sem referência matemática válida.");
 if(fingerprint(base,model.chip)===fingerprint(proposal,agent.chip))return reject("A IA confirmou a decisão do modelo.");
 if(reason!==undefined&&fingerprint({...base,bench:proposal.bench},model.chip)===fingerprint(proposal,agent.chip)){
   return reject("A IA e o modelo concordam nas trocas, no onze, na braçadeira e no chip. Só difere a ordem do banco. Mantém-se a do modelo.");
 }
 if(agent.chip==="freehit"||model.chip==="freehit")return reject("O Free Hit fica sujeito à comparação matemática dos planteis.");
 const extra=(p:Plan,k:number,chip:string|null)=>Number(p.xi.some(x=>id(x)===k))+
   (p.captain&&id(p.captain)===k?(chip==="3xc"?2:1):0)+Number(chip==="bboost"&&p.bench.some(x=>id(x)===k));
 const support=proof.filter(x=>x.source&&Number.isFinite(x.delta)&&
   (extra(proposal,x.id,agent.chip)-extra(base,x.id,model.chip))*x.delta>0);
 if(reason!==undefined){
  const credible=support.length>0&&delta>rawAdvantage+.01;
  if(!allow19(delta,credible,reason.trim().length>=20))return reject(
    reason.trim().length<20?"A IA não justificou a alteração.":delta<-.25?"A alternativa perde mais de 0,25 pts de valor ponderado.":"Vantagem inferior a 0,25 pts sem evidência individual decisiva.");
  return {accept:true,delta,reason:"Proposta da IA aprovada.",source:credible?support[0].source:"Vantagem ponderada verificada"};
 }
 if(!support.length)return reject("Sem informação nova que favoreça a alteração.");
 if(delta<1||delta-rawAdvantage<.25-1e-8)return reject("A informação nova não altera suficientemente a comparação.");
 return {accept:true,delta,reason:"A alternativa passou a auditoria.",source:support[0].source};
}

export function compareFreePlans(hold:Plan, candidates:(Plan|null)[],free:number,assess:(p:Plan)=>Assessment){
 const rows=Array.from({length:Math.min(5,Math.max(0,free))+1},(_,n)=>{
  const choices=(n?[...candidates]:[hold]).filter((p):p is Plan=>!!p&&p.moves.length===n&&!p.unguarded&&
    p.feasible&&p.hitCost===0&&p.key===(n?"gratuitas":"manter")&&legal(p,hold,free));
  const alternatives=choices.map(plan=>{
    const report=assess(plan);
    return {report,plan:{...plan,requiredEdge:report.scenario?.margin??plan.requiredEdge,
      netGainVsHold:report.gain}};
  }).sort((a,b)=>Number(b.report.ok)-Number(a.report.ok)||
    (b.report.utility??b.report.score)-(a.report.utility??a.report.score)||b.report.today-a.report.today);
  return {count:n,left:Math.min(5,free-n+1),best:alternatives[0]??null};
 });
 const winner=rows.flatMap(r=>r.best?.report.ok?[r.best]:[])
   .sort((a,b)=>(b.report.utility??b.report.score)-(a.report.utility??a.report.score)||
    a.plan.moves.length-b.plan.moves.length)[0];
 return {rows,winner};
}
