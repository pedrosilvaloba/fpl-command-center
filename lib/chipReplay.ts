import {allocate} from "./chipChoice";
import {getRedis} from "./kv";
import {replayCore,resultKey,type Outcome} from "./replay";
import type {Row} from "./third";
import {refine} from "./strategy26";
import {projectChipsByEvent} from "./chipschedule";
import {buildFixtureExpectations} from "./matchmodel";
import {computeDynamicTeamFactors} from "./teamrating";
import {simulateLineup} from "./lineupsettlement";
import {getEventLive} from "./fpl-client";
type Check={chip:string;reserved:string;points:number;gain:number;bench:number;triple:number;forecasts:number[][]};
export async function replayExpiry(rows:Row[],closed:boolean){
 const db=getRedis(),last=rows[17]?.managed,before=rows[16];
 if(!db||!before||!last||last.chip||before.next.used.length!==2||!["wildcard","freehit"].every(k=>before.next.used.includes(k)))return null;
 const key="replay26:18:closing:v7:"+Number(closed);
 const saved=await db.get<Check>(key);if(saved)return saved;
 if(!await db.set(key+":lock",1,{nx:true,ex:90}))return null;
 try{
 const old=await db.get<Outcome>(resultKey(18));
 const c=await replayCore.context(18);
 if(!old||c.prior!==old.prior||c.arch!==old.arch||!c.boot.events[0].deadline_time.startsWith("2026"))return null;
 const forecast=(k:number)=>{
  const p=c.by.get(k)!;
  const e=before.stats[p.element.element_type];
  const factor=e.n<300?1:Math.max(.9,Math.min(1.1,(e.points+1800)/(e.expected+1800)));
  return refine(p,18,(c.hist.get(k)??[]).map(r=>r.minutes??0),c.table,c.fx,factor);
 };
 const line=last.line;
 const expectations=buildFixtureExpectations(c.boot.teams,c.fx,null,computeDynamicTeamFactors(c.boot.teams,c.fx));
 const weeks=projectChipsByEvent(line.xi.map(forecast),line.bench.map(forecast),expectations,18,2,forecast(line.captain));
 const choice=allocate(18,["bboost","3xc"],weeks,[{chip:"bboost",now:weeks[0].benchBoost,later:weeks[1].benchBoost},{chip:"3xc",now:weeks[0].tripleCaptain,later:weeks[1].tripleCaptain}]);
 if(!choice.today||choice.tail.length!==1)return null;
 // Only after choosing the chip, settle against the archived or closed match.
 if(closed){
  const final=await getEventLive(18);
  for(const x of final.elements){
   const p=c.players.get(x.id);
   if(p)Object.assign(p,{points:x.stats.total_points,minutes:x.stats.minutes,card:!!(x.stats.yellow_cards||x.stats.red_cards)});
  }
 }
 const score=(chip:string)=>{
  const result=simulateLineup({...line,chip,players:c.players,hitCost:last.hit});
  if(!result.reliable)throw Error("unsettled");
  return result.points;
 };
 if(score("")!==last.pts)return null;
 const points=score(choice.today);
 const result={chip:choice.today,reserved:choice.tail[0].chip,points,gain:points-last.pts,bench:score("bboost"),triple:score("3xc"),forecasts:weeks.map(w=>[w.benchBoost,w.tripleCaptain])};
 await db.set(key,result,{ex:31536000});return result;
 }finally{await db.del(key+":lock")}
}
