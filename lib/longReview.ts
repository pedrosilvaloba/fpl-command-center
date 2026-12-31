import {getRedis} from "./kv";
import {getEventLive} from "./fpl-client";
import type {FplEvent} from "./types";
import {simulateLineup,type SimulatedPlayer} from "./lineupsettlement";
type Line=Omit<Parameters<typeof simulateLineup>[0],"players">;
type Saved={event:number;at:number;hold:Line;agent:Line;moves:number[][];pred:number[][]};
type Result={event:number;weeks:number;gain:number;trade:number;pred:number;points:number;minutesError:number;count:number};
function rerank(line:Line,forecast:Saved){
 const ids=[...line.xi,...line.bench],pool=forecast.pred.filter(p=>ids.includes(p[0])).sort((a,b)=>b[2]-a[2]);
 if(pool.length!==15)return null;
 const chosen=[1,2,3,4].flatMap(pos=>pool.filter(p=>p[1]===pos).slice(0,[0,1,3,2,1][pos]));
 for(const p of pool)if(chosen.length<11&&p[1]!==1&&!chosen.includes(p))chosen.push(p);
 const xi=chosen.map(p=>p[0]),bench=pool.filter(x=>!chosen.includes(x)).map(p=>p[0]);
 const safe=chosen.filter(x=>x[3]>=60&&x[6]>=.7);
 const pair=(safe.length>=2?safe:chosen).slice().sort((a,b)=>b[4]-a[4]);
 return {xi,bench,captain:pair[0][0],vice:pair[1][0],hitCost:0,chip:null};
}
export async function review(events:FplEvent[],positions:Map<number,number>,horizons:readonly number[]=[1,3,5]){
 const db=getRedis();if(!db||!events.length)return [];
 const keys=events.map(e=>"weekly:v6:"+e.deadline_time);
 const records=await db.mget<(Saved|null)[]>(...keys);
 // Review only completed windows anchored to a real pre-deadline forecast.
 // One round trip for all existing results instead of one per window.
 const tasks=records.flatMap((s,index)=>{
   if(!s||s.event!==events[index].id||!(s.at<Date.parse(events[index].deadline_time)))return [];
   return horizons.flatMap(weeks=>{
     const range=events.slice(index,index+weeks);
     return range.length===weeks&&range.every(e=>e.finished)
       ?[{s,index,weeks,range,key:keys[index]+":review:"+weeks}]:[];
   });
 });
 if(!tasks.length)return [];
 const saved=await db.mget<(Result|null)[]>(...tasks.map(t=>t.key));
 const output:Result[]=[];
 const cache=new Map<number,Map<number,SimulatedPlayer>>();
 async function week(g:number){
  const found=cache.get(g);if(found)return found;
  const live=await getEventLive(g);
  const a=new Map<number,SimulatedPlayer>();
  for(const x of live.elements){
   const pos=positions.get(x.id);
   if(pos&&pos<=4&&Number.isFinite(x.stats.minutes)&&Number.isFinite(x.stats.total_points))
    a.set(x.id,{id:x.id,card:!!(x.stats.yellow_cards||x.stats.red_cards),minutes:x.stats.minutes,points:x.stats.total_points,position:pos as SimulatedPlayer["position"]});
  }
  cache.set(g,a);return a;
 }
 for(const [j,{s,index,weeks,range,key}] of tasks.entries()){
   const stored=saved[j];if(stored){output.push(stored);continue}
   let gain=0,trade=0,ok=true,pred=0,points=0,minutesError=0,count=0;
   for(const e of range){
    const players=await week(e.id);
    const future=records[index+e.id-s.event];
    if(!future||future.event!==e.id||future.at>=Date.parse(e.deadline_time)){ok=false;break}
    const score=(line:Line)=>{
      const choice=e.id===s.event?line:rerank(line.chip==="freehit"?s.hold:line,future);
      return choice?simulateLineup({...choice,players}):null;
    };
    const a=score(s.agent),b=score(s.hold);
    if(!a?.reliable||!b?.reliable){ok=false;break}
    gain+=a.points-b.points;
    if(e.id===s.event||s.agent.chip!=="freehit")for(const [out,inc] of s.moves)trade+=players.get(inc)!.points-players.get(out)!.points;
    if(e.id===s.event)for(const [id,,estimate,mins] of s.pred){
     const x=players.get(id);if(!s.agent.xi.includes(id)||!x)continue;
     count++;points+=x.points;pred+=estimate;minutesError+=Math.abs(x.minutes-mins);
    }
   }
   if(!ok)continue;
   const row={event:s.event,weeks,gain,trade:trade-(s.agent.hitCost??0),pred,points,minutesError,count};
   await db.set(key,row,{ex:31536000});output.push(row);
 }
 return output;
}
export async function nextFactor(events:FplEvent[],positions:Map<number,number>){
 const rows=(await review(events,positions,[1])).slice(-8);
 if(rows.length<4)return 1;
 const actual=rows.reduce((n,r)=>n+r.points,0),expected=rows.reduce((n,r)=>n+r.pred,0);
 return Math.max(.94,Math.min(1.06,(actual+500)/(expected+500)));
}
