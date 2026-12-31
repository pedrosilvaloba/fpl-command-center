import assert from "node:assert/strict";
import { arbiterSchema, blindOrder, duelPair, parseDuel } from "../lib/duel";

const menu = Array.from({length: 12}, (_,n) => ({ squad: n % 4, captain: n }));
const identity = (item: typeof menu[number]) => String(item.squad);
const original = JSON.stringify(menu);
const ordered = blindOrder(menu, "test-19", identity);
assert.deepEqual(ordered, blindOrder([...menu].reverse(), "test-19", identity));
assert.notDeepEqual(ordered, blindOrder(menu, "test-20", identity));
assert.equal(JSON.stringify(menu), original);
assert.deepEqual(new Set(ordered), new Set(menu));
assert.deepEqual(blindOrder([], "empty", String), []);
assert.deepEqual(blindOrder(["X","X"], "duplicates", String), ["X","X"]);

for (const format of ["A","B","C"] as const) {
  let first = 0;
  for (let week = 1; week <= 18; week++) {
    const pair = duelPair("one","two",week,format);
    if (pair.analystSide === "A") first++;
    assert.equal(pair[pair.analystSide], "two");
    assert.equal(pair[pair.analystSide === "A" ? "B" : "A"], "one");
    assert.deepEqual(JSON.parse(JSON.stringify(pair)), {A:pair.A,B:pair.B});
    assert.equal(pair.analystSide, duelPair("x","y",week,"ABC".indexOf(format)).analystSide);
    assert.notEqual(pair.analystSide, duelPair("x","y",week,"ABC".indexOf(format)+1).analystSide);
  }
  assert.equal(first, 9);
}
assert.throws(() => duelPair(1,2,0), RangeError);
const answer = {side:"B",reason:"Mais minutos prováveis.",counterargument:"A alternativa preserva uma transferência."};
assert.deepEqual(arbiterSchema.properties.side.enum, ["A","B"]);
assert.deepEqual(parseDuel(JSON.stringify(answer)), answer);
assert.deepEqual(parseDuel({...answer,side:"A"}), {...answer,side:"A"});
for (const invalid of [null, [], "inválido", {side:"A"}, {...answer,side:"C"}, {...answer,reason:" "},
  {...answer,counterargument:0}, {...answer,counterargument:answer.reason}, {...answer,reason:"x".repeat(501)},
  {...answer,reason:"https://example.com"}, {...answer,source:"X"}]) assert.equal(parseDuel(invalid),null);
console.log("Blind review: fixed shuffle, ties, hidden attribution, balanced formats and structured decisions passed");

import {lineFor,rosterMenu} from "../lib/duelLive";
import type {Context} from "../lib/weeklyLab";
import type {TransferPlan} from "../lib/transferplan";
const squad=[1,1,2,2,2,2,2,3,3,3,3,3,4,4,4].map((element_type,i)=>({
 element:{id:i+1,element_type,chance_of_playing_next_round:100},team:{id:i+1},
 priceM:5,pPlay:1,expectedPointsNext:4,expectedPoints:20
}));
const hold={key:"manter",feasible:true,bankAfterM:1,squad,moves:[],transfers:0,hitCost:0,
 xiWindowPoints:220} as unknown as TransferPlan;
const context={hold,state:{freeTransfers:3,bankM:1,owned:squad.map(p=>({elementId:p.element.id,sellingPriceM:5}))},
 pool:squad} as unknown as Context;
const rosters=rosterMenu([hold,hold],"fixed");
assert.equal(rosters.length,1);
assert.deepEqual(Object.keys(rosters[0].option).sort(),["choice","custo","plantel","saldoM","trocas","wildcard"]);
const pick={choice:rosters[0].option.choice,swaps:[],bench:[2,7,12,15],captain:13,vice:14,chip:"auto"};
assert.equal(lineFor(context,rosters,pick)?.plan.xi.length,11);
assert.deepEqual(lineFor(context,rosters,pick)?.plan.bench.map(x=>x.element.id),pick.bench);
for(const invalid of [{bench:[2,7,7,15]},{bench:[2,3,4,5]},{bench:[2,7,12,999]},
 {bench:[7,2,12,15]},{captain:15},{vice:13},{swaps:[{sell:999,buy:12}]},{choice:"inventada"}]){
 assert.equal(lineFor(context,rosters,{...pick,...invalid}),undefined);
}
console.log("Live duel: neutral options, squad membership, captain, reserve goalkeeper and formation checks passed");
