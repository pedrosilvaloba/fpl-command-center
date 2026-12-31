import {expiry,schedule} from "./strategy26";
import type {EventProjection} from "./chipschedule";
export type Opportunity={chip:string;now:number;later:number};
// Compare each decision with reserving the SAME remaining calendar. An
// alternative consumes today's slot, so a later DGW cannot be used twice.
export function allocate(g:number,available:string[],weeks:EventProjection[],options:Opportunity[],proposal?:string){
 const end=expiry(g),left=end-g+1;
 const names=[...new Set(available)].filter(k=>["freehit","wildcard","3xc","bboost"].includes(k));
 const future=weeks.filter(p=>p.event>g&&p.event<=end);
 const waiting=schedule(g,names,future);
 const sum=(rows:typeof waiting)=>rows.reduce((n,x)=>n+x.score,0);
 const defer=sum(waiting);
 const tight=names.length>=left;
 const decisions=options.filter(x=>names.includes(x.chip)&&x.now>0&&Number.isFinite(x.now)).map(x=>{
   const tail=schedule(g,names.filter(k=>k!==x.chip),future);
   // Reserve value beyond the visible fixtures is relevant when slots are plentiful.
   const lost=Math.max(0,defer-sum(tail));
   const cost=tight||g===end?lost:Math.max(lost,x.later);
   return {...x,edge:x.now-cost,tail};
 }).sort((a,b)=>b.edge-a.edge||b.now-a.now);
 const best=decisions[0];
 const suggested=decisions.find(x=>x.chip===proposal);
 const chosen=suggested&&best&&suggested.edge>=best.edge-.5&&suggested.edge>=0?suggested:best;
 const play=chosen&&(chosen.edge>0||(tight&&chosen.edge>=-1e-6))&&!(proposal==="esperar"&&!tight&&chosen.edge<=.5);
 return {today:play?chosen.chip:null,tail:play?chosen.tail:waiting,tight,decisions};
}
