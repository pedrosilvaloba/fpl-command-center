import {id,min,rnd,total,xp,formation} from "./strategy26";
import {isValidSquad,type ScoredPlayer as P} from "./recommend";
import {makePlan,type TransferPlan as Plan} from "./transferplan";
import type {Context} from "./weeklyLab";
import {projectPlayer} from "./chipschedule";

// An affordable first move may unlock a premium next week. Validate both squads.
export function bridges(pool:P[],owned:P[],bank:number,sale:(p:P)=>number){
 const ids=new Set(owned.map(id));
 const outside=pool.filter(x=>!ids.has(id(x))&&x.pPlay>=.72&&min(x)>=57&&x.element.chance_of_playing_next_round!==0);
 const routes:{a:P[];b:P[];out:P;save:P;second:P;premium:P;cash:number;value:number}[]=[];
 const best=(p:P)=>p.expectedPoints+xp(p)*1.5;
 const targets=[1,2,3,4].flatMap(pos=>outside.filter(x=>x.element.element_type===pos).sort((a,b)=>best(b)-best(a)).slice(0,4));
 for(const premium of targets)for(const second of owned){
   const need=Math.round((premium.priceM-bank-sale(second))*10);
   if(second.element.element_type!==premium.element.element_type||need<=0||best(premium)-best(second)<3)continue;
   for(const out of owned){
    if(out===second)continue;
    const cheap=outside.filter(x=>x!==premium&&x.element.element_type===out.element.element_type&&Math.round((sale(out)-x.priceM)*10)>=need).sort((a,b)=>best(b)-best(a)).slice(0,2);
    for(const save of cheap){
     const a=owned.map(p=>p===out?save:p),b=a.map(p=>p===second?premium:p);
     if(!isValidSquad(a,1000)||!isValidSquad(b,1000))continue;
     const cash=rnd(bank+sale(out)-save.priceM+sale(second)-premium.priceM);
     const value=best(premium)+best(save)-best(second)-best(out);
     if(cash>=0&&value>0)routes.push({a,b,out,save,second,premium,cash,value});
    }
   }
 }
 return routes.sort((a,b)=>b.value-a.value).slice(0,16);
}
export function pathways(c:Context,fixtures:Parameters<typeof projectPlayer>[2]){
 const costs=new Map(c.state.owned.map(p=>[p.elementId,p.sellingPriceM]));
 const future=(p:P,j:number)=>j===0?xp(p):projectPlayer(p,c.event+j,fixtures,c.event);
 const score=(a:P[],j:number)=>total(formation(a.map(x=>({...x,expectedPointsNext:future(x,j)}))).xi,xp);
 const n=Math.min(8,39-c.event),base=Array.from({length:n},(_,j)=>score(c.hold.squad,j));
 function gains(a:P[],b=a,hit=0){
  let sum=-hit;
  return base.map((v,j)=>{sum+=score(j?b:a,j)-v;return rnd(sum)}).filter((_,j)=>[0,2,4,7].includes(j)||j===n-1);
 }
 const paths=new Map<string,{next:string;cash:number;windows:number[];wait:number[]}>();
 const options:Plan[]=[];
 if(c.event<38&&c.state.freeTransfers>0)for(const r of bridges(c.pool,c.hold.squad,c.state.bankM,p=>costs.get(id(p))??p.priceM)){
  const windows=gains(r.a,r.b),wait=gains(c.hold.squad,r.b);
  const k=key(r.a);
  if(c.state.freeTransfers>=2){
   const both=makePlan("gratuitas","Financiar e reforçar já",r.b,c.hold.squad,c.state,costs,0,new Set(),new Set(),0);
   both.netGainVsHold=rnd(both.xiWindowPoints-c.hold.xiWindowPoints-2);
   both.requiredEdge=c.event<=4?10:4;
   if(both.moves.length===2&&both.bankAfterM>=0&&both.netGainVsHold>=both.requiredEdge&&both.xiNextPoints>=c.hold.xiNextPoints&&!options.some(x=>key(x.squad)===key(r.b)))options.push(both);
   if(options.length>=3)break;
  }
  if(windows[0]<-2||windows.at(-1)!<4||windows.at(-1)!<wait.at(-1)!-.5||paths.has(k))continue;
  const p=makePlan("gratuitas","Financiar reforço",r.a,c.hold.squad,c.state,costs,0,new Set(),new Set(),0);
  if(p.bankAfterM<0||p.moves.length!==1)continue;
  p.netGainVsHold=rnd(p.xiWindowPoints-c.hold.xiWindowPoints);
  paths.set(k,{next:r.second.element.web_name+" → "+r.premium.element.web_name,cash:r.cash,windows,wait});
  options.push(p);
  if(options.length>=3)break;
 }
 return {options,describe:(p:Plan)=>({horizontes:[...new Set([1,3,5,8].map(x=>Math.min(x,n)))],ganhos:gains(p.squad,p.squad,p.hitCost),ponte:paths.get(key(p.squad))})};
}
const key=(a:P[])=>a.map(id).sort().join(",");
export function audit(p:Plan,hold:Plan){
 const loss=total(p.xi.filter(x=>!hold.squad.some(y=>id(x)===id(y))),x=>x.expectedPoints*.2);
 const recovery=total(hold.xi.filter(x=>!p.squad.some(y=>id(x)===id(y))&&min(x)<70),x=>xp(x)*Math.min(.6,(90-min(x))/Math.max(30,min(x))));
 const net=p.xiWindowPoints-hold.xiWindowPoints-p.hitCost;
 return {base:rnd(net),comprasMenos20:rnd(net-loss),vendidosRecuperam:rnd(net-recovery),conjunto:rnd(net-loss-recovery),fragil:net-loss-recovery<p.requiredEdge};
}
