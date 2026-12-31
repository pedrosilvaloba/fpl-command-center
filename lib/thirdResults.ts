import {replayExpiry} from "./chipReplay";
import {thirdKey,type Row} from "./third";
import {studyKey,type Row as Previous} from "./study26";
import {getRedis} from "./kv";
import {getBootstrap,getEntryPicks,getEventLive} from "./fpl-client";
import {DEFAULT_TEAM_ID} from "./constants";
import {simulateLineup,type SimulatedPlayer} from "./lineupsettlement";
import {rounds} from "./replayData";
export const columns=["fixed","ai","model","managed","resetMath","reset","keep"] as const;
export async function refresh18(rows:{real:number}[],scores:Row["managed"][]){
 const b=await getBootstrap();
 if(!b.events[17]?.finished||!b.events[0].deadline_time.startsWith("2026"))return false;
 const [p,l]=await Promise.all([getEntryPicks(Number(DEFAULT_TEAM_ID),18),getEventLive(18)]);
 const players=new Map<number,SimulatedPlayer>();
 for(const e of l.elements)players.set(e.id,{id:e.id,position:b.elements.find(x=>x.id===e.id)?.element_type as SimulatedPlayer["position"],minutes:e.stats.minutes,card:!!(e.stats.yellow_cards||e.stats.red_cards),points:e.stats.total_points});
 const total=p.picks.reduce((n,x)=>n+players.get(x.element)!.points*x.multiplier,0);
 if(total!==p.entry_history.points)return false;
 const calc=scores.map(x=>simulateLineup({...x.line,chip:x.chip,hitCost:x.hit,players}));
 if(calc.some(x=>!x.reliable))return false;
 scores.forEach((x,i)=>{x.pts=calc[i].points});
 rows.forEach(x=>{x.real=total-p.entry_history.event_transfers_cost});
 return true;
}
export async function report(){
 const db=getRedis();if(!db)return null;
 const [rows,old]=await Promise.all([db.mget<Row[]>(...rounds.map(thirdKey)),db.mget<Previous[]>(...rounds.map(studyKey))]);
 if(!rows.every((r,i)=>r?.g===i+1&&old[i]?.real===r.real))return null;
 const closed=await refresh18([rows[17],old[17]],[...columns.map(k=>rows[17][k]),old[17].fixed,old[17].ai,old[17].model,old[17].managed]).catch(()=>false);
 const verified=await verifyArchive(rows,closed).catch(()=>0);const expiryCheck=verified===126?await replayExpiry(rows,closed).catch(()=>null):null;return {rows,old,closed,verified,expiryCheck};
}

// Re-settle all three archived experiments without re-running an LLM or
// substituting a later set of predictions for the historical choices.
export async function verifyArchive(rows:Row[],closed:boolean){
 const db=getRedis();if(!db)return 0;
 const key="replay26:18:validated:v3:"+Number(closed);
 const verified=await db.get<number>(key);
 if(verified===126)return verified;
 const {source}=await import("./replayData");
 const {b,weeks}=await source();
 if(!b.events[0].deadline_time.startsWith("2026"))return 0;
 const positions=new Map(b.elements.map(p=>[p.id,p.element_type]));
 let n=0;
 for(const row of rows){
   const {p,live}=weeks[row.g-1];
   const players=new Map<number,SimulatedPlayer>(live.map(([id,minutes,points])=>[id,{id,minutes,points,position:positions.get(id) as SimulatedPlayer["position"]}]));
   if(row.g===18&&closed){n+=7;continue}
   if(p.picks.reduce((v,pick)=>v+players.get(pick.element)!.points*pick.multiplier,0)-p.entry_history.event_transfers_cost!==row.real)throw Error("actual");
   for(const k of columns){
     const x=row[k],result=simulateLineup({...x.line,chip:x.chip,hitCost:x.hit,players});
     if(!result.reliable||result.points!==x.pts)throw Error("settlement");
     n++;
   }
 }
 await db.set(key,n,{ex:604800});return n;
}
