import type {Context,Menu,Option,State} from "./compare19";
import type {LeagueLens} from "./trial27League";
import {landscape,projectRunIn} from "./trial27Strategy";
import {buildFixtureExpectations} from "./matchmodel";
import {computeDynamicTeamFactors} from "./teamrating";
import {id,rnd,total,xp} from "./strategy26";
import {makePlan,planObjective,playerValue,type TransferPlan} from "./transferplan";
import {EMPTY_SQUAD_STATE,HIT_COST_POINTS} from "./squadstate";
import {replayCore as core} from "./replay";
import {experimentTools as t} from "./third";

// Use the original player projections for later weeks, before any one-week
// minutes adjustment. Never consult c.players (the outcomes) or live markets.
export function historicalStrategy(c:Context,g:number,futurePool=c.pool){
  const deadline=Date.parse(c.boot.events.find(e=>e.id===g)?.deadline_time??"");
  if(!Number.isFinite(deadline))throw Error("Falta a data de fecho da J"+g);
  // The archived bootstrap may carry undated team ratings. Use only results
  // from games already played before the cutoff, even for postponed fixtures.
  const teams=c.boot.teams.map(team=>({...team,strength_attack_home:0,strength_attack_away:0,
    strength_defence_home:0,strength_defence_away:0}));
  const fixtures=c.fx.filter(f=>f.event!==null).map(f=>
    f.event!==null&&f.event<g&&f.finished&&Date.parse(f.kickoff_time??"")+7200000<deadline
      ?f:{...f,finished:false,team_h_score:null,team_a_score:null});
  const calendar=buildFixtureExpectations(teams,fixtures,null,computeDynamicTeamFactors(teams,fixtures));
  const run=projectRunIn(futurePool,g,calendar);
  const player=(k:number)=>{
    const p=c.by.get(k);
    if(!p)throw Error("Jogador "+k+" em falta na J"+g);
    return p;
  };
  const reference=(menu:Pick<Menu,"model"|"choices"|"s">,fixed=false):Option=>{
    if(fixed)return menu.model;
    if(g===1){
      // No inherited squad in B. Choose by roster alone, independently of
      // model rank, blind order or any subsequent points.
      const signature=(o:Option)=>[...o.line.xi,...o.line.bench].sort((a,b)=>a-b).join(",");
      return menu.choices.filter(o=>!o.chip)
        .sort((a,b)=>signature(a).localeCompare(signature(b)))[0]??menu.model;
    }
    // Forced chip menus need not include a hold option. Build the baseline
    // from the permanent squad, including the week after a Free Hit.
    const owned=Object.keys(menu.s.paid).map(k=>player(Number(k)));
    if(owned.length!==15)throw Error("Plantel permanente incompleto na J"+g);
    return {...core.option(c,menu.s,g,owned),line:t.line(owned)};
  };
  const plan=(o:Option,before?:State):TransferPlan=>{
    const {line,chip,hit,buy,sell}=o;
    const xi=line.xi.map(player),bench=line.bench.map(player),squad=[...xi,...bench];
    if(xi.length!==11||bench.length!==4||new Set(squad.map(id)).size!==15||
       !line.xi.includes(line.captain)||!line.xi.includes(line.vice)||line.captain===line.vice)
      throw Error("Onze ou banco inválido na J"+g);
    // The opening draft and fixed lineups are encoded as 15 purchases from
    // an empty state. None of those count as transfers for the tiebreaker.
    const owned=sell.length?[...squad.filter(p=>!buy.includes(id(p))),...sell.map(player)]:squad;
    const cost=new Map(owned.map(p=>[id(p),before?core.sale(before,p)/10:p.priceM]));
    const budget={...EMPTY_SQUAD_STATE,freeTransfers:before?.free??0,
      totalBudgetM:before?(before.bank+total(owned,p=>core.sale(before,p)))/10:total(squad,p=>p.priceM)+o.state.bank/10};
    const key=chip==="wildcard"?"wildcard":sell.length?(hit?"com-hit":"gratuitas"):"manter";
    const result=makePlan(key,"",squad,owned,budget,cost,0,new Set(),new Set(),hit/HIT_COST_POINTS);
    // makePlan optimises the XI. The replay must value the actual proposal,
    // including the analyst's bench order and choice of armband.
    const xiWindowPoints=rnd(total(xi,p=>p.expectedPoints));
    // Keep makePlan's transfer and hit charges, changing only the XI term.
    const value=(starters:typeof xi)=>planObjective(squad,starters,0,0,0,0);
    return {...result,xi,bench,captain:player(line.captain),viceCaptain:player(line.vice),
      xiNextPoints:rnd(total(xi,xp)),xiWindowPoints,xiStrategicPoints:rnd(total(xi,p=>playerValue(p,0).xi)),
      netValue:rnd(result.netValue+value(xi)-value(result.xi)),bankAfterM:o.state.bank/10};
  };
  const compare=(o:Option,base:Option,lens:LeagueLens|null)=>
    landscape(plan(base),run,lens)(plan(o,base.state),o.chip||null);
  return {run,reference,plan,compare};
}
