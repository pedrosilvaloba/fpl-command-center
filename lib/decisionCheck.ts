import {formation,leaders,id,xp,min,total,rnd} from "./strategy26";
import type {TransferPlan} from "./transferplan";
import type {ScoredPlayer as P} from "./recommend";
export function compareMinutes(plan:TransferPlan,hold:TransferPlan){
 const test=(p:P,m:number)=>{
  const predicted=rnd(xp(p)*((m+15)/(min(p)+15)));
  const group=hold.squad.map(o=>id(o)===id(p)?{...o,expectedMinutesNext:m,expectedPointsNext:predicted,pPlay:m/90*.5+.5}:o);
  const {xi,bench}=formation(group);
  const cap=leaders(xi)[0]?.captain;
  const alternative=hold.xiNextPoints+(total(xi,xp)-total(hold.xi,xp));
  const delta=plan.xiNextPoints+(plan.captain?xp(plan.captain):0)-plan.hitCost-alternative-(cap?xp(cap):0);
  return {m,gain:rnd(delta),window:rnd(plan.netGainVsHold+hold.xiNextPoints-alternative),cap:cap?.element.web_name,bench:bench.map(x=>x.element.web_name).join(", ")};
 };
 return plan.moves.filter(x=>min(x.out)<65&&min(x.out)>0).map(({out})=>{
  const rows=[...new Set([Math.round(min(out)),35,60,90])].sort((a,b)=>a-b).map(m=>test(out,m));
  const cross=Array.from({length:91},(_,m)=>test(out,m)).find(r=>r.window<plan.requiredEdge);
  return {name:out.element.web_name,expected:Math.round(min(out)),cross:cross?.m,rows};
 });
}
export function lineOf(plan:TransferPlan,chip:string|null=null){
 const line={xi:plan.xi.map(id),bench:plan.bench.map(id),captain:plan.captain?.element.id??null,vice:plan.viceCaptain?.element.id??null,hitCost:plan.hitCost,chip};
 if(!plan.feasible||plan.bankAfterM<0||!line.captain||!line.vice||line.captain===line.vice||!line.xi.includes(line.captain)||!line.xi.includes(line.vice)||line.xi.length!==11||line.bench.length!==4||new Set([...line.xi,...line.bench]).size!==15||[...line.xi,...line.bench].some(k=>!plan.squad.some(x=>id(x)===k))||((chip==="freehit"||chip==="wildcard")&&line.hitCost))return null;
 return line;
}
