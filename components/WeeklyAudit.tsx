import {getRedis} from "@/lib/kv";
import {getEventLive} from "@/lib/fpl-client";
import {simulateLineup,type SimulatedPlayer} from "@/lib/lineupsettlement";

type Line=Omit<Parameters<typeof simulateLineup>[0],"players">;
type Saved={version?:number;inputs?:string;event:number;at:number;choice:string;plan:Line;hold:Line;agent:Line};
type Score={used:boolean;event:number;agent:number;model:number;hold:number};
export default async function WeeklyAudit({events,positions}:{
 events:{id:number;finished:boolean;deadline_time:string}[];positions:Map<number,number>
}){
 try{
  const redis=getRedis();
  if(!redis)return null;
  const keys=events.map(e=>"weekly:v6:"+e.deadline_time);
  if(!keys.length)return null;
  const saved=await redis.mget<(Saved|null)[]>(...keys);
  const rows:Score[]=[];
  let pending=0;
  const frozen=saved.filter((x):x is Saved=>x!=null&&x.version===7);
  const same=(a:Line,b:Line)=>a.chip===b.chip&&a.hitCost===b.hitCost&&a.captain===b.captain&&a.vice===b.vice&&a.bench.join()===b.bench.join()&&[...a.xi].sort().join()===[...b.xi].sort().join();
  for(const [index,s] of saved.entries()){
    if(!s||s.version!==7||s.at>=Date.parse(events[index].deadline_time)||s.event!==events[index].id)continue;
    if(!events[index].finished){pending++;continue}
    const key=keys[index]+":score7";
    const previous=await redis.get<Score>(key);
    if(previous){rows.push(previous);continue}
    const live=await getEventLive(s.event);
    const players=new Map<number,SimulatedPlayer>();
    for(const e of live.elements){
      const position=positions.get(e.id);
      if(position&&position<=4) players.set(e.id,{id:e.id,position:position as SimulatedPlayer["position"],
        points:Number(e.stats.total_points),card:!!(e.stats.yellow_cards||e.stats.red_cards),minutes:Number(e.stats.minutes)});
    }
    const a=simulateLineup({...s.plan,players}),b=simulateLineup({...s.hold,players});
    const agent=simulateLineup({...s.agent,players});
    if(!a.reliable||!b.reliable||!agent.reliable){pending++;continue}
    const result={used:s.choice==="IA",event:s.event,agent:agent.points,model:a.points,hold:b.points};
    await redis.set(key,result,{ex:31536000});
    rows.push(result);
  }
  const paired=rows.filter(x=>x.used);
  return <section className="space-y-2 rounded-xl border border-border p-4 text-sm">
    <strong>Plano semanal · comparação com manter</strong>
    <p>Com IA · {frozen.filter(x=>x.choice==="IA").length}/{frozen.length} registos · restantes pelo modelo</p>
    <p>Dados do agente arquivados em {frozen.filter(x=>x.inputs).length} jornadas · Plano alterado pela IA em {frozen.filter(x=>x.choice==="IA"&&!same(x.agent,x.plan)).length}.</p>
    {paired.length>0&&<p>Jornadas com IA · {paired.length} · saldo face ao modelo {paired.reduce((n,r)=>n+r.agent-r.model,0)} pts · {paired.filter(x=>x.agent>x.model).length} vitórias · {paired.filter(x=>x.agent===x.model).length} empates · {paired.filter(x=>x.agent<x.model).length} derrotas</p>}
    <p>{rows.length} jornadas avaliadas · {pending} por apurar</p>
    {rows.length>0&&<p>Serviço vs. modelo base · {rows.reduce((n,r)=>n+r.agent-r.model,0)} pts. Serviço vs. manter · {rows.reduce((n,r)=>n+r.agent-r.hold,0)} pts.</p>}
    {rows.map(r=><p key={r.event}>J{r.event} · Plano {r.agent} · Modelo {r.model} · Manter {r.hold}</p>)}
    <p className="text-xs text-text-muted">Última decisão registada antes do prazo, com chip e custos. Desde a versão 7, os dois planos usam o mesmo calendário e incluem o chip escolhido. A outra referência mantém a equipa sem chip. O saldo inclui o efeito dos chips.</p>
  </section>;
 }catch{return <p>A avaliação da IA está temporariamente indisponível.</p>}
}
