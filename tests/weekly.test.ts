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
assert.ok(validBrief(b,1,true));
assert.equal(validBrief(b,0,true),null);
assert.equal(validBrief(b,1,false),null);
assert.equal(validBrief({...b,choice:"inventar"},1,true),null);
