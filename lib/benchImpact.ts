import {legal} from "./decisionGate";
import {landscape,type RunIn} from "./liveStrategy";
import {isValidSquad,pickBestXI,type ScoredPlayer} from "./recommend";
import {HIT_COST_POINTS,type SquadState} from "./squadstate";
import {id,xp} from "./strategy26";
import type {TransferPlan} from "./transferplan";

type Alternative={
  keepId:number;
  keep:string;
  bank:number;
  freeNext:number;
  hit:number;
  horizons:{jornadas:number;ganho:number}[];
};
export type BenchImpact={
  id:number;
  player:string;
  starts:number[];
  projected:boolean;
  alternative:Alternative|null;
  other?:Alternative[];
};

const tenths=(m:number)=>Math.round(m*10);
const validPrice=(m:number)=>Number.isFinite(m)&&m>0&&Math.abs(m*10-tenths(m))<1e-6;

function usable(run:RunIn|undefined,players:ScoredPlayer[]){
  if(!run||!Number.isInteger(run.event)||run.event<1||run.event>=38||
     !Number.isInteger(run.steps)||run.steps<1||run.steps>Math.min(7,38-run.event))return;
  for(const p of players){
    const points=run.points[id(p)];
    if(points?.length!==run.steps||!Array.from(points).every(Number.isFinite))return;
  }
  return run;
}

// Use the very same XI and armband now. In later weeks landscape reselects
// both for each unchanged squad. This is not a forecast of buying next week.
export function benchImpact(plan:TransferPlan,hold:TransferPlan,state:SquadState,
  run:RunIn|undefined,chip?:string|null):BenchImpact[]{
  const free=state.freeTransfers;
  if(chip||plan.key==="wildcard"||!state.available||!Number.isInteger(free)||free<0||free>5||
     !plan.moves.length||!legal(plan,hold,free)||!isValidSquad(plan.squad,Infinity))return [];
  const sales=new Map(state.owned.map(p=>[p.elementId,p.sellingPriceM]));
  const after=new Set(plan.squad.map(id));
  const sold=hold.squad.filter(p=>!after.has(id(p)));
  const bought=plan.squad.filter(p=>!sales.has(id(p)));
  if(sales.size!==15||state.owned.length!==15||hold.squad.length!==15||
     hold.squad.some(p=>!sales.has(id(p)))||bought.length!==plan.moves.length||
     !(state.bankM===0||validPrice(state.bankM))||sold.some(p=>!validPrice(sales.get(id(p))!))||
     bought.some(p=>!validPrice(p.priceM))||plan.xi.some(p=>!Number.isFinite(xp(p))))return [];
  const cash=tenths(state.bankM)+sold.reduce((s,p)=>s+tenths(sales.get(id(p))!),0)
    -bought.reduce((s,p)=>s+tenths(p.priceM),0);
  if(cash<0||cash!==tenths(plan.bankAfterM))return [];
  const purchases=plan.bench.filter(p=>!sales.has(id(p)));
  if(!purchases.length)return [];
  const future=usable(run,[...plan.squad,...sold]);
  const weeks=future?Array.from({length:future.steps},(_,j)=>{
    const xi=pickBestXI(plan.squad.map(p=>({...p,expectedPointsNext:future.points[id(p)][j]})));
    return {event:future.event+1+j,ids:new Set(xi.map(id))};
  }):[];
  const count=bought.length-1;
  const hit=HIT_COST_POINTS*Math.max(0,count-free);
  const freeNext=Math.min(5,Math.max(0,free-count)+1);
  return purchases.map(player=>{
    const alternatives:Alternative[]=[];
    // Display pairings are arbitrary within each position. Try retaining
    // every same-position sale, including the other defender in a double swap.
    for(const keep of sold){
      if(keep.element.element_type!==player.element.element_type)continue;
      const bank=(cash+tenths(player.priceM)-tenths(sales.get(id(keep))!))/10;
      const restore=(p:ScoredPlayer)=>id(p)===id(player)?keep:p;
      const squad=plan.squad.map(restore);
      if(bank<0||!isValidSquad(squad,Infinity))continue;
      const baseline={...plan,squad,bench:plan.bench.map(restore),hitCost:hit,bankAfterM:bank};
      const horizons=landscape(baseline,future,null)(plan).horizontes;
      alternatives.push({keepId:id(keep),keep:keep.element.web_name,bank,freeNext,hit,horizons});
    }
    // The strongest alternative minimises the marginal gain of the purchase
    // over the full available horizon. Prefer more cash if tied.
    alternatives.sort((a,b)=>a.horizons.at(-1)!.ganho-b.horizons.at(-1)!.ganho||
      b.bank-a.bank||a.keepId-b.keepId);
    return {id:id(player),player:player.element.web_name,projected:!!future,
      starts:weeks.filter(w=>w.ids.has(id(player))).map(w=>w.event),
      alternative:alternatives[0]??null,...(alternatives.length>1?{other:alternatives.slice(1)}:{})};
  });
}
