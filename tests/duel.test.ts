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
