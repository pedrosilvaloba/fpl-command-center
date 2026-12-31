import {getRedis} from "./kv";
import {source,prefix} from "./replayData";
import {simulateLineup,type SimulatedPlayer} from "./lineupsettlement";
import type {Row} from "./study26";
type Check={g:number;arm:number;fixedArm:number;realArm:number;captainChoice:boolean;transfers:number;windows:(number|null)[]};
export async function inspectStudy(rows:Row[]){
 const db=getRedis()!,key=prefix+"checks-v2";
 const cached=await db.get<Check[]>(key);
 if(cached?.length===18)return cached;
 const {b,weeks}=await source();
 if(!b.events[0].deadline_time.startsWith("2026"))return [];
 const pos=new Map(b.elements.map(e=>[e.id,e.element_type]));
 const stats=weeks.map(w=>new Map<number,SimulatedPlayer>(w.live.map(([id,minutes,points])=>[id,{id,minutes,points,position:pos.get(id) as SimulatedPlayer["position"]}])));
 const checks:Check[]=[];
 for(const [i,row] of rows.entries()){
  const players=stats[i],p=weeks[i].p,net=p.picks.reduce((n,x)=>n+players.get(x.element)!.points*x.multiplier,0)-p.entry_history.event_transfers_cost;
  if(net!==row.real||row.next.bank<0||row.s.bank<0)throw Error("source");
  function check(x:Row["managed"]){
   const calc=simulateLineup({...x.line,chip:x.chip,hitCost:x.hit,players});
   if(!calc.reliable||calc.points!==x.pts)throw Error("lineup");
   return (calc.captainUsed?players.get(calc.captainUsed)!.points:0)*(x.chip==="3xc"?2:1);
  }
  check(row.model);check(row.fixed);
  const x=row.managed,before=i?Object.keys(rows[i-1].next.paid).map(Number):[];
  const now=[...x.line.xi,...x.line.bench];
  const buy=now.filter(k=>!before.includes(k)),sell=before.filter(k=>!now.includes(k));
  const windows=[1,3,5].map(n=>{
   if(!i||!buy.length||x.chip==="freehit"&&n!==1||i+n>18)return null;
   let gain=-x.hit;
   for(const week of stats.slice(i,i+n)){
    if([...buy,...sell].some(k=>!week.has(k)))return null;
    gain+=buy.reduce((n,k)=>n+week.get(k)!.points,0)-sell.reduce((n,k)=>n+week.get(k)!.points,0);
   }
   return gain;
  });
  checks.push({g:i+1,arm:check(x),fixedArm:check(row.ai),realArm:p.picks.reduce((n,x)=>n+Math.max(0,x.multiplier-1)*players.get(x.element)!.points,0),captainChoice:row.ai.line.captain!==row.fixed.line.captain,transfers:i?buy.length:0,windows});
 }
 await db.set(key,checks,{ex:31536000});return checks;
}
