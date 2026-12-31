import type {RivalSquad} from "./rivals";
import type {ScoredPlayer} from "./recommend";

export function proven(past:unknown[]){
 const seasons=new Set<string>();
 for(const record of past.slice(-3)){
   const r=record as {season_name?:string;rank?:number};
   if(r?.season_name&&Number.isInteger(r.rank)&&Number(r.rank)>0&&Number(r.rank)<=100000)seasons.add(r.season_name);
 }
 return seasons.size>=2;
}

export function recovery(squads:RivalSquad[],xi:ScoredPlayer[],event:number){
 const me=squads.find(r=>r.isMe);
 if(!me||xi.length!==11)return null;
 const ahead=squads.filter(r=>!r.isMe&&r.rank<me.rank).sort((a,b)=>b.rank-a.rank);
 const target=ahead[0]??squads.filter(r=>!r.isMe).sort((a,b)=>a.rank-b.rank)[0];
 if(!target)return null;
 const gap=target.totalPoints-me.totalPoints;
 const window=Math.min(5,39-event);
 if(window<=0)return null;
 const cohort=ahead.length?ahead.slice(0,5):[target];
 const overlap=(id:number)=>cohort.filter(r=>(r.projectionXi??r.xi).includes(id)).length;
 const differential=xi.filter(p=>overlap(p.element.id)*2<cohort.length&&p.pPlay>=0.8&&p.expectedPointsNext>=4)
  .sort((a,b)=>b.expectedPointsNext-a.expectedPointsNext)[0];
 return {rank:me.rank,target:target.rank,gap,window,pace:Math.ceil((gap+1)*10/window)/10,
  n:cohort.length,protect:ahead.length===0,player:differential?.element.web_name,
  common:differential?overlap(differential.element.id):null};
}
