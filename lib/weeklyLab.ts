import {arm,formation,id,leaders,min,rnd,singles,total,xp} from "./strategy26";
import {makePlan,type TransferPlan as Plan} from "./transferplan";
import {isValidSquad,type ScoredPlayer as P} from "./recommend";
import type {SquadState} from "./squadstate";
import type {Choice} from "./agentChoice";
export type Context={hold:Plan;pool:P[];state:SquadState;event:number;tilt:number;consensus:Record<string,number>};
export function variant(p:Plan,style:number,force=0){
 const {xi,bench}=formation(p.squad,style,force);
 return {...p,xi,bench,netValue:rnd(p.netValue+total(xi,x=>x.expectedPoints)-p.xiWindowPoints),netGainVsHold:rnd(p.netGainVsHold+total(xi,x=>x.expectedPoints)-p.xiWindowPoints),xiNextPoints:rnd(total(xi,xp)),xiWindowPoints:rnd(total(xi,x=>x.expectedPoints))};
}
export function propose(c:Context,out:number,incoming:number){
 const {hold,pool,state,event}=c;
 const old=state.owned.find(o=>o.elementId===out),buy=pool.find(x=>id(x)===incoming);
 const before=hold.squad.find(x=>id(x)===out);
 if(!old||!before||!buy||state.freeTransfers<1||buy.element.element_type!==before.element.element_type||
  buy.element.chance_of_playing_next_round===0||buy.pPlay<.6||min(buy)<45||hold.squad.some(x=>id(x)===incoming)||
  Math.round(10*(state.bankM+old.sellingPriceM))<Math.round(10*buy.priceM))return;
 const squad=hold.squad.map(x=>id(x)===out?buy:x);
 if(!isValidSquad(squad,1000))return;
 const p=makePlan("gratuitas","Alternativa do analista",squad,hold.squad,state,new Map(state.owned.map(x=>[x.elementId,x.sellingPriceM])),0,new Set(),new Set(),0);
 if(!Number.isFinite(p.bankAfterM)||p.bankAfterM<0||p.moves.length!==1)return;
 p.netGainVsHold=rnd(p.xiWindowPoints-hold.xiWindowPoints-(state.freeTransfers>=4?.25:1));
 p.requiredEdge=event<=4?5:2;
 if(p.netGainVsHold<=0||p.xiNextPoints<hold.xiNextPoints-.35||event<=4&&p.netGainVsHold<5)return;
 return p;
}
export function explore(c:Context,plans:Plan[],bonus:(p:P)=>number){
 const costs=new Map(c.state.owned.map(x=>[x.elementId,x.sellingPriceM]));
 const candidates=singles(c.pool,c.hold.squad,c.state.bankM,p=>costs.get(id(p))??0,bonus);
 const extra=candidates.map(x=>propose(c,id(x.out),id(x.incoming))).filter((x):x is Plan=>!!x);
 const result:Choice[]=[],seen=new Set<string>();
 for(const p of [...new Set([...plans,...extra])]){
 for(const style of [0,1,2]){
 const plan=style===0?p:variant(p,style);
 const key=plan.key+"|"+plan.xi.map(id).sort().join(",")+"|"+plan.bench.map(id).join(",");
 if(seen.has(key)||plan.xi.length!==11||plan.bench.length!==4)continue;
 seen.add(key);
 for(const pair of leaders(plan.xi,c.tilt,c.consensus)){
 result.push({id:"P"+seen.size+"C"+id(pair.captain),plan,...pair});
 }
 }}
 return result;
}
export type Request={sell:number;buy:number;start:number;first:number;captain:number};
export function resolve(c:Context,base:Choice,d:Request){
 if(!d.sell&&!d.buy&&!d.start&&!d.first&&!d.captain)return base;
 const alt=d.sell||d.buy?propose(c,d.sell,d.buy):base.plan;
 if(!alt)return;
 const plan=d.start?variant(alt,0,d.start):{...alt};
 if(d.start&&!plan.xi.some(p=>id(p)===d.start))return;
 const first=plan.bench.find(p=>id(p)===d.first&&p.element.element_type!==1);
 if(d.first&&!first)return;
 if(first)plan.bench=[...plan.bench.filter(p=>p.element.element_type===1),first,...plan.bench.filter(p=>p!==first&&p.element.element_type!==1)];
 const pairs=leaders(plan.xi,c.tilt,c.consensus);
 const pair=d.captain?pairs.find(x=>id(x.captain)===d.captain):pairs.find(x=>id(x.captain)===id(base.captain))??pairs[0];
 return pair?{id:base.id,plan,...pair}:undefined;
}
export const risk=(p:P,c:Context)=>arm(p,c.tilt,c.consensus[id(p)]);
