import {risk19} from "@/lib/risk19";
import {benchImpact} from "@/lib/benchImpact";
import type {Proof,Assessment} from "@/lib/decisionGate";
import {firstThousand} from "@/lib/veterans";
import {summariseElite} from "@/lib/elite";
import {collect,assess,learn} from "@/lib/scout26";
import {pathways,audit} from "@/lib/paths26";
import {formation,xp} from "@/lib/strategy26";
import type {FplFixture} from "@/lib/types";
import {projectPlayer} from "@/lib/chipschedule";
import {explore,risk,type Context} from "@/lib/weeklyLab";
import {min,id,rnd} from "@/lib/strategy26";
import type {SquadState} from "@/lib/squadstate";
import {DEFERRED_INFORMATION_VALUE,type DeferredPlan} from "@/lib/deferplan";
import {choicesFor} from "@/lib/agentChoice";
import {recovery} from "@/lib/recovery";
import {topSample,veteranReport} from "@/lib/veterans";
import {press} from "@/lib/press";
import {getRedis} from "@/lib/kv";
import type {TransferPlan} from "@/lib/transferplan";
import type {RivalSquad} from "@/lib/rivals";
import type {EliteSnapshot} from "@/lib/elite";
import {getEventLive} from "@/lib/fpl-client";
import {runExternalResearch,readExternalResearch,type ExternalResearchReport} from "@/lib/externalresearch";
import {leagueLens} from "@/lib/leagueLens";
import {corroborated,initiative,landscape,leagueBrief,leagueOptions,projectRunIn} from "@/lib/liveStrategy";
import type {ScoredPlayer} from "@/lib/recommend";
import {validBrief} from "@/lib/weeklyPolicy";
import {articleKey,fingerprint} from "@/lib/liveReview";
import {blindOrder,duelPair} from "@/lib/duel";
import {strategistSystem,liveJudgeSchema,liveJudgeSystem,readLiveJudge,validStrategy,selectionSchema,rosterMenu,lineFor,liveCall,type BlindReport} from "@/lib/duelLive";
import {profile} from "@/lib/football";
type Input={review:(p:TransferPlan,chip:string|undefined,updates:ScoredPlayer[],proof:Proof[])=>{
 safe:boolean;reason:string;delta:number;model:Assessment;challenger:Assessment;plan:TransferPlan;reference:TransferPlan;hold:TransferPlan
};comparedPlans:TransferPlan[];ftRows:object[];recentStarts?:Record<string,{starts:(number|null)[]}>;wc?:TransferPlan;fixtures:FplFixture[];
 expectations:Parameters<typeof projectPlayer>[2];state:SquadState;odds:boolean;event:number; deadline:string; now:number; plan:TransferPlan; hold:TransferPlan;
 captain?:ScoredPlayer; vice?:ScoredPlayer; elite:EliteSnapshot|null; rivals:RivalSquad[];
 news:ExternalResearchReport|null; events:Parameters<typeof learn>[0]; free:number; deferral:DeferredPlan|null;
 freeHitGain?:number;pool:ScoredPlayer[]; previous:number; alternatives:TransferPlan[];
};
const round=(x:number)=>Math.round(x*10)/10;
const name=(p?:ScoredPlayer)=>p?p.element.web_name+" ("+p.team.short_name+")":"—";
const model="gpt-6-luna";
export default async function decideWeekly(i:Input){
 try{
  const {plan:base,hold,previous,now}=i;
  const target=recovery(i.rivals,hold.xi,i.event);
  const tilt=target?.protect?-1:target&&target.pace>=3?1:0;
  const lens=leagueLens(i.rivals,i.event);
  const run=projectRunIn(i.pool,i.event,i.expectations);
  const [group,votes,scores,veterans,sample,last]=await Promise.all([
    firstThousand(previous).catch(()=>null),collect(i.pool,i.fixtures,i.deadline,now).catch(()=>[]),
    learn(i.events).catch(()=>[]),veteranReport(previous).catch(()=>null),topSample(previous).catch(()=>null),
    previous>0?getEventLive(previous).catch(()=>null):null]);
  const ownIds=new Set(hold.squad.map(id));
  const top=summariseElite(previous,group??[]);
  const similar=summariseElite(previous,(group??[]).filter(s=>s.picks.filter(k=>ownIds.has(k)).length>=7));
  const view=new Map(i.pool.map(p=>[id(p),assess(p,votes,scores,i.recentStarts?.[id(p)]?.starts)]));
  const pool=i.pool.map(p=>{
    const v=view.get(id(p))!;
    if(!i.fixtures.length||min(p)>90||(!v.signals.length&&!v.shift&&v.starts.length<3))return p;
    return {...p,expectedPointsNext:v.next,expectedPoints:rnd(p.expectedPoints+v.next-xp(p)),expectedMinutesNext:v.minutes,pStart:v.start};
  });
  const byId=new Map(pool.map(p=>[id(p),p]));
  const adjusted=(p:TransferPlan)=>{
   const squad=p.squad.map(x=>byId.get(id(x))??x);
   const {xi,bench}=formation(squad);
   const window=xi.reduce((a,x)=>a+x.expectedPoints,0);
   const diff=window-p.xiWindowPoints;
   return {...p,squad,xi,bench,xiNextPoints:rnd(xi.reduce((a,x)=>a+xp(x),0)),xiWindowPoints:rnd(window),netValue:rnd(p.netValue+diff),netGainVsHold:rnd(p.netGainVsHold+diff)};
  };
  const neutral=adjusted(hold);
  const correction=neutral.xiWindowPoints-hold.xiWindowPoints;
  neutral.netGainVsHold=0;
  const lab:Context={hold:neutral,pool,state:i.state,event:i.event,tilt,consensus:i.elite?.event===previous?i.elite.cap:{}};
  const core=choicesFor(hold,base,i.alternatives,i.free,i.event);
  const routes=pathways(lab,i.expectations);
  const plans=[...new Set([hold,base,...i.comparedPlans,...core.map(c=>c.plan),...(i.wc?[i.wc]:base.key==="wildcard"?[base]:[])])].map(p=>{
    if(p===hold)return neutral;
    const a=adjusted(p);a.netGainVsHold=rnd(a.netGainVsHold-correction);return a;
  });
  const choices=explore(lab,[...plans,...routes.options,...leagueOptions(lens,lab)],p=>Math.min(1.5,(veterans?.buys[id(p)]??0)*.25+(sample?.own[id(p)]??0)/150));
  if(!choices.length)return null;
  const candidates=[...new Set(choices.map(c=>c.plan))];
  const elite=i.elite?.event===previous?i.elite:null;
  const rivals=i.rivals.filter(r=>!r.isMe).map(r=>({...r,xi:r.projectionXi??(r.temporary?[]:r.xi),
    captainId:r.temporary?null:r.captainId})).filter(r=>r.xi.length===11&&new Set(r.xi).size===11);
  const captainSample=rivals.filter(r=>r.captainId&&r.xi.includes(r.captainId));
  const opponent=rivals.find(r=>r.rank===target?.target);
  const rivalIds=opponent?.projectionXi??(opponent?.temporary?[]:opponent?.xi)??[];
  const pressure=(plan:TransferPlan)=>{
    const common=plan.xi.filter(p=>rivalIds.includes(id(p)));
    const extras=plan.xi.filter(p=>!rivalIds.includes(id(p)));
    const against=pool.filter(p=>rivalIds.includes(id(p))&&!plan.xi.some(x=>id(p)===id(x)));
    if(rivalIds.length!==11||extras.length!==against.length)return null;
    const sum=(ps:ScoredPlayer[])=>ps.reduce((a,x)=>a+xp(x),0);
    return {comuns:common.length,ganhoSemCap:rnd(sum(extras)-sum(against)-plan.hitCost),diferenciais:extras.map(name),riscos:against.map(name)};
  };
  const hours=(Date.parse(i.deadline)-now)/3600000;
  const freshHours=hours<=2?1/3:hours<=12?1:6;
  let latest=i.news;
  if(process.env.VERCEL_ENV==="production"&&(!latest||now-Date.parse(latest.at)>freshHours*3600000)){
    const db=getRedis();
    if(db&&await db.set("weekly:editorial",1,{nx:true,ex:600}).catch(()=>null)){
      await runExternalResearch(freshHours);
      latest=await readExternalResearch()??latest;
    }
  }
  const minutes=new Map(last?.elements.map(e=>[e.id,e.stats.minutes]));
  const covered=new Set([...candidates.flatMap(p=>p.squad),...base.squad,...hold.squad].map(p=>p.element.id));
  const other=i.pool.filter(p=>!covered.has(p.element.id));
  const net=(p:ScoredPlayer)=>p.element.transfers_in_event-p.element.transfers_out_event;

  const players=Array.from(new Map([...candidates.flatMap(p=>p.squad),...base.squad,...hold.squad,
    ...[1,2,3,4].flatMap(pos=>other.filter(p=>p.element.element_type===pos&&min(p)>=50).sort((a,b)=>risk(b,lab).value-risk(a,lab).value).slice(0,4)),
    ...other.slice().sort((a,b)=>net(b)-net(a)).slice(0,3),
    ...other.slice().sort((a,b)=>(elite?.own[b.element.id]??0)-(elite?.own[a.element.id]??0)).slice(0,3)]
    .map(p=>[p.element.id,byId.get(id(p))??p])).values()).map(p=>{
      const e=p.element;
      return {posicao:p.element.element_type,xp5:round(p.expectedPoints),titularidade:view.get(id(p)),topMil:[top.own[id(p)]??0,top.cap[id(p)]??0],semelhantes:[similar.own[id(p)]??0,similar.cap[id(p)]??0],perfil:profile(p),contexto:p.contextForm,fontes:p.breakdown,id:id(p),posto:p.positionShort,preco:p.priceM,venda:i.state.owned.find(o=>o.elementId===id(p))?.sellingPriceM,
        capitania:risk(p,lab),penaltis:e.penalties_order,bolasParadas:e.corners_and_indirect_freekicks_order,
        top10k:sample?{posse:sample.own[id(p)]??0,cap:sample.cap[id(p)]??0}:null,nome:name(p),minJornadaAnteriorProvisorios:minutes.get(e.id),xp:round(p.expectedPointsNext),min:p.expectedMinutesNext==null?null:Math.round(p.expectedMinutesNext),
        adversarios:p.nextOpponents,media:e.points_per_game,saldo:net(p),estado:e.status,
        aviso:e.news?e.news.slice(0,200):undefined,data:e.news_added,
        historico:veterans?{possePct:veterans.summary.own[e.id]??0,capPct:veterans.summary.cap[e.id]??0,
          compras:veterans.buys[e.id]??0,vendas:veterans.sales[e.id]??0}:undefined,
        elitePct:elite?(elite.own[e.id]??0):null,eliteCapPct:elite?(elite.cap[e.id]??0):null,
        onzeLiga:rivals.filter(r=>r.xi.includes(e.id)).length,capLiga:captainSample.filter(r=>r.captainId===e.id).length};
    });
  const articles=(latest?.findings??[]).filter(a=>{
    const age=now-Date.parse(a.publishedAt);
    return age>=0&&age<72*3600000&&/^https:\/\//.test(a.url);
  }).slice(0,24);
  const forecast3=(plan:TransferPlan)=>plan.xi.reduce((n,p)=>n+[0,1,2].filter(j=>j+i.event<=38).reduce((a,j)=>a+projectPlayer(p,i.event+j,i.expectations,i.event),0),0);
  const mid=(p:TransferPlan)=>rnd(forecast3(p)-forecast3(neutral)-p.hitCost);
  const policies=candidates.map(p=>{
    const a=audit(p,neutral);
    return p.key==="wildcard"?null:risk19({gain:a.base,today:p.xiNextPoints-neutral.xiNextPoints-p.hitCost,
      loss:Math.max(0,a.base-a.comprasMenos20),recovery:Math.max(0,a.base-a.vendidosRecuperam),
      free:i.free,moves:p.moves.length,hit:p.hitCost,played:i.event-1,confidence:p.confidence});
  });
  const options=candidates.map((p,j)=>({
    rivalSeRepetirOnze:pressure(p),estrategia:routes.describe(p),stress:audit(p,neutral),wildcard:p.key==="wildcard",ganho3J:mid(p),
    trocas:p.moves.map(m=>[name(m.out),name(m.in)]),onze:p.xi.map(x=>name(x)),banco:p.bench.map(x=>name(x)),
    ganhoAgoraSemCap:round(p.xiNextPoints-neutral.xiNextPoints-p.hitCost),ganhoModelo5J:p.netGainVsHold,
    risco:policies[j],margem5J:policies[j]?.margin??round(p.requiredEdge),saldoM:p.bankAfterM,custoHit:p.hitCost,
    escolhas:choices.filter(c=>c.plan===p).map(c=>({choice:c.id,cap:name(c.captain),vice:name(c.vice)}))
  }));
  const signals=process.env.OPENAI_API_KEY?await press(articles,i.pool,now).catch(()=>[]):[];
  const context=signals.filter(a=>!a.status.startsWith("Referência no título")&&players.some(p=>("id" in a&&a.id?p.id===a.id:p.nome.startsWith(a.name+" (")))).sort((a,b)=>Number(ownIds.has(b.id??0))-Number(ownIds.has(a.id??0))).slice(0,36)
    .map(a=>({ref:articles.findIndex(x=>x.url===a.url)+1,id:a.id,nome:a.name,fonte:a.source,data:a.at,estado:a.status,
      fontes:new Set(signals.filter(x=>x.id===a.id&&x.status===a.status).map(x=>x.source)).size,excerto:a.context}))
    .filter(a=>a.ref>0&&a.id&&Date.parse(a.data)<=now&&now-Date.parse(a.data)<72*3600000);
  const adiar=i.deferral?.deferredMoves.length?{
    livres:i.deferral.freeNextWeek,hipotese:i.deferral.deferredMoves,ganhoAjustado5J:i.deferral.deferredGain,
    incluiBonusTeorico:DEFERRED_INFORMATION_VALUE,semBonus:round(i.deferral.deferredGain-DEFERRED_INFORMATION_VALUE)
  }:null;
  // The analyst never receives the selected plan, its XI, rank, armband,
  // risk verdict, model utility, or the model's comparison with waiting.
  const end=Date.parse(i.deadline),seed="weekly-independent:"+i.event+":"+end;
  const menu=rosterMenu(candidates,seed);
  if(!menu.length)return null;
  const chips=i.state.chips.filter(x=>x.remaining>0).map(x=>x.name).sort();
  const outlook=landscape({...neutral,captain:neutral.xi.slice().sort((a,b)=>xp(b)-xp(a))[0]},run,lens);
  const available=menu.map(({option,plan:p})=>{
    // Neutral XI and captain for each roster. Do not leak which starter
    // or armband the mathematical manager actually selected.
    const {xi,bench}=formation(p.squad);
    const captain=xi.slice().sort((a,b)=>xp(b)-xp(a))[0];
    const indicative={...p,xi,bench,captain,xiWindowPoints:rnd(xi.reduce((n,x)=>n+x.expectedPoints,0))};
    return {...option,estrategia:outlook(indicative),ponte:routes.describe(p).ponte,
      adverso5SemCap:audit(indicative,neutral).conjunto,
      livresDepois:option.wildcard?i.free:Math.min(5,Math.max(0,i.free-p.moves.length)+1)};
  });
  const roster=blindOrder(players,seed,p=>String(p.id)).map(p=>({
    id:p.id,nome:p.nome,posto:p.posicao,preco:p.preco,venda:p.venda,perfil:p.perfil,
    minutos:p.min,anterior:p.minJornadaAnteriorProvisorios,xp:p.xp,xp5:p.xp5,adversarios:p.adversarios,
    futuro:run.points[p.id],proximosRivais:lens?.players[p.id],
    arranques:p.titularidade?.starts,previsoes:p.titularidade?.signals.map(s=>({fonte:s.source,titular:s.xi,nota:s.notes,fiabilidade:s.reliability})),
    conflito:p.titularidade?.conflict,penaltis:p.penaltis,bolasParadas:p.bolasParadas,estado:p.estado,aviso:p.aviso,data:p.data,
    topMil:p.topMil,semelhantes:p.semelhantes,top10k:p.top10k,elite:p.elitePct,capElite:p.eliteCapPct,
    historico:p.historico,onzeLiga:p.onzeLiga,capLiga:p.capLiga
  }));
  const linked=new Set(context.map(c=>c.ref));
  const evidenceArticles=articles.map((a,j)=>({a,j})).filter(({j})=>linked.has(j+1))
    .sort((a,b)=>articleKey(a.a).localeCompare(articleKey(b.a)));
  const editorial=context.map(c=>({...c,ref:evidenceArticles.findIndex(x=>x.j+1===c.ref)+1}));
  const facts={jornada:i.event,fecho:i.deadline,livres:i.free,orcamento:i.state.bankM,plantel:[...ownIds].sort((a,b)=>a-b),chips,
    plantelDe:i.state.fromEvent,aposFreeHit:i.state.fromEvent!==previous,vendaEstimada:i.state.sellingPriceIsEstimated,
    fontesDeOnzes:[...new Set(votes.map(v=>v.source))].map(source=>{
      const sample=scores.filter(s=>s.source===source);
      return {source,previsoesAvaliadas:sample.reduce((n,s)=>n+s.n,0),acertos:sample.reduce((n,s)=>n+s.correct,0)};
    }),
    expiram:i.event<=19?19:38,postura:tilt,recuperacao:target?{posicao:target.rank,alvo:target.target,diferenca:target.gap}:null,
    ligaPrivada:leagueBrief(lens),adiar,postos:"1 GR, 2 DEF, 3 MID, 4 FWD",amostra:{jornada:previous,elite:elite?.managers??0,liga:rivals.length,capLiga:captainSample.length,
      topMil:top.managers,semelhantes:similar.managers,top10k:sample?.managers??0,historicos:veterans?.summary.managers??0},
    noticias:editorial,titulos:evidenceArticles.map(({a},n)=>[n+1,a.source,a.publishedAt,a.title.slice(0,170)])};
  const data={...facts,opcoes:available,jogadores:roster};
  const signature=fingerprint([model,facts,available,evidenceArticles.map(x=>articleKey(x.a)),
    roster]);
  const result=await liveCall({role:"analyst",end,event:i.event,signature,system:strategistSystem,data,
    schema:selectionSchema(menu,chips),read:(value):BlindReport|null=>{
      const v=value as BlindReport;
      const brief=validBrief(v,evidenceArticles.length,available.map(o=>o.choice));
      if(!brief||!validStrategy(v,editorial)||!Array.isArray(v.bench)||!Array.isArray(v.swaps)||
        v.swaps.some(x=>!x||!roster.some(p=>p.id===x.buy))||
        !["auto","esperar",...chips].includes(v.chip)||!lineFor(lab,menu,v))return null;
      return {...v,...brief};
    }}).catch(()=>"Analista indisponível · modelo ativo");
  const answer=typeof result==="string"?null:result.answer;
  const chosen=menu.find(x=>x.option.choice===answer?.choice);
  const candidate=answer&&Date.now()<end?lineFor(lab,menu,answer):undefined;
  const cited=answer?.refs.map(n=>evidenceArticles[n-1].j+1)??[];
  const proof:Proof[]=[];
  for(const p of i.pool){
    const v=view.get(id(p));
    if(!v||v.conflict||min(p)>90)continue;
    const delta=rnd(v.next-xp(p));
    if(Math.abs(delta)<.1)continue;
    const source=corroborated(id(p),delta,v.signals,v.conflict,editorial,answer?.minutes??[],now);
    if(source)proof.push({id:id(p),source:p.element.web_name+" · "+source,delta});
  }
  const review=candidate&&answer?i.review(candidate.plan,answer.chip,pool,proof):undefined;
  const checked=landscape(review?.hold??hold,run,lens);
  const present=(p:TransferPlan,r:Assessment)=>({
    estrategia:checked(p,r.chip),stress:audit(p,review?.hold??hold).conjunto,ponte:routes.describe(p).ponte,
    xi:p.xi.map(id).sort((a,b)=>a-b),banco:p.bench.map(id),capitao:p.captain?.element.id,vice:p.viceCaptain?.element.id,
    chip:r.chip,trocas:p.moves.map(m=>[id(m.out),id(m.in)]).sort((a,b)=>a[0]-b[0]),custo:p.hitCost,
    saldo:p.bankAfterM,livresDepois:p.key==="wildcard"||r.chip==="freehit"?i.free:Math.min(5,Math.max(0,i.free-p.moves.length)+1),
    ganhoHojeComCapSemChip:r.today,ganho5SemCap:r.gain,adverso:r.downside,media:r.scenario?.expected,reserva:r.scenario?.reserve
  });
  const pair=review&&review.safe?duelPair(present(review.reference,review.model),present(review.plan,review.challenger),i.event,0,"live-fpl-2026"):null;
  const involved=new Set(pair?[...pair.A.xi,...pair.B.xi,...pair.A.banco,...pair.B.banco,...ownIds]:[]);
  const verifiedPoints=new Set(proof.map(p=>p.id));
  const rawPlayers=new Map(i.pool.map(p=>[id(p),p]));
  const hearing=pair?{...facts,propostas:{A:pair.A,B:pair.B},jogadores:roster.filter(p=>involved.has(p.id)).map(p=>{
    const base=rawPlayers.get(p.id);
    if(verifiedPoints.has(p.id)||!base)return p;
    return {...p,xp:round(xp(base)),minutos:Math.round(min(base)),hipoteseMinutos:p.minutos};
  }),
    ajustesValidados:proof.filter(p=>involved.has(p.id)),
    nota:"ganho5SemCap fixa o onze e exclui capitão e chip. Prioriza os horizontes com onze refeito e testa a robustez se o vendido recuperar. Os ajustes validados já estão nas duas propostas. As restantes projeções de minutos são hipóteses. Se os plantéis forem iguais, as diferenças de onze só contam agora."}:null;
  const judge=hearing?await liveCall({role:"judge",end,event:i.event,signature:fingerprint(hearing),system:liveJudgeSystem,
    data:hearing,schema:liveJudgeSchema,read:readLiveJudge}).catch(()=>"Árbitro indisponível"):null;
  const vote=judge&&typeof judge!=="string"&&Date.now()<end?judge.answer:null;
  const same=!!pair&&pair.A.chip===pair.B.chip&&pair.A.capitao===pair.B.capitao&&pair.A.vice===pair.B.vice&&
    pair.A.xi.join()===pair.B.xi.join()&&pair.A.banco.join()===pair.B.banco.join();
  const tie=pair&&review&&!same&&vote?.margem==="curta"&&vote.side!==pair.analystSide
    ? initiative(pair[pair.analystSide].estrategia,pair[vote.side].estrategia,review.plan,review.reference,proof,
        pair.A.chip===pair.B.chip&&pair.A.chip===null):"";
  const accepted=!!(pair&&vote&&(vote.side===pair.analystSide||tie)&&!same);
  const winner=same&&vote?"Consenso":accepted?"Analista independente":"Modelo matemático";
  const reason=vote?winner+" · "+(tie?"Desempate. "+tie:vote.reason):typeof judge==="string"?judge+" · prevalece o modelo.":review?.reason||"Proposta inválida. Prevalece o modelo.";
  const gate=review?{accept:accepted,reason,delta:review.delta,source:winner,model:review.model,challenger:review.challenger}:undefined;
  const selected=candidate&&accepted&&review?.plan.captain&&review.plan.viceCaptain?
     {...candidate,plan:review.plan,captain:review.plan.captain,vice:review.plan.viceCaptain}:undefined;
  const plan=selected?.plan??base;
  const captain=selected?.captain??i.captain;
  const armband=selected?[selected.captain,selected.vice].map((p,n)=>
    (n?"Vice":"Capitão")+" · "+name(p)+" · "+p.expectedPointsNext.toFixed(1).replace(".",",")+" pts previstos"
  ).join(" | "):undefined;
  const cap=players.find(p=>p.nome===name(captain));
  const checkedHold=selected&&review?review.hold:hold;
  const finalChip=(selected?review?.challenger.chip:review?.model.chip)??null;
  const finalOutlook=landscape(checkedHold,run,lens)(plan,finalChip);
  const reserves=benchImpact(plan,checkedHold,i.state,run,finalChip);
  const projectedFree=Math.min(5,Math.max(0,i.free-plan.moves.length)+1);
  const gain=round(plan.xiNextPoints-checkedHold.xiNextPoints-plan.hitCost);
  const links=articles.filter(a=>[...candidates.flatMap(p=>p.squad),...base.squad,...hold.squad].some(p=>{
    return signals.some(s=>s.url===a.url&&"id" in s&&s.id===id(p)&&!s.status.startsWith("Referência no título"));
  })).slice(0,3);
  const match=pressure(plan);
  const chosenPath=routes.describe(plan).ponte;
  const auditResult=audit(plan,checkedHold);
  const disputes=plan.moves.filter(m=>view.get(id(m.in))?.conflict||view.get(id(m.out))?.conflict);
  const priority=new Set([...plan.moves.flatMap(m=>[id(m.in),id(m.out)]),...plan.xi.map(id)]);
  const coverage=players.filter(p=>priority.has(p.id)&&p.titularidade?.signals.length).length;
  const proposedChip=answer?.chip;
  const chipNames:Record<string,string>={auto:"automático",esperar:"guardar",bboost:"Bench Boost",freehit:"Free Hit","3xc":"Triplo capitão",wildcard:"Wildcard"};
  const show=(p:TransferPlan,chip?:string|null)=><>
    <p>{p.moves.map(m=>name(m.out)+" → "+name(m.in)).join(" · ")||"Manter o plantel"} · C {name(p.captain)} · V {name(p.viceCaptain)} · {chipNames[chip??""]??"Sem chip"}</p>
    <details className="text-xs"><summary className="cursor-pointer">Onze e banco</summary><p>{p.xi.map(name).join(" · ")}</p><p>Banco · {p.bench.map(name).join(" · ")}</p></details>
  </>;
  const agentPanel=<div className="space-y-3 border-b border-border pb-3" data-agent-outcome={vote?winner:"Sem arbitragem"}>
   <div><b className="text-xs text-text-muted">1 · Modelo matemático</b>{show(base,review?.model.chip)}</div>
   {answer&&<div><b className="text-xs text-accent">2 · Analista independente</b>
    {candidate?show(candidate.plan,review?.challenger.chip):<p>Não foi possível validar o plantel ou a formação. {chosen?.plan.moves.map(m=>name(m.out)+" → "+name(m.in)).join(" · ")}</p>}
    <p className="mt-1">{answer.reason}</p>
    {!!reserves.length&&<p className="mt-1 text-xs text-text-muted">O analista partiu de um onze provisório. Os ganhos com os titulares escolhidos aparecem no plano final.</p>}
    <p className="mt-2 text-xs"><b>Próximas jornadas · </b>{answer.roadmap}</p>
    {lens&&<p className="mt-1 text-xs"><b>Liga privada · </b>{answer.league}</p>}
    <details className="text-xs"><summary className="cursor-pointer">Capitão, riscos e notícias a acompanhar</summary>
      <p>{answer.armband}</p><p>{answer.risk}</p><p>{answer.check}</p>
      {cited.map(n=><a key={n} className="block underline" href={articles[n-1].url} target="_blank" rel="noopener noreferrer">{articles[n-1].source} · {articles[n-1].title}</a>)}
    </details></div>}
   {answer&&<div><b className="text-xs text-accent">3 · Arbitragem anónima</b>
    <p>{reason}</p>{vote&&<p className="mt-1 text-xs"><b>{tie?"O árbitro preferia o modelo por margem curta · ":"Contraponto · "}</b>{tie?vote.reason:vote.counterargument}</p>}
    <p className="text-xs text-text-muted">O analista não recebeu a escolha do modelo. O árbitro compara as opções sem indicação de autoria.</p>
   </div>}
  </div>;
  const panel=<section data-weekly-reviewed={vote?"yes":"no"} data-duel={vote?"complete":"fallback"} data-weekly-cache={typeof result==="string"?"none":result.reused?"hit":"miss"} className="my-4 space-y-3 rounded-xl border border-accent/40 bg-surface-2 p-4 text-sm leading-relaxed">
    <div className="flex flex-wrap justify-between gap-2 text-xs text-text-muted">
      <strong className="text-accent">{vote?winner.toUpperCase():"MODELO"} · J{i.event}</strong>
      {typeof result==="string"?result:"GPT-6 Luna · "+new Date(result.at).toLocaleString("pt-PT",{timeZone:"Europe/Lisbon",dateStyle:"short",timeStyle:"short"})+(result.reused&&judge&&typeof judge!=="string"&&judge.reused?" · análise guardada":"")}
    </div>
    {agentPanel}
    {vote&&<div className="space-y-1 text-xs" data-strategy="live">
      <p><b>Plano final face a manter</b> · {finalOutlook.horizontes.map(h=>h.jornadas+" J "+(h.ganho>0?"+":"")+h.ganho.toLocaleString("pt-PT",{maximumFractionDigits:1})+" pts").join(" · ")}</p>
      <p className="text-text-muted">Estimativas acumuladas com capitão e penalizações, sem chip. A partir da próxima jornada, voltamos a escolher o onze e o capitão do mesmo plantel.</p>
      {lens?<p><b>Liga privada</b> · {lens.rank}.º lugar · {lens.gap>0?"Faltam "+lens.gap+" pts para o "+lens.targetRank+".º":lens.gap<0?"Vantagem de "+(-lens.gap)+" pts":"Em igualdade pontual"} · {lens.remaining} jornadas por jogar.
        {" "}Em média, {finalOutlook.liga.sharedXI?.toLocaleString("pt-PT",{maximumFractionDigits:1})} titulares em comum com {lens.sample} {lens.sample===1?"rival":"rivais"}.
        {finalOutlook.liga.captainPct!==null&&<> {finalOutlook.liga.captainPct.toLocaleString("pt-PT")}% deram a braçadeira a {name(captain)} na J{previous} ({lens.captainSample} observações).</>}
        {lens.restored>0&&<> Nos Free Hits, contamos o último onze permanente e excluímos a braçadeira.</>}
      </p>:<p>Sem dados suficientes para avaliar os rivais próximos.</p>}
      {proof.some(p=>involved.has(p.id))&&<p>Ajustes de projeção usados na comparação · {proof.filter(p=>involved.has(p.id)).map(p=>p.source+" ("+(p.delta>0?"+":"")+p.delta+" pts)").join(" / ")}</p>}
    </div>}
    <p className="font-semibold">{gate?.model.chip==="freehit"?"Base antes do Free Hit":"Plano validado"} · {plan.key==="wildcard"?"Wildcard · ":""}{plan.moves.map(m=>m.out.element.web_name+" → "+m.in.element.web_name).join(" · ")||"Manter o plantel"} · C {name(captain)}</p>
    {reserves.map(b=>{
      const options=b.alternative?[b.alternative,...(b.other??[])]:[];
      return <div key={b.id} data-bench-impact={b.id} className="space-y-2 rounded-lg border border-border bg-surface p-3 text-xs leading-relaxed">
        <p className="text-sm font-bold">Porquê comprar {b.player} para o banco?</p>
        <p>Na J{i.event} só soma pontos se entrar por substituição automática.
          {" "}{b.projected?b.starts.length?
            "Nas próximas jornadas, a projeção coloca "+b.player+" no teu onze em "+b.starts.map(g=>"J"+g).join(", ")+"."
            :"A projeção mantém este reforço no banco até à J"+(i.event+run.steps)+"."
            :"Ainda não há projeções suficientes para saber quando entraria no onze."}</p>
        {!options.length&&<p>Não encontrei uma alternativa válida com menos uma troca e o mesmo onze.</p>}
        {options.map(alt=><div key={alt.keepId} className="space-y-1">
          <p><b>Se mantiveres {alt.keep}</b> · mesmo onze e capitão · saldo estimado £{alt.bank.toFixed(1).replace(".",",")} M
            {i.event<38&&" · "+alt.freeNext+" livres na J"+(i.event+1)+" em vez de "+projectedFree}
            {alt.hit<plan.hitCost&&" · poupas "+(plan.hitCost-alt.hit)+" pontos em penalizações"}</p>
          <p className="tabular-nums">Comprar {b.player} face a manter {alt.keep} durante todo o período · {alt.horizons.map(h=>h.jornadas+" J "+(h.ganho>0?"+":"")+h.ganho.toLocaleString("pt-PT",{maximumFractionDigits:2})+" pts").join(" · ")}</p>
        </div>)}
        {!!options.length&&i.event<38&&<p className="text-text-muted">Se comprares {b.player} na J{i.event+1} a tempo e sem penalização, com as mesmas outras escolhas, ficas com o mesmo plantel daí em diante. Até lá, os preços e a disponibilidade podem mudar.</p>}
      </div>;
    })}
    {selected&&chosenPath&&<p>J{i.event+1} · {chosenPath.next} · saldo previsto £{chosenPath.cash} M a preços de hoje.</p>}
    {selected&&plan.moves.length>0&&auditResult.fragil&&<p>Margem frágil · se os reforços renderem menos 20% e quem sai recuperar minutos, o ganho em cinco jornadas pode cair para {auditResult.conjunto} pts.</p>}
    {disputes.length>0&&<p>Antes de trocar, confirma os minutos de {disputes.flatMap(m=>[m.in,m.out]).filter(p=>view.get(id(p))?.conflict).map(name).join(", ")}. As fontes discordam.</p>}
    <details className="text-xs"><summary className="cursor-pointer">Titularidade · {votes.length} onzes validados · {players.filter(p=>p.titularidade?.conflict).length} divergências</summary>
      <p>Projeções externas para {coverage} de {priority.size} jogadores do onze e das trocas. Estimativas aproximadas, até 99% antes da confirmação oficial. Só comparamos previsões completas para o adversário desta jornada. Sem previsão não significa suplente.</p>
      {players.filter(p=>ownIds.has(p.id)||plan.squad.some(x=>id(x)===p.id)).map(p=><div key={p.id} className="py-2 border-b border-border"><b>{p.nome}</b> · {Math.min(99,Math.round(100*(p.titularidade?.start??0)))}% a titular · {p.titularidade?.minutes} min
        {p.titularidade?.signals.map(s=><a key={s.url} className="block underline" href={s.url}>{s.source} · {s.xi?"prevê titular":"fora do onze previsto"}</a>)}
        {!p.titularidade?.signals.length&&<p>Sem onze externo validado</p>}
        {!!p.titularidade?.starts.length&&<p>Últimas jornadas · {p.titularidade.starts.map(x=>x===1?"titular":x===0?"não titular":"?").join(" / ")}</p>}
        {p.titularidade?.conflict&&<p className="font-semibold">Previsões contraditórias · peso reduzido</p>}
        {p.aviso&&<p>FPL · {p.aviso}</p>}</div>)}
      {match&&<p>Se o rival na posição {opponent?.rank} repetir o onze, tens {match.comuns} jogadores em comum. Diferencial estimado sem capitães · {match.ganhoSemCap} pts. Riscos · {match.riscos.join(", ")||"sem diferenças"}.</p>}
      <p>Amostra top 1000 · {top.managers} equipas, {similar.managers} com pelo menos sete jogadores em comum.</p>
    </details>
    {context.length>0&&<details className="text-xs"><summary>Imprensa · {context.length} indícios individuais</summary>
      {context.map((a,j)=><p key={j} className="my-2">{a.nome} · {a.estado} · <a href={articles[a.ref-1].url} className="underline">{articles[a.ref-1].source} · {articles[a.ref-1].publishedAt.slice(0,10)}</a></p>)}
    </details>}
    {plan.moves.length>0&&<p>Onze vs. manter · <b>{gain>0?"+":""}{gain.toFixed(1)} pts nesta jornada</b> após penalizações, sem braçadeira nem chips.</p>}
    {plan.moves.length>0&&Math.abs(plan.netGainVsHold-plan.requiredEdge)<0.5&&<p className="text-xs">Decisão apertada · ganho estimado de {plan.netGainVsHold.toFixed(1)} pts em cinco jornadas para um limiar de {plan.requiredEdge.toFixed(1)} pts.</p>}
    {cap&&<p><b>{cap.nome}</b> · J{previous} · {captainSample.length?cap.capLiga+" de "+captainSample.length+" rivais deram-lhe a braçadeira":"sem dados da liga"}{elite?" · "+cap.eliteCapPct+"% de capitães na elite":""}</p>}
    <details className="text-xs"><summary className="cursor-pointer">Perfis de capitão · {tilt===1?"recuperar":tilt===-1?"proteger":"equilíbrio"}</summary>
      {plan.xi.slice().sort((a,b)=>risk(b,lab).value-risk(a,lab).value).map(p=><p key={id(p)}>{name(p)} · {Math.round(min(p))} min · ≥10 pts {Math.round(100*risk(p,lab).haul)}% · ≥2 golos {Math.round(100*risk(p,lab).multi)}%</p>)}
      <p>Estimativas aproximadas. Histórico consistente {veterans?.summary.managers??0} · amostra do top 10 mil {sample?.managers??0} · odds {i.odds?"disponíveis":"indisponíveis"} · fontes consultadas {latest?.sourcesChecked?.join(", ")||"sem dados"}.</p>
    </details>
    {answer&&<>
      {plan.moves.length>0&&<p className="text-xs">Onze face a manter · 1 J {gain} · 3 J {mid(plan)} · 5 J {rnd(plan.xiWindowPoints-checkedHold.xiWindowPoints-plan.hitCost)} pts. Calendário previsto, sem capitão.</p>}
      {adiar&&<p className="text-xs text-text-muted">Se esperares, terás até {adiar.livres} transferências livres. A simulação de adiar vale {adiar.ganhoAjustado5J} pts, dos quais {adiar.incluiBonusTeorico} são um bónus teórico por ter mais informação. Sem esse bónus, vale {adiar.semBonus} pts.</p>}
      <details><summary className="cursor-pointer">Comparar os {options.length} planos avaliados</summary>
        {options.map((o,n)=><p key={n} className="my-2 text-xs">
          {!answer.swaps.length&&candidates[n]===chosen?.plan?"Base da proposta da IA · ":""}{o.trocas.map(t=>t.join(" → ")).join(", ")||"Manter"} · J{i.event} {o.ganhoAgoraSemCap} pts sem capitão · 5 jornadas {o.ganhoModelo5J} pts · margem {o.margem5J} pts · horizontes {o.estrategia.horizontes.join("/")} J com onze refeito · {o.estrategia.ganhos.join(" / ")} pts · cenário adverso {o.stress.conjunto} pts
        </p>)}
        {adiar&&<p className="text-xs">Hipótese para a próxima jornada · {adiar.hipotese.join(", ")} · preços e projeções de hoje</p>}
      </details>
    </>}
    <div className="space-y-2 border-t border-border pt-3">
      <strong>O que pode mudar o plano</strong>
      {plan.moves.map(m=>{
        const a=players.find(p=>p.nome===name(m.out)),b=players.find(p=>p.nome===name(m.in));
        if(!a||!b)return null;
        const against=a.saldo>0&&b.saldo<0;
        const gap=(a.min??0)-(a.minJornadaAnteriorProvisorios??a.min??0);
        return <div key={m.in.element.id} className="text-xs leading-relaxed">
          <b>{a.nome} → {b.nome}</b> · {a.xp} → {b.xp} xP · {b.onzeLiga}/{rivals.length} onzes da liga · {b.elitePct??"—"}% na elite
          <p>Minutos na J{previous} (provisórios) → previsão J{i.event} · {m.out.element.web_name} {a.minJornadaAnteriorProvisorios??"—"} → {a.min??"—"} · {m.in.element.web_name} {b.minJornadaAnteriorProvisorios??"—"} → {b.min??"—"}</p>
          {against&&<p className="text-warn">Contra o mercado · saldo de {a.saldo.toLocaleString("pt-PT")} para {m.out.element.web_name} e {b.saldo.toLocaleString("pt-PT")} para {m.in.element.web_name}. Confirma a titularidade antes da troca.</p>}
          {gap<=-30&&<p className="text-warn">A venda depende de uma quebra de minutos prevista. Verifica se há indícios de rotação.</p>}
          {(a.aviso||b.aviso)&&<p>FPL · {[a,b].filter(p=>p.aviso).map(p=>p.nome+" "+p.aviso).join(" · ")}</p>}
        </div>;
      })}
      {links.length>0&&<p className="text-xs text-text-muted">Leituras por nome · confirma a identidade e o contexto</p>}
      {links.map(a=><a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer" className="block text-xs text-accent underline">{a.publishedAt.slice(5,10)} · {a.source} · {a.title}</a>)}
    </div>
    <details><summary className="cursor-pointer text-xs">Dados da J{previous} · {rivals.length} rivais · {elite?.managers??0} da elite · {articles.length} títulos nas últimas 72 h</summary>
      <p className="my-2 text-xs">Escolhas já públicas. O saldo de compras é global e refere-se à J{i.event}. As trocas privadas ainda não estão refletidas.</p>
      {players.map(p=><div key={p.nome} className="border-t border-border py-2 text-xs">{p.nome} · {p.xp} xP · {p.min??"—"} min previstos · saldo {p.saldo} · onze da liga {p.onzeLiga}/{rivals.length} · elite {p.elitePct??"—"}%{p.aviso?" · FPL · "+p.aviso:""}</div>)}
    </details>
  </section>;
  const askPool=selected?i.pool.map(p=>verifiedPoints.has(id(p))?byId.get(id(p))??p:p):i.pool;
  return {panel,selected,gate,checkedHold,run,askPool,askEvidence:{views:Object.fromEntries(view),press:signals,top,similar},archive:{gate,proof,tie,model,system:strategistSystem,data,answer,proposedChip,
    hearing,vote,analystSide:pair?.analystSide,judgeAt:judge&&typeof judge!=="string"?judge.at:null,sourceTimes:votes.map(x=>[x.source,x.team,x.at]),
    choice:answer?.choice,generatedAt:typeof result==="string"?null:result.at},chip:proposedChip,
    tokens:(typeof result==="string"?0:result.tokens)+(judge&&typeof judge!=="string"?judge.tokens:0),
    status:typeof result==="string"?result:reason,reason:selected?(tie||vote?.reason):undefined,armband,sources:articles.map(a=>[a.url,a.publishedAt])};
 }catch{return null}
}
