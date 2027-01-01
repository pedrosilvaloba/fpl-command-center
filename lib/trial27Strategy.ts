import {projectPlayer} from "./chipschedule";
import {pickBestXI,type ScoredPlayer as P} from "./recommend";
import {id,rnd,total,xp,min,leaders} from "./strategy26";
import type {TransferPlan as Plan} from "./transferplan";
import {leagueImpact,type LeagueLens} from "./trial27League";
import type {Proof} from "./decisionGate";
import type {MinuteCall} from "./trial27Prompts";
import {propose,type Context} from "./weeklyLab";

// Give the analysts a real, affordable alternative for the league objective.
// Ownership is a filter for variety, never a licence to sign a poor player.
export function leagueOptions(lens:LeagueLens|null,lab:Context) {
  const {hold,state,pool}=lab;
  if(!lens||lens.mode==="balanced"||lens.sample<2)return [];
  const chase=lens.mode==="chase";
  const preference=(p:P)=>lens.players[id(p)]?.xiPct??0;
  const viable=(p:P)=>p.pPlay>=.8&&min(p)>=63&&p.element.status==="a";
  const result:Plan[]=[];
  const captains=leaders(hold.xi).filter(x=>viable(x.captain));
  const top=Math.max(...captains.map(x=>xp(x.captain)));
  const alternate=captains.filter(x=>id(x.captain)!==hold.captain?.element.id&&xp(x.captain)>=top-.6)
    .map(x=>({...x,impact:leagueImpact(lens,hold.xi.map(id),id(x.captain))}))
    .sort((a,b)=>b.impact.adjustment-a.impact.adjustment)[0];
  if(lens.captainSample>=2&&alternate&&alternate.impact.adjustment>
      leagueImpact(lens,hold.xi.map(id),hold.captain?.element.id??0).adjustment){
    result.push({...hold,captain:alternate.captain,viceCaptain:alternate.vice});
  }
  if(!state.freeTransfers)return result;
  const owned=new Set(hold.squad.map(id));
  const target=pool.filter(p=>!owned.has(id(p))&&viable(p)&&(chase?preference(p)<25:preference(p)>=60))
    .sort((a,b)=>b.expectedPoints+xp(b)-a.expectedPoints-xp(a));
  const candidates:Plan[]=[];
  for(const pos of [1,2,3,4]){
    const options=target.filter(p=>p.element.element_type===pos).slice(0,3);
    for(const out of hold.squad.filter(p=>p.element.element_type===pos)){
      for(const player of options){
        const plan=propose(lab,id(out),id(player));
        if(!plan||plan.hitCost||!plan.xi.some(p=>id(p)===id(player)))continue;
        const pair=leaders(plan.xi)[0];
        if(pair)candidates.push({...plan,captain:pair.captain,viceCaptain:pair.vice});
      }
    }
  }
  const best=candidates.sort((a,b)=>b.netGainVsHold-a.netGainVsHold)[0];
  if(best)result.push(best);
  return result;
}

type Article={id?:number;ref:number;estado:string;fonte:string;data:string};
// A quote is not a forecast. An analyst-endorsed, recent, attributable
// signal plus an independent XI can justify a reprice. A single headline,
// a repeated syndication or conflicting XIs cannot.
export function corroborated(player:number,delta:number,signals:{xi:boolean;source:string}[],
  conflict:boolean,articles:Article[],reads:MinuteCall[],now:number) {
  if(conflict||!Number.isFinite(delta)||Math.abs(delta)<.1||signals.some(s=>s.xi!==(delta>0)))return "";
  const sources=[...new Set(signals.filter(s=>s.source).map(s=>s.source))];
  if(sources.length>=2)return sources.join(" + ");
  if(sources.length!==1)return "";
  const read=reads.find(m=>m.player===player&&m.direction===(delta>0?"mais":"menos"));
  const normal=(text:string)=>text.toLowerCase().replace(/fantasy football scout/g,"ffscout").replace(/[^a-z]/g,"");
  const article=articles.find(a=>{
    const age=now-Date.parse(a.data);
    return a.id===player&&a.ref===read?.ref&&a.fonte&&normal(a.fonte)!==normal(sources[0])&&age>=0&&age<36*3600000&&
      (delta<0?["Possível baixa","Disponibilidade por confirmar","Atenção aos minutos"].includes(a.estado):a.estado==="Possível regresso");
  });
  return article?sources[0]+" + "+article.fonte:"";
}

// Future columns always start at gw+1. A press conference about today's
// minutes should not be extrapolated across the next two months.
export type RunIn={event:number; steps:number; points:Record<number,number[]>};
export function projectRunIn(pool:P[],event:number,fixtures:Parameters<typeof projectPlayer>[2]):RunIn {
  const steps=Math.max(0,Math.min(7,38-event));
  const points:RunIn["points"]={};
  for(const p of pool){
    if(!fixtures.has(p.team.id))continue;
    points[id(p)]=Array.from({length:steps},(_,j)=>rnd(projectPlayer(p,event+1+j,fixtures,event)));
  }
  return {event,steps,points};
}

// Fixed personnel, legal XI reselected each week after the first. Compare
// against keeping the permanent squad. No fictitious future transfers.
export function landscape(hold:Plan,run:RunIn|undefined,lens:LeagueLens|null) {
  const cache=new Map<string,number[]>();
  const forecast=(squad:P[])=>{
    if(!run||squad.length!==15||squad.some(p=>run.points[id(p)]?.length!==run.steps))return [];
    const key=squad.map(id).sort((a,b)=>a-b).join(",");
    const cached=cache.get(key);
    if(cached)return cached;
    const weeks=Array.from({length:run.steps},(_,j)=>{
      const xi=pickBestXI(squad.map(p=>({...p,expectedPointsNext:run.points[id(p)][j]})));
      return total(xi,xp)+Math.max(0,...xi.map(xp));
    });
    cache.set(key,weeks);
    return weeks;
  };
  const base=forecast(hold.squad);
  const now=(p:Plan)=>total(p.xi,xp)+(p.captain?xp(p.captain):0)-p.hitCost;
  return (p:Plan,chip:string|null=null)=>{
    const weeks=chip==="freehit"?[]:forecast(p.squad);
    const gains=[rnd(now(p)-now(hold))];
    for(let i=0;i<Math.min(weeks.length,base.length);i++){
      const diff=weeks[i]-base[i];
      if(!Number.isFinite(diff))break;
      gains.push(rnd(gains[i]+diff));
    }
    const liga=leagueImpact(lens,p.xi.map(id),p.captain?.element.id??0);
    return {horizontes:gains.flatMap((ganho,j)=>[1,3,5,8,gains.length].includes(j+1)?[{jornadas:j+1,ganho}]:[]),
      liga,extraChipAgora:chip==="bboost"?rnd(total(p.bench,xp)):chip==="3xc"&&p.captain?rnd(xp(p.captain)):0};
  };
}
type Outlook=ReturnType<ReturnType<typeof landscape>>;
export function leagueBrief(lens:LeagueLens|null){
  if(!lens)return null;
  const {rank,targetRank,gap,cushion,remaining,mode,sample,captainSample,restored}=lens;
  return {rank,targetRank,gap,cushion,remaining,mode,sample,captainSample,restored};
}

export const strategyGuide=`Estratégia. Compara o impacto imediato, em 3 e 5 jornadas e no calendário até 8 ou fim de época. Confronta agir já com esperar, financiar a segunda troca e poupar livres para duplas, rotação e chips. Não assumes transferências futuras cumpridas. Em estrategia.horizontes os ganhos são cumulativos face a manter, líquidos de penalização, com capitão e sem chip. Onze e capitão são reescolhidos a partir da segunda jornada com o mesmo plantel. extraChipAgora é separado. Nunca somes horizontes. Pouca confiança em manter a forma a longo prazo. A falta de dados não equivale a zero.
Liga privada. gap é o total do alvo menos o do gestor. cushion é a vantagem para quem vem atrás. Pondera o ritmo necessário nas remaining jornadas, partilha de titulares e cobertura de capitães dos rivais próximos. sharedXI é a média em comum e captainPct a percentagem de braçadeiras observadas. As escolhas são passadas. adjustment só serve de desempate, não são pontos previstos. Não compres um diferencial fraco pela popularidade. Se a liga não tem dados, abstém-te de tirar conclusões sobre rivais.`;

// Only a *declared close* anonymous review may give the analyst the
// initiative. Demand an independent, observable reason and bounded downside.
export function initiative(a:Outlook,m:Outlook,offer:Plan,model:Plan,proof:Proof[],sameChip:boolean){
  if(!sameChip||offer.hitCost||model.hitCost||offer.key==="wildcard"||model.key==="wildcard")return "";
  const diff=a.horizontes.map(({jornadas,ganho},i)=>jornadas===m.horizontes[i]?.jornadas?rnd(ganho-m.horizontes[i].ganho):NaN);
  if(!diff.length||diff.length!==m.horizontes.length||diff.some((d,i)=>!Number.isFinite(d)||Math.abs(d)>(i===0?.6:1.5)))return "";
  const weight=(p:Plan,k:number)=>Number(p.xi.some(x=>id(x)===k))+Number(p.captain?.element.id===k);
  const evidence=proof.find(e=>e.source&&(weight(offer,e.id)-weight(model,e.id))*e.delta>=.1);
  const late=diff.at(-1)!;
  if(evidence&&late>=-.5)return "O ajuste de minutos favorece a proposta do analista. "+evidence.source+".";
  const league=a.liga.adjustment-m.liga.adjustment;
  if(league>=.01&&diff[0]+league>=0&&late>=-.25)return "A exposição aos rivais próximos desempatou a favor do analista.";
  if(diff.length<2||league<-.1)return "";
  if(offer.moves.length<model.moves.length&&late>=-.25&&diff[0]>=-.25)return "O analista preserva mais transferências livres com projeções equivalentes.";
  if(late>=.5&&diff[0]>=-.25&&offer.moves.length<=model.moves.length)return "O calendário favorece o analista sem gastar mais transferências.";
  return "";
}
