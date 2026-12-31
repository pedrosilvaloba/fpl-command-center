import {getRedis} from "@/lib/kv";
import {getEventLive} from "@/lib/fpl-client";
import {simulateLineup,type SimulatedPlayer} from "@/lib/lineupsettlement";

type Line=Omit<Parameters<typeof simulateLineup>[0],"players">;
type Saved={event:number;at:number;choice:string;plan:Line;hold:Line;agent:Line};
type Score={event:number;agent:number;model:number;hold:number};
export default async function WeeklyAudit({events,positions}:{
 events:{id:number;finished:boolean;deadline_time:string}[];positions:Map<number,number>
}){
 try{
  const redis=getRedis();
  if(!redis)return null;
  const keys=events.map(e=>"weekly:lead-freeze:"+e.deadline_time);
  if(!keys.length)return null;
  const saved=await redis.mget<(Saved|null)[]>(...keys);
  const rows:Score[]=[];
  let pending=0;
  for(const [index,s] of saved.entries()){
    if(!s||s.at>=Date.parse(events[index].deadline_time)||s.event!==events[index].id)continue;
    if(!events[index].finished){pending++;continue}
    const key=keys[index]+":score";
    const previous=await redis.get<Score>(key);
    if(previous){rows.push(previous);continue}
    const live=await getEventLive(s.event);
    const players=new Map<number,SimulatedPlayer>();
    for(const e of live.elements){
      const position=positions.get(e.id);
      if(position&&position<=4) players.set(e.id,{id:e.id,position:position as SimulatedPlayer["position"],
        points:Number(e.stats.total_points),minutes:Number(e.stats.minutes)});
    }
    const a=simulateLineup({...s.plan,players}),b=simulateLineup({...s.hold,players});
    const agent=simulateLineup({...s.agent,players});
    if(!a.reliable||!b.reliable||!agent.reliable){pending++;continue}
    const result={event:s.event,agent:agent.points,model:a.points,hold:b.points};
    await redis.set(key,result,{ex:31536000});
    rows.push(result);
  }
  return <section className="space-y-2 rounded-xl border border-border p-4 text-sm">
    <strong>O analista IA melhorou as decisões?</strong>
    <p>{rows.length} jornadas avaliadas · {pending} por apurar</p>
    {rows.length>0&&<p>IA vs. modelo · {rows.reduce((n,r)=>n+r.agent-r.model,0)} pts. IA vs. manter · {rows.reduce((n,r)=>n+r.agent-r.hold,0)} pts.</p>}
    {rows.map(r=><p key={r.event}>J{r.event} · IA {r.agent} · Modelo {r.model} · Manter {r.hold}</p>)}
    <p className="text-xs text-text-muted">Primeira decisão da IA guardada antes do fecho, incluindo a escolha do capitão. Simulação de uma jornada com capitão, substituições e penalizações, sem chips nos três cenários. Exclui Wildcard e Free Hit. A análise mais recente pode já ter mudado.</p>
  </section>;
 }catch{return <p>A avaliação da IA está temporariamente indisponível.</p>}
}
