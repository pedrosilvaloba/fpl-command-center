import {getRedis} from "./kv";
import {getEventLive} from "./fpl-client";
import type {FplBootstrap} from "./types";
import {evidence} from "./roleEvidence";
export async function recentRoles(b:FplBootstrap,g:number){
 const events=b.events.filter(e=>e.finished&&e.id<g).map(e=>e.id).sort((a,b)=>a-b).slice(-6);
 const db=getRedis();
 type Result=Record<string,ReturnType<typeof evidence>>;
 if(!db||!events.length)return {} as Result;
 const key="role:v1:"+b.events[0].deadline_time+":"+events.join(".");
 const hit=await db.get<Result>(key);if(hit)return hit;
 const live=await Promise.all(events.map(async n=>new Map((await getEventLive(n)).elements.map(p=>[p.id,p.stats]))));
 const by:Result={};
 for(const p of b.elements){
  const games=live.flatMap(w=>{const stats=w.get(p.id);return stats?[{...stats,minutes:stats.minutes}]:[]});
  if(games.some(x=>x.minutes>0))by[p.id]=evidence(games,p.element_type);
 }
 if(Object.keys(by).length)await db.set(key,by,{ex:21600});
 return by;
}
