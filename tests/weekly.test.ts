import assert from "node:assert/strict";
import {oneChip,timeSlot,validBrief} from "../lib/weeklyPolicy";
import type {ChipAdvice} from "../lib/chipplan";
const chips:ChipAdvice[]=(["bboost","3xc","freehit"] as const).map((chip,i)=>({
 chip,label:chip,valueNow:[1.1,7.1,0][i],verdict:i===2?"esperar":"jogar",bestLaterValue:i===2?22:0,
 bestLaterEvent:null,bestLaterSource:"branca conhecida",reason:""}));
assert.deepEqual(oneChip(chips,19,false).filter(c=>c.verdict==="jogar").map(c=>c.chip),["3xc"]);
assert.equal(oneChip(chips,19,false)[2].bestLaterValue,0);
assert.ok(oneChip(chips,19,true).every(c=>c.verdict!=="jogar"));
assert.equal(timeSlot(100,100),null);
assert.equal(timeSlot(0,600000),timeSlot(10000,600000));
const b={choice:"manter",reason:"x",armband:"x",risk:"x",check:"x",refs:[1]};
assert.ok(validBrief(b,1,["manter"]));
assert.equal(validBrief(b,0,["manter"]),null);
assert.equal(validBrief(b,1,["plano"]),null);
assert.equal(validBrief({...b,choice:"inventar"},1,["manter"]),null);
import {allowedFree,choicesFor} from "../lib/agentChoice";
import type {TransferPlan} from "../lib/transferplan";
import {decisionMargin,noiseFloor} from "../lib/transferplan";
assert.equal(decisionMargin("gratuitas",.9,18,3),noiseFloor(.9,18,3));
assert.ok(decisionMargin("gratuitas",.9,3,3)>decisionMargin("gratuitas",.9,18,3));
const squad=Array.from({length:16},(_,i)=>({element:{id:i+1},pPlay:1,expectedPoints:20,expectedPointsNext:5-i/10}));
const h={key:"manter",squad:squad.slice(0,15),xi:squad.slice(0,11),bench:squad.slice(11,15),xiNextPoints:50} as unknown as TransferPlan;
const t={...h,key:"gratuitas",feasible:true,bankAfterM:0,transfers:1,hitCost:0,netGainVsHold:4,requiredEdge:6,
 xiNextPoints:52,moves:[{out:squad[0],in:squad[15]}],squad:squad.slice(1),xi:[squad[15],...squad.slice(1,11)]} as unknown as TransferPlan;
assert.ok(allowedFree(t,h,1,19));
for(const invalid of [{hitCost:4},{bankAfterM:-.1},{xiNextPoints:50},{netGainVsHold:1},{squad:h.squad}])assert.ok(!allowedFree({...t,...invalid},h,1,19));
assert.ok(!allowedFree(t,h,0,19));
assert.ok(!allowedFree(t,h,1,4));
const options=choicesFor(h,h,[t,t],1,19);
assert.equal(options.length,6);
assert.equal(new Set(options.map(o=>o.id)).size,6);
assert.ok(options.every(c=>c.plan.xi.includes(c.captain)&&c.plan.xi.includes(c.vice)&&c.captain!==c.vice));
console.log("Agent decision options and free-transfer policy passed");
