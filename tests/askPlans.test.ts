import assert from "node:assert/strict";
import { askPlans } from "../lib/askPlans";
import { EMPTY_SQUAD_STATE } from "../lib/squadstate";
import type { ScoredPlayer } from "../lib/recommend";
import { legal } from "../lib/decisionGate";
import { makePlan } from "../lib/transferplan";

const player = (id:number, position:number, priceM=6, xp=4, club=id) => ({
  element:{id,element_type:position,team:club,status:"a",web_name:"Jogador "+id,minutes:1500,selected_by_percent:"10"},
  team:{id:club,short_name:"C"+club},priceM,pPlay:1,expectedPoints:xp*5,expectedPointsNext:xp,
  formNum:3,fixtureAvgDifficulty:3,expectedGoalsFor:1.5,cleanSheetProbability:.3,ceilingGI:1,floorGI:0,
  ownershipPct:10,individualExpectedGI:.4,modelTrust:1,expectedMinutesNext:85
}) as unknown as ScoredPlayer;
const original = [1,1,2,2,2,2,2,3,3,3,3,3,4,4,4].map((pos,i) => player(i+1,pos));
const state = {...EMPTY_SQUAD_STATE,available:true,squadValueM:90,totalBudgetM:90,bankM:0,freeTransfers:2,
  owned:original.map(p=>({elementId:p.element.id,priceM:6,sellingPriceM:6,wasStarter:false,wasCaptain:false,wasViceCaptain:false}))};
const pool = [...original,player(16,2,6,6),player(17,3,6,9),player(18,4,5,4.2)];
const request = {buy:[16],sell:[3],keep:[8],allowHit:false};
const id = (p:ScoredPlayer) => p.element.id;
const first = askPlans(pool,state,19,request);
assert.deepEqual(first.plans.map(p=>p.transfers),[1,2]);
assert.deepEqual(askPlans(pool,{...state,freeTransfers:3},19,request).plans.map(p=>p.transfers),[1,2,3]);
assert.deepEqual(askPlans(pool,state,19,{...request,allowHit:true}).plans.map(p=>p.hitCost),[0,0,4]);
const hold = makePlan("manter","Manter",original,original,state,new Map(),0,new Set(),new Set());
for (const p of first.plans) {
  assert.ok(legal(p,hold,2));
  assert.equal(p.hitCost,0);
  assert.equal(p.bankAfterM,0);
  assert.ok(p.squad.some(x=>id(x)===16));
  assert.ok(p.squad.some(x=>id(x)===8));
  assert.ok(!p.squad.some(x=>id(x)===3));
  assert.ok(p.captain && p.viceCaptain && p.captain!==p.viceCaptain);
}
assert.ok(first.plans[1].squad.some(x=>id(x)===17));
const own = {...state,freeTransfers:1,bankM:.5,totalBudgetM:89.9,
  owned:state.owned.map(p=>p.elementId===3?{...p,sellingPriceM:5.4}:p)};
const premium = [...original,player(16,2,6.2,6),player(18,4,5,4.2)];
const short = askPlans(premium,own,19,request);
assert.equal(short.plans.length,0);
assert.equal(short.shortfallM,.3);
const funded = askPlans(premium,{...own,freeTransfers:2},19,request).plans[0];
assert.equal(funded.transfers,2);
assert.equal(funded.hitCost,0);
assert.equal(funded.bankAfterM,.7);
assert.equal(funded.moves.find(m=>id(m.out)===3)?.outSellingPriceM,5.4);
const hit = askPlans(premium,own,19,{...request,allowHit:true});
assert.equal(hit.plans[0].hitCost,4);
assert.ok(hit.plans.every(p=>p.hitCost<=4));
assert.equal(askPlans(pool,{...state,freeTransfers:0},19,request).plans.length,0);
assert.equal(askPlans(pool,{...state,freeTransfers:0},19,{...request,allowHit:true}).plans[0].hitCost,4);
assert.equal(askPlans(pool,own,19,{...request,buy:[16,17,18],allowHit:true}).plans.length,0);
const cross = {...request,buy:[17]};
assert.equal(askPlans(pool,{...state,freeTransfers:1},19,cross).plans.length,0);
assert.equal(askPlans(pool,state,19,cross).plans[0].transfers,2);
const three = [...pool].map(p=>[1,8,13,16].includes(id(p))?{...p,team:{...p.team,id:1}}:p);
assert.equal(askPlans(three,{...state,freeTransfers:1},19,request).plans.length,0);
assert.equal(askPlans(three,state,19,{...request,keep:[1,8,13]}).plans.length,0);
const left = askPlans(three,state,19,request).plans[0];
assert.equal(left.transfers,2);
assert.equal(left.squad.filter(p=>p.team.id===1).length,3);
assert.equal(askPlans(pool,state,19,{...request,buy:[8]}).plans.length,0);
assert.match(askPlans(pool,state,19,{...request,sell:[18]}).reason,/permanente/);
assert.equal(askPlans(pool,state,19,{...request,keep:[3]}).plans.length,0);
assert.equal(askPlans(pool,state,19,{...request,buy:[9999]}).plans.length,0);
assert.equal(askPlans(pool,state,19,{...request,buy:[16,16]}).plans.length,0);
const unavailable = pool.map(p=>id(p)===16?{...p,element:{...p.element,chance_of_playing_next_round:0}}:p);
assert.equal(askPlans(unavailable,state,19,request).plans.length,0);
assert.equal(askPlans(pool,{...state,available:false},19,request).plans.length,0);
assert.equal(askPlans(pool.slice(1),state,19,request).plans.length,0);
assert.deepEqual(original.map(id),state.owned.map(p=>p.elementId));
console.log("Conversational transfers: exact shortest plan, alternatives, sales, prices, one hit, permanent squad and eligibility passed");
