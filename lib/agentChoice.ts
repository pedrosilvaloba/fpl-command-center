import type {TransferPlan} from "./transferplan";
import type {ScoredPlayer} from "./recommend";

export type Choice={id:string;plan:TransferPlan;captain:ScoredPlayer;vice:ScoredPlayer};
export function allowedFree(p:TransferPlan,hold:TransferPlan,free:number,event:number){
  if(!p.feasible||p.key!=="gratuitas"||p.hitCost!==0||p.transfers>free||p.transfers!==p.moves.length||!p.transfers||
    !Number.isFinite(p.bankAfterM)||p.bankAfterM<0||!Number.isFinite(p.netGainVsHold)||!Number.isFinite(p.requiredEdge))return false;
  const ids=new Set(hold.squad.map(x=>x.element.id));
  if(ids.size!==15)return false;
  for(const m of p.moves){
    if(!ids.delete(m.out.element.id)||ids.has(m.in.element.id)||m.in.expectedPoints-m.out.expectedPoints < -2||
        m.in.element.chance_of_playing_next_round===0)return false;
    ids.add(m.in.element.id);
  }
  if(p.squad.length!==15||new Set(p.squad.map(x=>x.element.id)).size!==15||p.squad.some(x=>!ids.has(x.element.id)))return false;
  const immediate=p.xiNextPoints-hold.xiNextPoints;
  // Only free moves with immediate upside can be promoted below the
  // model threshold, once the early-season buffer has expired.
  return p.netGainVsHold>0 && (p.netGainVsHold>=p.requiredEdge ||
    (event>=9&&immediate>=1&&p.netGainVsHold>=0.5*p.requiredEdge));
}
export function choicesFor(hold:TransferPlan,base:TransferPlan,options:TransferPlan[],free:number,event:number){
  const result:Choice[]=[],seen=new Set<string>();
  for(const p of [hold,base,...options]){
    if(p!==hold && !(p===base&&p.key==="com-hit") && !allowedFree(p,hold,free,event))continue;
    const ids=[...p.xi,...p.bench].map(x=>x.element.id);
    if(p.xi.length!==11||p.bench.length!==4||new Set(ids).size!==15||!p.squad.every(x=>ids.includes(x.element.id)))continue;
    const fingerprint=ids.slice().sort((a,b)=>a-b).join(",");
    if(seen.has(fingerprint))continue;
    seen.add(fingerprint);
    const sorted=p.xi.filter(x=>x.pPlay>0&&Number.isFinite(x.expectedPointsNext))
      .sort((a,b)=>b.expectedPointsNext-a.expectedPointsNext||a.element.id-b.element.id);
    for(const c of sorted.slice(0,3)){
      const vice=sorted.find(v=>v.element.id!==c.element.id);
      if(!vice||sorted[0].expectedPointsNext-c.expectedPointsNext>1.5)continue;
      result.push({id:"P"+seen.size+"C"+c.element.id,plan:p,captain:c,vice});
    }
  }
  return result;
}
