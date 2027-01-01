import assert from "node:assert/strict";
import type { RivalSquad } from "../lib/rivals";
import { leagueImpact, leagueLens } from "../lib/leagueLens";

const xi = Array.from({ length: 11 }, (_, i) => i + 1);
const other = xi.map(id => id + 20);
const rival = (entry: number, rank: number, totalPoints: number, extra: Partial<RivalSquad> = {}): RivalSquad => ({
  entry, entryName: "Private team name", playerName: "Private manager name", rank, totalPoints,
  xi, captainId: 1, isMe: false, ...extra,
});
const me = rival(987654, 30, 1061, { isMe: true, temporary: true, xi: other });
const closest = rival(123456, 29, 1064);
const squads = [rival(5, 1, 1201, { xi: other }), me, closest, rival(6, 31, 1050)];

const chase = leagueLens(squads, 19);
assert.ok(chase);
assert.equal(chase.mode, "chase");
assert.equal(chase.gap, 3);
assert.equal(chase.cushion, 11);
assert.equal(chase.targetRank, 29);
assert.equal(chase.sample, 1);
assert.equal(chase.remaining, 20);
assert.equal(chase.players[21], undefined);
assert.doesNotMatch(JSON.stringify(chase), /Private|987654|123456|entryName|playerName/);
assert.deepEqual(JSON.parse(JSON.stringify(chase)), chase);
assert.deepEqual(leagueLens([...squads].reverse(), 19), chase);
assert.deepEqual(leagueLens([...squads, closest], 19), chase);
const anonymous = squads.map(({ rank, totalPoints, xi, captainId, isMe, temporary, projectionXi }) =>
  ({ rank, totalPoints, xi, captainId, isMe, temporary, projectionXi }));
assert.deepEqual(leagueLens(anonymous, 19), chase);

const match = leagueImpact(chase, xi, 1);
assert.equal(match.sharedXI, 11);
assert.equal(match.captainPct, 100);
assert.deepEqual(match.core, xi);
assert.deepEqual(match.differentials, []);
assert.ok(leagueImpact(chase, xi, 2).adjustment > match.adjustment);
assert.ok(leagueImpact(chase, [...xi.slice(0, 10), 21], 1).adjustment > match.adjustment);
assert.deepEqual(leagueImpact(chase, other, 21).differentials, other);

const late = leagueLens(squads, 38);
const closeBehind = leagueLens([me, closest, rival(7, 31, 1060)], 38);
const greaterGap = leagueLens([me, rival(1, 29, 1070)], 38);
assert.ok(late && closeBehind && greaterGap);
assert.ok(late.strength > chase.strength);
assert.ok(greaterGap.strength > late.strength);
assert.ok(closeBehind.strength < late.strength);
assert.ok(Math.abs(leagueImpact(greaterGap, xi, 1).adjustment) <= 0.3);
assert.ok(Math.abs(leagueImpact(greaterGap, other, 21).adjustment) <= 0.3);

const leader = { ...me, rank: 1 };
const protect = leagueLens([leader, rival(3, 2, 1060)], 38);
assert.ok(protect);
assert.equal(protect.mode, "protect");
assert.equal(protect.gap, -1);
assert.ok(leagueImpact(protect, xi, 1).adjustment > leagueImpact(protect, xi, 2).adjustment);
assert.ok(leagueImpact(protect, xi, 1).adjustment > leagueImpact(protect, other, 21).adjustment);
assert.ok(leagueLens([leader, rival(3, 2, 1040)], 38)!.strength < protect.strength);
const tied = leagueLens([leader, rival(3, 1, 1061)], 38);
assert.equal(tied?.mode, "balanced");
assert.equal(leagueImpact(tied, xi, 1).adjustment, 0);

const freeHit = { ...closest, temporary: true, xi: other, projectionXi: xi, captainId: 21 };
const restored = leagueLens([me, freeHit], 19);
assert.ok(restored);
assert.equal(restored.restored, 1);
assert.equal(restored.captainSample, 0);
assert.equal(restored.players[21], undefined);
assert.equal(restored.players[1].xiPct, 100);
assert.equal(leagueImpact(restored, xi, 1).captainPct, null);
assert.equal(leagueImpact(restored, xi, 1).adjustment, leagueImpact(restored, xi, 2).adjustment);
assert.equal(leagueLens([me, { ...freeHit, captainId: 1 }], 19)?.captainSample, 0);
assert.ok(restored.strength < chase.strength);
const mixed = leagueLens([me, freeHit, rival(4, 28, 1076, { xi: other, captainId: 21 })], 19);
assert.equal(mixed?.sample, 2);
assert.equal(mixed?.captainSample, 1);
assert.equal(mixed?.players[21].xiPct, 50);
assert.equal(mixed?.players[21].captainPct, 100);

for (const gw of [0, 1, 19.1, 39, NaN]) assert.equal(leagueLens(squads, gw), null);
for (const bad of [
  [], [closest], [me], [me, me, closest], [me, rival(3, 31, 1060)], [me, rival(1, 1, 1150)],
  [me, { ...freeHit, projectionXi: undefined }], [me, { ...freeHit, projectionXi: [] }],
  [me, { ...closest, xi: [...xi, 12] }], [me, { ...closest, xi: Array(11).fill(1) }],
  [me, { ...closest, totalPoints: NaN }], [me, { ...closest, rank: 0 }],
]) assert.equal(leagueLens(bad, 19), null);
assert.equal(leagueImpact(null, xi, 1).adjustment, 0);
assert.equal(leagueImpact(chase, xi, 99).adjustment, 0);
assert.equal(leagueImpact(chase, xi.slice(1), 2).sharedXI, null);
console.log("League lens checks passed");
