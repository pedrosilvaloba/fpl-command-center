import type { RivalSquad } from "./rivals";

/** Anonymous observations of the closest teams in the direction of our goal.
 * The only ids in this object are FPL footballer ids. This is not a forecast
 * of opponents' transfers or their next captain. */
export interface LeagueLens {
  rank: number;
  targetRank: number;
  gap: number; // Target total minus ours. Negative when defending a lead.
  cushion: number | null;
  remaining: number;
  mode: "chase" | "protect" | "balanced";
  sample: number;
  captainSample: number;
  restored: number;
  strength: number;
  players: Record<number, { xiPct: number; captainPct: number | null }>;
}

const validId = (id: number) => Number.isSafeInteger(id) && id > 0;
const validXI = (xi?: number[]): xi is number[] =>
  Array.isArray(xi) && xi.length === 11 && xi.every(validId) && new Set(xi).size === 11;
const round = (n: number) => Math.round(n * 1000) / 1000;
const pct = (n: number, d: number) => Math.round(1000 * n / d) / 10;

type Observation = Omit<RivalSquad, "entry" | "entryName" | "playerName"> & { entry?: number };

export function leagueLens(squads: readonly Observation[], gw: number): LeagueLens | null {
  if (!Number.isInteger(gw) || gw < 2 || gw > 38 || !Array.isArray(squads)) return null;
  const own = squads.filter(s => s?.isMe);
  const me = own[0];
  if (own.length !== 1 || !validId(me.rank) ||
      !Number.isSafeInteger(me.totalPoints)) return null;

  // The chat snapshot has already stripped manager ids. Only deduplicate
  // when the original standings are available, as two XIs may truly match.
  const seen = new Set<number>(me.entry === undefined ? [] : [me.entry]);
  const nearby = squads.flatMap(s => {
    if (!s || s.isMe || (s.entry !== undefined && (!validId(s.entry) || seen.has(s.entry))) || !validId(s.rank) ||
        !Number.isSafeInteger(s.totalPoints) || Math.abs(s.rank - me.rank) > 5) return [];
    const gap = s.totalPoints - me.totalPoints;
    if (s.rank === me.rank ? gap !== 0 : (s.rank - me.rank) * gap > 0) return [];
    // A Free Hit captain belongs to the temporary side, even if the same
    // player also appeared in the previous permanent XI.
    const xi = s.projectionXi ?? (s.temporary ? undefined : s.xi);
    if (!validXI(xi)) return [];
    if (s.entry !== undefined) seen.add(s.entry);
    const captain = !s.temporary && s.captainId && xi.includes(s.captainId) ? s.captainId : null;
    return [{ rank: s.rank, gap, xi, captain, restored: !!s.temporary }];
  }).sort((a, b) => Math.abs(a.rank - me.rank) - Math.abs(b.rank - me.rank) || Math.abs(a.gap) - Math.abs(b.gap));

  const ahead = nearby.filter(s => s.rank < me.rank);
  const behind = nearby.filter(s => s.rank >= me.rank);
  // Missing squads ahead must never turn a mid-table manager into a leader.
  const target = me.rank === 1 ? behind[0] : ahead[0];
  if (!target) return null;
  const cushion = behind.length ? Math.abs(behind[0].gap) : null;
  const remaining = 39 - gw;
  const mode = target.gap === 0 ? "balanced" : target.gap < 0 ? "protect" : "chase";
  const cohort = mode === "balanced" ? nearby : mode === "protect" ? behind : ahead;
  const sample = cohort.length;
  const restored = cohort.filter(s => s.restored).length;
  const captainSample = cohort.filter(s => s.captain !== null).length;
  const starters = new Map<number, number>();
  const captains = new Map<number, number>();
  for (const s of cohort) {
    for (const id of s.xi) starters.set(id, (starters.get(id) ?? 0) + 1);
    if (s.captain) captains.set(s.captain, (captains.get(s.captain) ?? 0) + 1);
  }
  const players: LeagueLens["players"] = {};
  for (const [id, count] of starters) {
    players[id] = {
      xiPct: pct(count, sample),
      captainPct: captainSample ? pct(captains.get(id) ?? 0, captainSample) : null,
    };
  }

  // A bounded tie-break, not extra predicted points. A small deficit with
  // time left needs little divergence. A narrow cushion limits the gamble.
  // When leading, protecting a large lead needs less coverage than a close one.
  const pace = Math.abs(target.gap) / remaining;
  const pressure = mode === "protect" ? 1 / (1 + pace / 10)
    : mode === "chase" ? Math.min(1, 0.25 + pace / 5) : 0;
  const riskBudget = mode === "chase" && cushion !== null && cushion <= 3 ? 0.6 : 1;
  const freshness = 1 - 0.5 * restored / sample;
  const strength = round(pressure * riskBudget * freshness / Math.sqrt(remaining));
  return {
    rank: me.rank, targetRank: target.rank, gap: target.gap, cushion,
    remaining, mode, sample, captainSample, restored, strength, players,
  };
}

export interface LeagueImpact {
  adjustment: number;
  sharedXI: number | null;
  captainPct: number | null;
  differentials: number[];
  core: number[];
}

export function leagueImpact(lens: LeagueLens | null, xi: number[], captain: number): LeagueImpact {
  if (!lens || !lens.sample || !validXI(xi) || !xi.includes(captain)) {
    return { adjustment: 0, sharedXI: null, captainPct: null, differentials: [], core: [] };
  }
  const overlap = (id: number) => lens.players[id]?.xiPct ?? 0;
  const sharedXI = xi.reduce((sum, id) => sum + overlap(id) / 100, 0);
  const captainPct = lens.captainSample ? lens.players[captain]?.captainPct ?? 0 : null;
  const armband = captainPct === null ? 0 : (captainPct / 50 - 1) * lens.captainSample / lens.sample;
  const direction = lens.mode === "chase" ? -1 : lens.mode === "protect" ? 1 : 0;
  // Each plan is bounded to ±0.30. Compare adjustments once, never add them
  // per transfer or per future gameweek. Unknown captaincy is neutral.
  const exposure = 0.55 * (2 * sharedXI / 11 - 1) + 0.45 * armband;
  const raw = 0.3 * direction * lens.strength * exposure;
  return {
    adjustment: round(Math.max(-0.3, Math.min(0.3, raw))) || 0,
    sharedXI: Math.round(sharedXI * 100) / 100, captainPct,
    differentials: xi.filter(id => overlap(id) < 25),
    core: xi.filter(id => overlap(id) >= 60),
  };
}
