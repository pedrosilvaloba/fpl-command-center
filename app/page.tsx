import Link from "next/link";
import AskFPL from "@/components/AskFPL";
import {publishAsk} from "@/lib/askSnapshot";
import {askCookie,authenticated} from "@/lib/askSession";
import {compareFreePlans,assessPlan,legal,reprice,type Proof} from "@/lib/decisionGate";
import {decisionMargin,type TransferPlan as WeeklyPlan} from "@/lib/transferplan";
import {recentRoles} from "@/lib/recentRoles";
import CompareNow from "@/components/CompareNow";
import {lineOf} from "@/lib/decisionCheck";
import {freezeWeekly} from "@/lib/freezeWeekly";
import {expiry,refine,wcSafe,min,leaders} from "@/lib/strategy26";
import LongReview from "@/components/LongReview";
import {nextFactor} from "@/lib/longReview";
import RecoveryPanel from "@/components/RecoveryPanel";
import SeasonComparison from "@/components/SeasonComparison";
import WeeklyAudit from "@/components/WeeklyAudit";
import {Suspense} from "react";
import decideWeekly from "@/components/WeeklyAgent";
import {oneChip} from "@/lib/weeklyPolicy";
import {
  getBootstrap,
  getFixtures,
  getFullLeagueStandings,
  getFplDataHealth,
} from "@/lib/fpl-client";
import {
  buildScoredPlayers,
  pickCaptain,
  findDifferentials,
  orderBench,
} from "@/lib/recommend";
import {
  buildFixtureExpectations,
  buildModelTicker,
  teamStrengthsUsable,
} from "@/lib/matchmodel";
import { computeDynamicTeamFactors } from "@/lib/teamrating";
import { buildOptimalSquad } from "@/lib/optimizer";
import { buildPriceWatch, buildNewsWatch } from "@/lib/pricewatch";
import { getOddsStatus } from "@/lib/oddsapi";
import { findScheduleAnomalies } from "@/lib/schedule";
import {
  snapshotIfMissing,
  getAccuracyHistory,
} from "@/lib/accuracy";
import { loadActiveInsights, getLastResearchRun } from "@/lib/managerinsights";
import { triageInsights, insightStatus } from "@/lib/insightlife";
import { isExpertView, applyExpertViews } from "@/lib/expertviews";
import ExpertViewsPanel from "@/components/ExpertViewsPanel";
import { isStorageConfigured } from "@/lib/kv";
import { computeSquadRisk } from "@/lib/correlation";
import { computeSquadRankProfile } from "@/lib/rankvalue";
import {
  fetchRivalSquads,
  simulateLeague,
  applyLearningTilt,
  NEUTRAL_POSTURE,
} from "@/lib/rivals";
import type { LeagueOutlook } from "@/lib/rivals";
import {
  snapshotStrategies,
  getLearningState,
  applyCalibration,
} from "@/lib/strategylearning";
import { loadSquadState, EMPTY_SQUAD_STATE } from "@/lib/squadstate";
import { planTransfers } from "@/lib/transferplan";
import { standardPlan } from "@/lib/planningCache";
import { planDeferral } from "@/lib/deferplan";
import { readCalendar, planChips } from "@/lib/chipplan";
import { projectChipsByEvent } from "@/lib/chipschedule";
import ChipPlanPanel from "@/components/ChipPlanPanel";
import AutomationPanel from "@/components/AutomationPanel";
import { getJobHealth, mergeResearchHealth } from "@/lib/joblog";
import { readOfficialScout } from "@/lib/officialscout";
import { readExternalResearch } from "@/lib/externalresearch";
import { BACKTEST_CACHE_KEY } from "@/lib/jobs";
import { getRedis } from "@/lib/kv";
import { normalizeBacktestResult } from "@/lib/backtest";
import {
  computeDispersionCorrection,
  applyDispersionCorrection,
} from "@/lib/dispersion";
import { snapshotPredictions, reviewGameweek } from "@/lib/gwreview";
import { PLAYBOOK, RULES_2026_27 } from "@/lib/strategy";
import { DEFAULT_TEAM_ID, DEFAULT_LEAGUE_ID } from "@/lib/constants";
import CountdownTimer from "@/components/CountdownTimer";
import FixtureTicker from "@/components/FixtureTicker";
import PlayerTable from "@/components/PlayerTable";
import PitchView from "@/components/PitchView";
import ActionHero from "@/components/ActionHero";
import MyTeamPanel from "@/components/MyTeamPanel";
import ShadowTeamPanel from "@/components/ShadowTeamPanel";
import LeagueSimPanel from "@/components/LeagueSimPanel";
import StrategyPanel from "@/components/StrategyPanel";
import TransferPlanPanel from "@/components/TransferPlanPanel";
import GameweekReviewPanel from "@/components/GameweekReviewPanel";
import BacktestPanel from "@/components/BacktestPanel";
import ForwardBenchmarkPanel from "@/components/ForwardBenchmarkPanel";
import { saveForwardSnapshot, getForwardHistory } from "@/lib/forwardbenchmark";
import DispersionPanel from "@/components/DispersionPanel";
import LeagueChipsPanel from "@/components/LeagueChipsPanel";
import CaptainShortlist from "@/components/CaptainShortlist";
import DeferralPanel from "@/components/DeferralPanel";
import ChipScenarioPanel from "@/components/ChipScenarioPanel";
import WildcardBenchmark from "@/components/WildcardBenchmark";
import WildcardEvidence from "@/components/WildcardEvidence";
import {getWildcardHistory} from "@/lib/wildcardprospective";
import { optimizeWildcardBaselines } from "@/lib/wildcardalternatives";
import { freezeWildcardExperiment, captureWildcardExperiment } from "@/lib/wildcardprospective";
import { toScenarioViews, parseKeepParam, parseChipParam, includeCandidates, parseWildcardProfile } from "@/lib/chipscenarioview";
import { parseTeamId, parseAppView, viewHref } from "@/lib/appcontext";
import { cachedMultiPeriod } from "@/lib/multiperiodcache";
import { readRecentMinutes, validProspectiveMinutesSnapshot } from "@/lib/recentminutes";
import { captureMinuteBenchmark, getMinuteABHistory } from "@/lib/minutebenchmark";
import { compareMinutesDecisions } from "@/lib/minutesdecisioncomparison";
import { makeFrozenPair, captureFrozenMinutesPair } from "@/lib/minutesdecisionoutcomes";
import MinuteABPanel from "@/components/MinuteABPanel";
import MultiPeriodPanel from "@/components/MultiPeriodPanel";
import FirstWeekStrategiesPanel from "@/components/FirstWeekStrategiesPanel";
import { cachedFirstWeekStrategies } from "@/lib/firstweekstrategies";
import AdviserPanel from "@/components/AdviserPanel";
import DecisionConfirmationPanel from "@/components/DecisionConfirmationPanel";
import TeamPreferenceSync from "@/components/TeamPreferenceSync";
import { cookies } from "next/headers";
import DecisionLabPanel from "@/components/DecisionLabPanel";
import { toDecisionAlternatives, compareTransferPolicies, selectShadowTransferPlan } from "@/lib/decisionrobustness";
import ElitePanel from "@/components/ElitePanel";
import type { ScoredPlayer } from "@/lib/recommend";
import DecisionLogPanel from "@/components/DecisionLogPanel";
import ChipCalendarPanel from "@/components/ChipCalendarPanel";
import {
  ELITE_KEY,
  normalizeElite,
  eliteGaps,
  eliteOwn,
  chooseCaptainWithElite,
  captainOverrideMargin,
} from "@/lib/elite";
import { recordAdvice, getDecisionHistory } from "@/lib/decisions";
import { fullCalendar } from "@/lib/chipcalendar";
import { loadLastSeasonTable } from "@/lib/jobs";
import { fetchLeagueChipState } from "@/lib/rivalchips";
import { EMPTY_LEAGUE_CHIP_STATE } from "@/lib/rivalchips";

// Rendered per-request (not at build time): this sandbox's build
// environment has no route to the FPL API to prerender against, and in
// production we want every visit checking the Vercel Data Cache rather
// than serving a build-time snapshot. The underlying fetch() calls still
// cache for a few minutes each via their own `next: { revalidate }` option.
export const dynamic = "force-dynamic";

// This page now does noticeably more work per request than it did before
// Camada 2: up to two dozen rival-squad fetches, a Monte Carlo over the
// gameweek, and the integer-programming solve. All of it is cached by
// Next's Data Cache between requests, but the FIRST request after a cache
// expiry pays for all of it at once, and Vercel's default function timeout
// is short enough to cut that off midway. Asking for more headroom costs
// nothing on a request that finishes early.
export const maxDuration = 180;

/**
 * A PÁGINA TINHA ONZE SECÇÕES DE TOPO E NENHUMA HIERARQUIA.
 *
 * Estavam todas ao mesmo nível, numa lista plana, misturando três coisas
 * diferentes: o que fazer antes do deadline, como correu a semana passada, e
 * dados de consulta. A barra de navegação listava-as por uma ordem
 * DIFERENTE da página — "A Liga" antes de "Plantel Ideal" na barra, ao
 * contrário na página — o que é uma forma discreta de mentir sobre onde as
 * coisas estão.
 *
 * Agora há quatro camadas, e a barra é a página:
 *
 *   DECIDIR      o que fazer agora. É a razão de a app existir.
 *   PERCEBER     como correu e o que o modelo aprendeu.
 *   CONSULTAR    dados de apoio, para quando quiseres investigar.
 *   FERRAMENTAS  ligações e diagnóstico. Só interessa quando algo falha.
 *
 * A ordem desta lista é a ordem da página, por construção: um teste verifica
 * que as duas não podem divergir.
 */
const NAV: { tier: string; items: [string, string][] }[] = [
  { tier: "Decidir", items: [["fazer", "Hoje"], ["laboratorio", "Cenários"], ["shadow", "Shadow Team"]] },
  {
    tier: "Perceber",
    items: [["revisao", "Revisão"], ["aprendizagem", "Aprendizagem"], ["liga", "A Liga"]],
  },
  {
    tier: "Consultar",
    items: [
      ["ideal", "Plantel Ideal"],
      ["escolhas", "Escolhas"],
      ["calendario", "Calendário"],
      ["mercado", "Mercado"],
      ["referencia", "Referência"],
    ],
  },
  { tier: "Sistema", items: [["minha-equipa", "A Minha Equipa"], ["sistema", "Sistema"]] },
];

/** Achatada, na ordem em que as secções aparecem na página. */
export const NAV_ORDER: string[] = NAV.flatMap((g) => g.items.map(([id]) => id));

/** O separador entre camadas. Não é decoração: sem ele, onze secções ao mesmo
 * nível obrigam a ler tudo para descobrir o que é decisão e o que é consulta. */
function TierHeading({ label, note }: { label: string; note: string }) {
  return (
    <div className="mt-2 flex items-baseline gap-3 border-b border-border pb-1.5">
      <h2 className="eyebrow text-accent">{label}</h2>
      <p className="text-[13px] text-text-muted">{note}</p>
    </div>
  );
}

/**
 * AVISO DE DADOS ANTIGOS.
 *
 * A app passou a sobreviver a uma falha da API do FPL servindo a última
 * cópia boa em vez de morrer com um 500. Isso é uma melhoria — e seria uma
 * armadilha se fosse silenciosa. Preços, lesões e disponibilidade mudam de
 * hora a hora perto de um deadline, e uma transferência decidida sobre um
 * retrato de ontem pode ser pior do que não decidir nada.
 *
 * Por isso este aviso não é discreto, diz a hora exata do retrato, e diz o
 * que NÃO se deve fazer enquanto estiver lá.
 */
function StaleDataBanner({
  health,
  now,
}: {
  health: { degraded: boolean; oldestSnapshotAt: number | null };
  /** A hora do pedido, passada de cima: um componente não lê o relógio. */
  now: number;
}) {
  if (!health.degraded || health.oldestSnapshotAt === null) return null;
  const when = new Date(health.oldestSnapshotAt).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const hours = Math.round((now - health.oldestSnapshotAt) / 3_600_000);
  return (
    <div className="rounded-md border border-warn/40 bg-warn/10 px-4 py-3">
      <p className="eyebrow text-warn">Dados desatualizados</p>
      <p className="mt-1 text-[14px] leading-relaxed text-text">
        A API do Fantasy não está a responder. Estás a ver a última cópia boa,
        de <strong>{when}</strong>
        {hours >= 1 ? ` (há ~${hours}h)` : ""}. Preços, lesões e notícias de
        equipa podem ter mudado desde então —{" "}
        <strong>não confirmes transferências com base neste ecrã</strong>.
        Recarrega daqui a uns minutos.
      </p>
    </div>
  );
}

function Section({
  id,
  title,
  eyebrow,
  intro,
  primary = false,
  children,
}: {
  id: string;
  title: string;
  eyebrow?: string;
  intro?: React.ReactNode;
  /** The one section carrying the decision. Everything else is reference. */
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className={id==="fazer"?"sr-only":"mb-2.5"}>
        {eyebrow && <p className="eyebrow mb-1 text-accent">{eyebrow}</p>}
        <h2 className="text-balance font-display text-xl font-bold tracking-tight text-text md:text-2xl">
          {title}
        </h2>
        {intro && (
          <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-text-muted">
            {intro}
          </p>
        )}
      </div>
      {id === "aprendizagem" || id === "referencia" || id === "mercado" ?
        <details className="card p-4 md:p-5">
          <summary className="cursor-pointer text-sm font-semibold text-accent">Ver detalhes e indicadores</summary>
          <div className="mt-4">{children}</div>
        </details> :
        <div className={`${primary ? "card-primary" : "card"} p-4 md:p-5`}>{children}</div>}
    </section>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 font-display text-base font-bold tracking-tight md:text-lg">
      {children}
    </h3>
  );
}

/** A single-line alert with a coloured spine.
 *
 * The previous version was a full-width tinted paragraph, which gave "two
 * fixtures have no odds yet" the same visual weight as the squad itself.
 * That is how you train someone to stop reading warnings. */
function AlertStrip({
  tone,
  title,
  children,
}: {
  tone: "danger" | "warn" | "info";
  title: string;
  children: React.ReactNode;
}) {
  const color =
    tone === "danger" ? "var(--danger)" : tone === "warn" ? "var(--warn)" : "var(--cyan)";
  return (
    <div
      className="alert-strip"
      style={{ ["--tone" as string]: color } as React.CSSProperties}
    >
      <span aria-hidden className="mt-[3px] shrink-0 font-bold" style={{ color }}>
        {tone === "info" ? "i" : "!"}
      </span>
      <span className="text-text-muted">
        <strong style={{ color }}>{title}</strong> {children}
      </span>
    </div>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // Cenários de chip: `?chip=wildcard&manter=123,456` — jogadores que o
  // gestor fixou. Só mexe nos cenários; o resto da página não muda.
  const sp = await searchParams;
  // Prefer an explicit shareable team URL; otherwise restore the browser's
  // non-sensitive Team ID cookie consistently across *all* server modules.
  const savedTeam = (await cookies()).get("fpl_team_id")?.value;
  const teamId = parseTeamId(sp.team ?? savedTeam);
  const view = parseAppView(sp.view);
  const keepIds = parseKeepParam(sp.manter);
  const includeIds = parseKeepParam(sp.incluir);
  const wildcardProfile = parseWildcardProfile(sp.perfil);
  const requestedHorizon = Math.min(8, Math.max(3, Number(Array.isArray(sp.horizonte) ? sp.horizonte[0] : sp.horizonte) || 5));
  const experimentalRecentMinutes = view === "simular" && sp.minutos === "recentes";
  const initialChip =
    parseChipParam(sp.chip) ?? (keepIds.length + includeIds.length > 0 ? "wildcard" : null);
  const [bootstrap, fixtures, oddsResult] = await Promise.all([
    getBootstrap(),
    // Full season (past + future), not just upcoming — the dynamic team-
    // rating model (lib/teamrating.ts) needs finished fixtures' actual
    // scores, and the individual-reliability model (lib/playerthreat.ts)
    // needs a count of each team's finished fixtures so far.
    getFixtures(),
    // Optional enrichment — never rejects (see lib/oddsapi.ts).
    getOddsStatus(),
  ]);

  const planning = view==="hoje" || view==="simular";
  const diagnostics = view==="hoje" || view==="sistema";

  const nextEvent =
    bootstrap.events.find((e) => e.is_next) ??
    bootstrap.events.find((e) => e.is_current) ??
    bootstrap.events[0];
  const fromEvent = nextEvent?.id ?? 1;
  const oddsMatches = oddsResult.status === "ok" ? oddsResult.matches : null;
  const oddsProblem = oddsResult.status === "ok" ? null : oddsResult.message;
  const storageConfigured = isStorageConfigured();
  const myTeamIdNum=teamId;
  // The gameweek whose squads FPL is actually serving.
  //
  // This used to be `lastFinishedEvent`, which is a different and later
  // thing: `finished` is only set once FPL has confirmed bonus points and
  // final stats, days after the last whistle. Picks become public the moment
  // a DEADLINE passes. Gating on `finished` therefore blacked out the whole
  // transfer planner from every Friday evening until the following Tuesday —
  // which is precisely the window in which a manager plans transfers.
  //
  // Published picks are historical. Only loadSquadState resolves Free Hit reversions.
  // eslint-disable-next-line react-hooks/purity
  const nowForPicks = Date.now();
  const publishedEvents = bootstrap.events.filter(
    (e) => new Date(e.deadline_time).getTime() <= nowForPicks
  );
  const lastPublishedEvent =
    publishedEvents.length > 0
      ? Math.max(...publishedEvents.map((e) => e.id))
      : 0;

  // Reads that do not depend on the optimiser share a single wait. Fetch the
  // league once. System needs the permanent squad, but never rival rosters.
  const db=getRedis();
  const leagueRead = async () => {
    const table=view!=="sistema" ? await getFullLeagueStandings(DEFAULT_LEAGUE_ID).catch(()=>null) : null;
    const [chips,rivals]=await Promise.all([
      table&&view==="hoje" ? fetchLeagueChipState(table.results,teamId) : EMPTY_LEAGUE_CHIP_STATE,
      table&&lastPublishedEvent>=1 ? fetchRivalSquads(table.results,lastPublishedEvent,teamId) : [],
    ]);
    return {table,chips,rivals};
  };
  const [allInsights,lastResearchRun,officialScout,externalResearch,health,lastSeasonTable,
    elite,recentMinutes,roleHistory,learning,cachedBacktest,correction,squadState,league,
    decisionHistory,results] = await Promise.all([
    loadActiveInsights(bootstrap),
    diagnostics||view==="analisar"?getLastResearchRun():null,
    view==="analisar"?readOfficialScout():null,
    view!=="sistema"?readExternalResearch():null,
    diagnostics?getJobHealth():[],
    loadLastSeasonTable(),
    db&&view!=="sistema"?db.get(ELITE_KEY).then(normalizeElite).catch(()=>null):null,
    readRecentMinutes(),
    planning?recentRoles(bootstrap,fromEvent).catch(()=>null):null,
    getLearningState(),
    db?db.get(BACKTEST_CACHE_KEY):null,
    teamId===Number(DEFAULT_TEAM_ID)?nextFactor(bootstrap.events.filter(e=>e.id<fromEvent),
      new Map(bootstrap.elements.map(e=>[e.id,e.element_type]))).catch(()=>1):1,
    lastPublishedEvent>=1?loadSquadState(teamId,bootstrap,lastPublishedEvent):EMPTY_SQUAD_STATE,
    leagueRead(),
    teamId===Number(DEFAULT_TEAM_ID)&&view==="analisar"?getDecisionHistory():
      {configured:false,rows:[],totalDiff:0,settled:0},
    view==="analisar"?Promise.all([getAccuracyHistory(),getForwardHistory(),getMinuteABHistory(),
      getWildcardHistory(),lastPublishedEvent>=1?reviewGameweek(teamId,lastPublishedEvent,bootstrap):null]):null,
  ]);
  const backtest=normalizeBacktestResult(cachedBacktest);
  // Two separate products: RSS research is automated, while legacy expert
  // notes are historical observations. Never call a fresh RSS headline a
  // fresh analyst conclusion.
  const researchStale = storageConfigured &&
    (!externalResearch ||
      !Number.isFinite(Date.parse(externalResearch.at)) ||
      // eslint-disable-next-line react-hooks/purity
      Date.now() - Date.parse(externalResearch.at) > 48 * 60 * 60 * 1000 ||
      externalResearch.sourcesChecked.length === 0);

  // Health of every unattended job, not just the research one. The backtest
  // and the calibration sweep now run on Vercel's own scheduler inside this
  // deployment (see app/api/cron/refresh), and both write to the run log
  // before they start — so a run killed by the function wall still leaves a
  // record saying it began and never finished, which is precisely the failure
  // that went unnoticed for six weeks.
  const jobHealth = mergeResearchHealth(
    health,
    lastResearchRun
      ? {
          at: lastResearchRun.at,
          acceptedCount: lastResearchRun.acceptedCount,
          rejectedCount: lastResearchRun.rejectedCount,
        }
      : null
  );
  const brokenJobs = storageConfigured ? jobHealth.filter((j) => j.status === "parada") : [];
  // "Ran cleanly and produced nothing" gets its own alarm. It is the state
  // that hides: the research pass reported OK with zero notes accepted AND
  // zero rejected — nothing was ever submitted to be judged — and the card
  // was green. Not a failure, not health either.
  const jobsWithoutResult = storageConfigured ? jobHealth.filter((j) => j.status === "vazia") : [];

  const currentEventForPicks = bootstrap.events.find((e) => e.is_current);
  const picksEvent = currentEventForPicks?.id ?? Math.max(1, fromEvent - 1);
  // (see lastPublishedEvent below — MyTeamPanel keeps its own client-side
  // fetch and its own gameweek choice, unchanged.)

  const teamFactorsForDisplay = computeDynamicTeamFactors(bootstrap.teams, fixtures);
  const expectationsByTeamForDisplay = buildFixtureExpectations(
    bootstrap.teams,
    fixtures,
    oddsMatches,
    teamFactorsForDisplay
  );
  const ticker = buildModelTicker(
    bootstrap.teams,
    expectationsByTeamForDisplay,
    fromEvent,
    5
  );
  const sourceCounts = new Map<string, number>();
  // Separated on purpose. A fixture with no usable data in the NEXT gameweek
  // is a real problem — it is a match you are about to pick a team for. A
  // fixture four gameweeks out with no data is normal and self-correcting:
  // bookmakers only price matches a week or two ahead, and the results-based
  // team ratings need results that have not happened yet. Counting both into
  // one red alert made a routine early-season state look like a broken app,
  // which is exactly the kind of false alarm that teaches you to ignore the
  // real ones.
  let neutralNextEvent = 0;
  let neutralLater = 0;
  for (const rows of Object.values(ticker)) {
    for (const r of rows) {
      sourceCounts.set(r.source, (sourceCounts.get(r.source) ?? 0) + 1);
      if (r.source === "neutral") {
        if (r.event === fromEvent) neutralNextEvent++;
        else neutralLater++;
      }
    }
  }
  const strengthsUsable = teamStrengthsUsable(bootstrap.teams);
  const oddsActive = oddsResult.status === "ok";

  // ---- the model -------------------------------------------------------
  // `rawScored` is the model's own, uncorrected output. Everything the
  // learning layer MEASURES is stored from this, deliberately: if the
  // calibration were measured against already-calibrated predictions it
  // would be measuring its own correction, converge on "no bias", and
  // quietly undo itself. `scored` is what the recommendations act on.
  // ═══ TRIAGEM ANTES DO MODELO, NÃO DEPOIS ═══
  //
  // `fromEvent` só existe acima, e é por isso que a triagem acontece aqui e
  // não dentro de `loadActiveInsights`: decidir se uma nota ainda vale exige
  // saber que jornada se está a planear, e a função que lê o armazenamento
  // não sabe isso.
  //
  // O que passa para `buildScoredPlayers` é SÓ `triaged.active`. As
  // inativas continuam a ser carregadas e mostradas — com o motivo — porque
  // uma nota que desaparece em silêncio é indistinguível de uma nota que
  // nunca existiu, e foi assim que este problema durou três semanas sem
  // ninguém conseguir apontar-lhe o dedo.
  const triaged = triageInsights(allInsights, fromEvent);

  // ═══ FACTOS E OPINIÕES SEGUEM CAMINHOS DIFERENTES ═══
  //
  // Uma notícia verificada ("Carrick confirmou queixa física") entra no
  // modelo como qualquer outro dado. Uma OPINIÃO de especialista não pode:
  // para saber se ela acrescenta alguma coisa, é preciso primeiro saber o
  // que o modelo pensa sozinho. Se a opinião entrasse no cálculo desde o
  // início, estaria a contaminar a própria referência contra a qual
  // queremos medi-la.
  //
  // Por isso: os factos entram no `buildScoredPlayers`; as opiniões são
  // cruzadas com o resultado e aplicadas depois, com o peso descontado pela
  // novidade. Ver lib/expertviews.ts.
  const factInsights = triaged.active.filter((n) => !isExpertView(n));
  const expertOpinions = triaged.active.filter(isExpertView);
  const activeInsights = factInsights;

  // A época passada (prior das taxas) e a elite (consenso dos melhores),
  // ambas recolhidas pelo cron e lidas do Redis. Sem elas a página funciona
  // exatamente como antes.
  const rawScored = buildScoredPlayers(
    bootstrap,
    fixtures,
    fromEvent,
    5,
    oddsMatches,
    activeInsights,
    undefined,
    lastSeasonTable,
    experimentalRecentMinutes ? recentMinutes : null
  );

  const levelled = applyCalibration(rawScored, learning.calibration);

  // ═══ A LARGURA, QUE É UM DEFEITO DIFERENTE DO NÍVEL ═══
  //
  // `applyCalibration` acima corrige o NÍVEL de cada posição com um
  // multiplicador. O backtest desta app mede um segundo desvio, maior e de
  // outra natureza: o modelo separa os jogadores num intervalo de oito
  // pontos onde a realidade os separa em dois (inclinação incondicional
  // 0,45 ± 0,06; entre titulares indiscutíveis, r² 0,002).
  //
  // Isto não muda a ordem de ninguém. Muda quanto vale a pena PAGAR por uma
  // diferença — e o hit de -4 é um número exato a ser comparado com um
  // ganho que vinha ao dobro da largura. Ver lib/dispersion.ts.
  const dispersionCorrection = computeDispersionCorrection(
    backtest
      ? {
          regression: backtest.metrics.unconditionalRegression,
          perEventSlopes: backtest.metrics.perEventSlopes,
        }
      : null,
    backtest ? backtest.metrics.events.length : 0
  );
  const dispersion = applyDispersionCorrection(levelled, dispersionCorrection);
  const emptyJobs=jobsWithoutResult.filter(j=>!lastSeasonTable.size||!j.label.toLowerCase().includes("época passada"));
  const verified=validProspectiveMinutesSnapshot(recentMinutes,fromEvent,bootstrap.events.find(e=>e.id===fromEvent)?.deadline_time??"");
  const scored = experimentalRecentMinutes?dispersion.applied:dispersion.applied.map(p=>refine(p,fromEvent,
    verified?recentMinutes?.players[String(p.element.id)]?.minutes??[]:[],lastSeasonTable,fixtures,correction)).sort((a,b)=>b.expectedPoints-a.expectedPoints);

  const unavailable=new Map<number,ScoredPlayer[]>();
  for (const p of scored) if (p.element.chance_of_playing_next_round===0 && p.element.minutes>=450) {
    const group=unavailable.get(p.team.id)??[];
    group.push(p);
    unavailable.set(p.team.id,group);
  }
  for(const p of scored){
    const history=verified?recentMinutes?.players[String(p.element.id)]:null;
    const mates=(unavailable.get(p.team.id)??[]).filter(x=>x.element.id!==p.element.id).map(x=>x.element.web_name);
    p.contextForm={role:roleHistory?.[p.element.id],minutes:history?.minutes.slice(-5)??[],absent:mates,previous:lastSeasonTable.get(p.element.id)?.xg90};
  }
  // As opiniões externas entram AQUI, sobre um modelo já formado. O
  // resultado do cruzamento é guardado para o ecrã: a contagem de
  // concordâncias é tão importante como a de discordâncias, porque sem
  // denominador "discordaram três vezes" não quer dizer nada.
  const expertCheck = applyExpertViews(scored, expertOpinions);

  // ---- league standings (optional) --------------------------------------
  let leagueName: string | null = null;
  let leagueResults: {
    id: number;
    entry: number;
    entry_name: string;
    player_name: string;
    rank: number;
    total: number;
  }[] = [];
  let leagueError: string | null = null;
  let leagueComplete = true;
  const { table:leagueStandingsRaw, chips:leagueChipState, rivals:publicSquads }=league;
  if(leagueStandingsRaw) {
    leagueName=leagueStandingsRaw.league.name;
    leagueResults=leagueStandingsRaw.results;
    leagueComplete=leagueStandingsRaw.complete;
  } else if(view!=="sistema") {
    leagueError="Não foi possível carregar esta liga. Uma liga privada pode exigir sessão autenticada.";
  }
  const myLeagueRank =
    leagueResults.find((r) => r.entry === myTeamIdNum)?.rank ?? null;

  // ---- Camada 2: simulation against the real rivals ---------------------
  // `finished` (bonus confirmed, stats final) is the right gate for the
  // learning layers, which must never settle a gameweek on provisional
  // points. It is the WRONG gate for reading squads — see lastPublishedEvent.

  let outlook: LeagueOutlook = {
    available: false,
    reason:
      "A simulação contra os rivais só arranca quando houver uma jornada fechada — antes disso a FPL não publica o onze de ninguém.",
    squadsFromEvent: null,
    gameweeksRemaining: Math.max(0, 38 - fromEvent),
    runs: 0,
    me: null,
    rivals: [],
    posture: NEUTRAL_POSTURE,
  };
  if (lastPublishedEvent >= 1 && leagueStandingsRaw) {
    outlook = simulateLeague(publicSquads.map(s=>s.temporary?{...s,xi:s.projectionXi??[],captainId:null}:s), scored, {
      currentEvent: fromEvent,
      squadsFromEvent: lastPublishedEvent,
    });
  }

  // Camada 2 sets the posture; Camada 3 nudges it with what the season has
  // actually been rewarding. The result is one number, and it goes straight
  // into the optimizer's objective rather than being printed for someone to
  // act on by hand.
  const posture = applyLearningTilt(
    outlook.posture,
    learning.postureTilt,
    learning.postureTiltReason
  );
  const effectiveOutlook: LeagueOutlook = { ...outlook, posture };

  // ---- the real team, not a hypothetical one ---------------------------
  // Every recommendation before v1.26 was built for a £100.0m blank slate.
  // In a running season the budget is the squad's own value plus the bank,
  // and the freedom to change it is one transfer a week.
  const budgetM = squadState.available ? squadState.totalBudgetM : 100;

  // Full-model same-squad shadow, limited to the analysis view to avoid
  // repeating a 600-player score pass on the everyday dashboard. This DOES
  // NOT change live decisions or claim hypothetical xP equals observed points.
  const minuteDecisionComparison = view === "analisar" &&
    validProspectiveMinutesSnapshot(recentMinutes,fromEvent,
      bootstrap.events.find(e=>e.id===fromEvent)?.deadline_time??"") &&
    squadState.available && squadState.owned.length === 15 && !experimentalRecentMinutes
    ? compareMinutesDecisions(
        scored,
        applyDispersionCorrection(
          applyCalibration(buildScoredPlayers(
            bootstrap,fixtures,fromEvent,5,oddsMatches,activeInsights,
            undefined,lastSeasonTable,recentMinutes
          ),learning.calibration),dispersionCorrection).applied,
        squadState.owned.map(p=>p.elementId),posture.beta)
    : null;



  if (minuteDecisionComparison && process.env.VERCEL_ENV==="production" &&
    teamId===Number(DEFAULT_TEAM_ID) && !experimentalRecentMinutes) {
    await captureFrozenMinutesPair(makeFrozenPair(fromEvent,
      bootstrap.events.find(e=>e.id===fromEvent)?.deadline_time??"",
      minuteDecisionComparison,squadState.owned.map(p=>p.elementId)));
  }

  const differentials = findDifferentials(scored, 10, 8);
  const { risers, fallers } = buildPriceWatch(bootstrap, 8);
  const newsWatch = buildNewsWatch(bootstrap, 15);

  // ---- season calendar: international breaks, doubles, blanks ----------
  const calendar = readCalendar(bootstrap.events, bootstrap.teams, fixtures, fromEvent);

  // ---- what to actually do before the deadline -------------------------
  const transferPlanOpts = {
    beta: posture.beta,
    currentEvent: fromEvent,
    likelyRisers: risers.map((r) => r.element.id),
    likelyFallers: fallers.map((r) => r.element.id),
    calendar,
  };
  // Elite ownership is evidence about PAST successful squads, not a causal
  // requirement for a future Wildcard. No auto-forcing into the solver:
  // explicit ?incluir= remains available for user-directed scenarios.
  const ownedIdSet = new Set(squadState.owned.map((o) => o.elementId));
  const eliteMissing = eliteGaps(elite, scored, ownedIdSet);
  // eslint-disable-next-line react-hooks/purity
  const plannerStartedAt = performance.now();
  const standardView=teamId===Number(DEFAULT_TEAM_ID)&&!keepIds.length&&!includeIds.length&&!sp.perfil&&!experimentalRecentMinutes&&
    (view==="hoje"||view==="simular");
  const solve=standardView && nextEvent && !getFplDataHealth().degraded
    ? standardPlan.bind(null,Date.parse(nextEvent.deadline_time)) : planTransfers;
  const baseline:ReturnType<typeof planTransfers> = planning ? solve(scored, squadState, {
    exactFreeSizes:standardView,
    ...transferPlanOpts,
    keepIds,
    includeIds,
    defaultIncludeIds: [],
    wildcardProfile,
  }) : {available:false,reason:null,hold:null,plans:[],recommended:null,wildcard:null,
    scenarios:[],shortTerm:"",mediumTerm:"",longTerm:""};
  // eslint-disable-next-line react-hooks/purity
  const plannerDurationMs = Math.round(performance.now() - plannerStartedAt);
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now();
  const upcomingEvent = bootstrap.events.find(
    (e) => !e.finished && new Date(e.deadline_time).getTime() > nowMs
  );
  // Historic single-owner records belong only to the default team;
  // never present them as the selected public Team ID's performance.
  const wc=baseline.scenarios.find(x=>x.chip==="wildcard")?.plan;
  if(baseline.wildcard&&wc&&!wcSafe(fromEvent,wc.bankAfterM,baseline.wildcard.gain,wc.moves.length,baseline.hold?.squad.filter(x=>min(x)<35).length??0)){
    baseline.wildcard.advise=false;
    baseline.wildcard.text="Guarda o Wildcard. Compara primeiro a recuperação gradual, os minutos previstos e a verba por utilizar.";
    const scenario=baseline.scenarios.find(x=>x.chip==="wildcard");
    if(scenario){scenario.advised=false;scenario.verdict=baseline.wildcard.text}
    if(baseline.recommended?.key==="wildcard")baseline.recommended=baseline.hold;
  }

  // The unrestricted ideal squad is a fallback and a sandbox utility.
  // Never run this second optimizer just to populate an unused button.
  const needIdeal=(planning&&!baseline.recommended)||(view==="analisar"&&sp.detalhe==="1")||
    (view==="simular"&&sp.ideal==="1");
  const { squad, starters, totalCost, method: squadMethod } =
    needIdeal ? buildOptimalSquad(scored,budgetM,posture.beta)
    : {squad:[] as ScoredPlayer[],starters:[] as ScoredPlayer[],totalCost:0,method:""};
  const { captain, viceCaptain } = pickCaptain(starters, posture.beta);
  const squadRisk = computeSquadRisk(starters);
  const rankProfile = computeSquadRankProfile(starters, scored);
  const bench = orderBench(squad.filter((p) => !starters.includes(p)));

  // ---- chips: Bench Boost, Triple Captain, Free Hit ---------------------
  // Uses the RECOMMENDED squad when there is one — a Bench Boost is worth
  // what the bench you will actually field scores, not what today's bench
  // would have scored before the transfer.
  // O valor de cada chip em cada jornada do horizonte visível. Reescala
  // cada jogador pela qualidade do calendário dessa semana — o que capta
  // exatamente as duas coisas que decidem um chip: brancas (zero jogos) e
  // duplas (dois).
  const fh=baseline.scenarios.find(x=>x.chip==="freehit"&&x.available&&x.plan?.feasible&&x.plan.bankAfterM>=0);
  const allowFH=!!fh?.plan&&!squadState.chips.some(x=>x.name==="freehit"&&x.usedAtEvents.includes(fromEvent-1));
  function policy(plan:WeeklyPlan|null,proposal?:string){
    const xi=plan?.xi??starters,reserves=plan?.bench??bench,leader=plan?.captain??captain;
    const projections=projectChipsByEvent(xi,reserves,expectationsByTeamForDisplay,fromEvent,expiry(fromEvent)-fromEvent+1,leader);
    const recommendations=oneChip(planChips({currentEvent:fromEvent,chips:squadState.chips,xi,bench:reserves,captain:leader,calendar,
      leagueChips:leagueChipState.available?leagueChipState.summaries:undefined,projections}),fromEvent,plan?.key==="wildcard");
    const free=recommendations.find(x=>x.chip==="freehit");
    if(free){
      if(!allowFH||!fh?.plan){free.verdict="indisponível";free.valueNow=0;free.reason="Sem Free Hit válido nesta jornada."}
      else{
       const top=leaders(fh.plan.xi)[0]?.captain??fh.plan.captain;
       free.valueNow=Math.max(0,fh.plan.xiNextPoints+(top?.expectedPointsNext??0)-(plan?.xiNextPoints??0)-(leader?.expectedPointsNext??0)+(plan?.hitCost??0));
      }
    }
    const dates=fullCalendar({currentEvent:fromEvent,chips:squadState.chips,projections,wildcardAdvised:plan?.key==="wildcard",eliteGaps:eliteMissing.length},recommendations,proposal);
    return {projections,recommendations,dates};
  }
  const initial=baseline.recommended;
  const choosePair=(p:WeeklyPlan)=>{
    const duo=leaders(p.xi,Math.max(-1,Math.min(1,posture.beta)),elite?.event===lastPublishedEvent?elite.cap:{})[0];
    return duo?{...p,captain:duo.captain,viceCaptain:duo.vice}:p;
  };
  const wait=baseline.hold?choosePair(baseline.hold):null;
  const terms=(p:WeeklyPlan,chip?:string)=>{
    const d=policy(p,chip).dates;
    return {chip:d.slots.find(x=>x.event===fromEvent)?.chip??null,edge:d.edge};
  };
  const evaluate=(p:WeeklyPlan,h:WeeklyPlan,chip?:string)=>assessPlan(p,h,terms(p,chip),terms(h),squadState.freeTransfers,fromEvent-1);
  const proposed=initial?choosePair(initial):null;
  const preflight=standardView&&wait&&proposed&&squadState.available?evaluate(proposed,wait):null;
  const comparison=standardView&&wait&&squadState.available&&!getFplDataHealth().degraded?compareFreePlans(wait,
    [...(baseline.byTransferCount??[]),...baseline.plans].map(p=>p?choosePair(p):null),
    squadState.freeTransfers,p=>evaluate(p,wait)):null;
  const priority=preflight?.ok&&proposed&&(proposed.key==="wildcard"||
    (proposed.key==="com-hit"&&(preflight.utility??preflight.score)>(comparison?.winner?.report.utility??0)));
  const original=priority?proposed:comparison?.winner?.plan??(preflight&&!preflight.ok&&wait?wait:proposed);
  const comparedPlans=comparison?.rows.flatMap(r=>r.best?[r.best.plan]:[])??[];
  const ftRows=comparison?.rows.map(r=>({n:r.count,livresDepois:r.left,
    trocas:r.best?.plan.moves.map(m=>m.out.element.web_name+" → "+m.in.element.web_name)??null,
    ...r.best?.report}))??[];
  const deferral=planDeferral(scored,squadState,{...baseline,recommended:original},transferPlanOpts);
  const review=(p:WeeklyPlan,chip:string|undefined,updates:ScoredPlayer[],proof:Proof[])=>{
    if(!wait||!original)throw Error("Sem plantel de referência");
    const ids=new Set(proof.map(x=>x.id));
    const updated=new Map(scored.map(x=>[x.element.id,x]));
    for(const x of updates)if(ids.has(x.element.id))updated.set(x.element.id,x);
    const h=reprice(wait,updated);
    const ref=reprice(original,updated);
    const offer=reprice(p,updated);
    const correction=h.xiWindowPoints-wait.xiWindowPoints;
    ref.netGainVsHold-=correction;
    offer.netGainVsHold=Math.min(p.netGainVsHold,offer.xiWindowPoints-h.xiWindowPoints-offer.hitCost);
    if(offer.moves.length)offer.requiredEdge=Math.max(offer.requiredEdge,
      offer.key==="wildcard"?baseline.wildcard?.requiredGain??Infinity:
      decisionMargin(offer.key,offer.confidence,fromEvent-1,offer.moves.length));
    const requested=terms(offer,chip),referenceTerms=terms(ref);
    const challenger=evaluate(offer,h,chip);
    const model=evaluate(ref,h);
    if(challenger.scenario){offer.requiredEdge=challenger.scenario.margin;offer.netGainVsHold=challenger.gain;}
    // A mathematical preference is not a veto. Only executable, priced
    // alternatives enter the anonymised comparison. Paid hits stay guarded.
    const finite=[challenger.today,challenger.score,challenger.gain,offer.netGainVsHold,offer.requiredEdge,
      ...offer.xi.map(x=>x.expectedPointsNext)].every(Number.isFinite);
    const consistent=(!chip||chip==="auto"||(chip==="esperar"?requested.chip===null:chip===requested.chip))&&
      requested.chip===challenger.chip&&referenceTerms.chip===model.chip;
    // A Free Hit uses a separate, temporary XI. Never adjudicate it on
    // permanent line-ups or approve a conflicting pair of chips.
    const temporaryRoster=requested.chip==="freehit"||referenceTerms.chip==="freehit";
    const safe=finite&&consistent&&!temporaryRoster&&legal(offer,h,squadState.freeTransfers)&&!offer.unguarded&&
      (offer.key==="wildcard")===(challenger.chip==="wildcard")&&
      (!offer.hitCost||challenger.ok)&&
      (!chip||chip==="auto"||chip==="esperar"||squadState.chips.some(x=>x.name===chip&&x.remaining>0));
    const sameRoster=offer.squad.every(p=>ref.squad.some(x=>x.element.id===p.element.id));
    const delta=sameRoster?challenger.today-model.today+terms(offer,chip).edge-terms(ref).edge:
      (challenger.utility??challenger.score)-(model.utility??model.score);
    return {safe,reason:safe?"":temporaryRoster?"Free Hit exige um onze temporário. Prevalece o plano do modelo.":!consistent?"Chip incompatível com o calendário. Prevalece o modelo.":challenger.reason||"A proposta não cumpre as regras de plantel ou de chips.",
      delta,model,challenger,reference:ref,plan:offer,hold:h};
  };
  const eligible=standardView && upcomingEvent?.id===fromEvent && squadState.available &&
    original?.feasible && !getFplDataHealth().degraded;
  const originalCaptain=original?.captain;
  const originalVice=original?.viceCaptain?.element.id===originalCaptain?.element.id?original?.captain:original?.viceCaptain;
  const decision=eligible&&original&&baseline.hold&&upcomingEvent?await decideWeekly({
    review,recentStarts:verified?recentMinutes?.players:undefined,
    fixtures:fixtures.filter(f=>f.event===fromEvent),
    wc:wc&&baseline.wildcard&&baseline.scenarios.some(x=>x.chip==="wildcard"&&x.available)&&wc.feasible&&wcSafe(fromEvent,wc.bankAfterM,baseline.wildcard.gain,wc.moves.length,baseline.hold.squad.filter(x=>min(x)<35).length)?{...wc,key:"wildcard"}:undefined,
    freeHitGain:baseline.scenarios.find(x=>x.chip==="freehit"&&x.available)?.gainNext,expectations:expectationsByTeamForDisplay,state:squadState,odds:!!oddsMatches?.length,event:fromEvent,now:nowMs,deadline:upcomingEvent.deadline_time,plan:original,
    hold:wait??baseline.hold,comparedPlans,ftRows,alternatives:[...baseline.plans,...(baseline.smallerPlans??[])],
    captain:originalCaptain,vice:originalVice,elite,rivals:publicSquads,news:externalResearch,
    events:bootstrap.events,free:squadState.freeTransfers,deferral,pool:scored,previous:lastPublishedEvent
  }):null;
  const selected=decision?.selected;
  const finalPlan=selected?{...selected.plan,captain:selected.captain,viceCaptain:selected.vice,
    rationale:decision?.reason??selected.plan.rationale}:original;
  const transferAdvice=(selected||comparison||preflight&&!preflight.ok)&&finalPlan?{...baseline,recommended:finalPlan,
    wildcard:baseline.wildcard?{...baseline.wildcard,advise:finalPlan.key==="wildcard"}:baseline.wildcard,
    scenarios:baseline.scenarios.map(x=>x.chip!=="wildcard"?x:{...x,advised:finalPlan.key==="wildcard",verdict:finalPlan.key==="wildcard"?"Wildcard aprovado na comparação conjunta.":"Guarda o Wildcard."}),
    plans:[finalPlan,...comparedPlans.filter(p=>p.moves.length!==finalPlan.moves.length),
      ...baseline.plans.filter(p=>p.key!==finalPlan.key&&(!comparison||p.key!=="gratuitas"&&p.key!=="manter"))],
    mediumTerm:deferral?.deferredMoves.length?
      "Se guardares as transferências, a simulação admite "+deferral.freeNextWeek+" livres na próxima jornada. Reavalia preços e minutos antes de avançar.":"Reavalia o calendário e as notícias após a jornada."}:baseline;

  const policyShadow = compareTransferPolicies(transferAdvice.plans, transferAdvice.recommended);
  if (plannerDurationMs > 3000) {
    console.warn("fpl:slow-transfer-planner", {
      durationMs: plannerDurationMs,
      gw: fromEvent,
      players: scored.length,
      solutions: transferAdvice.plans.length,
    });
  }

  // Search across sequential gameweeks ONLY in the simulator. Each week's
  // independently recomputed model uses today's information and the actual
  // fixture week (not a flat five-week average).
  const expandPeriods=view==="simular" && (sp.horizonte!==undefined || sp.comparar==="1" || sp.minutos!==undefined);
  const periodParams:Record<string,string>={horizonte:String(requestedHorizon)};
  const idealParams:Record<string,string>={ideal:"1"};
  for(const name of ["manter","incluir","perfil","chip"]) {
    const value=sp[name];
    if(typeof value==="string")periodParams[name]=idealParams[name]=value;
  }
  if(experimentalRecentMinutes)idealParams.minutos="recentes";
  if(expandPeriods)idealParams.horizonte=String(requestedHorizon);
  const periodForecasts = expandPeriods && squadState.available
    ? [
        { event: fromEvent, players: scored },
        ...Array.from({ length: Math.max(0, Math.min(requestedHorizon, 39 - fromEvent) - 1) },
          (_, k) => fromEvent + k + 1).map(event => ({
            event,
            players: applyDispersionCorrection(
              applyCalibration(buildScoredPlayers(
                bootstrap, fixtures, event, 1, oddsMatches, activeInsights, undefined, lastSeasonTable,
                experimentalRecentMinutes ? recentMinutes : null
              ), learning.calibration), dispersionCorrection).applied,
          })),
      ]
    : [];
  const multiPeriod = periodForecasts.length > 0
    ? await cachedMultiPeriod(squadState, periodForecasts, {
        horizon: periodForecasts.length, beamWidth: 10,
      })
    : null;

  // Three bounded searches are opt-in: avoid extra solver work on ordinary
  // simulation visits, and never perform them on the homepage.
  const firstWeekComparison = view==="simular" && sp.comparar==="1" &&
    periodForecasts.length>0 && squadState.available
    ? await cachedFirstWeekStrategies(squadState,periodForecasts,{
        horizon:periodForecasts.length,beamWidth:10
      })
    : null;

  // ---- how the last/current gameweek actually went ---------------------
  const gwReview=results?.[4] ?? {
          available: false,
          reason:
            "A época ainda não começou — não há jornada para rever. Esta secção preenche-se sozinha depois da primeira bola rolar.",
          event: null,
          finished: false,
          hadStoredPredictions: false,
          predictedTotal: 0,
          actualTotal: 0,
          delta: 0,
          averageScore: null,
          players: [],
          benchPoints: 0,
          transfersMade: 0,
          transferCost: 0,
          captain: null,
          verdict: "",
        };

  // ---- tracking (all optional, all no-ops without Redis) ----------------
  const mayCaptureBenchmarks = process.env.VERCEL_ENV === "production";
  if (view!=="sistema") await Promise.all([
    upcomingEvent && mayCaptureBenchmarks && !experimentalRecentMinutes ? snapshotIfMissing(scored, upcomingEvent.id) : Promise.resolve(),
    upcomingEvent && mayCaptureBenchmarks && !experimentalRecentMinutes && teamId === Number(DEFAULT_TEAM_ID)
      ? saveForwardSnapshot(scored, bootstrap.elements, upcomingEvent.id, upcomingEvent.deadline_time,
          squadState.available ? squadState.owned.map((p) => p.elementId) : [])
      : Promise.resolve(),
    upcomingEvent && mayCaptureBenchmarks && !experimentalRecentMinutes && teamId === Number(DEFAULT_TEAM_ID)
      ? captureMinuteBenchmark(scored, recentMinutes, upcomingEvent.id, upcomingEvent.deadline_time)
      : Promise.resolve(),
    upcomingEvent && mayCaptureBenchmarks && !experimentalRecentMinutes ? snapshotStrategies(rawScored, upcomingEvent.id) : Promise.resolve(),
    // Per-player predictions for the gameweek review. Written BEFORE the
    // deadline because reconstructing them afterwards is not a test the
    // model could ever fail.
    // `scored` e não `rawScored`: o registo tem de guardar os números que o
    // Pedro viu e sobre os quais decidiu. Guardar os números crus enquanto
    // o ecrã mostra os corrigidos faria a camada de aprendizagem medir uma
    // previsão que ninguém usou — e corrigir duas vezes o mesmo desvio.
    upcomingEvent && mayCaptureBenchmarks && !experimentalRecentMinutes ? snapshotPredictions(scored, upcomingEvent.id) : Promise.resolve(),
  ]);
  // O backtest corria todas as noites e o resultado morria no Redis: nada
  // na app o lia. A pergunta "posso confiar neste modelo?" tinha resposta
  // guardada e invisível.
  // (`backtest` é lido antes da pontuação: a correção de largura precisa
  // dele para existir.)

  // ---- schedule anomalies ----------------------------------------------
  const scheduleHorizon = Math.min(fromEvent + 14, 38);
  const scheduleAnomalies = findScheduleAnomalies(
    bootstrap.teams,
    fixtures,
    fromEvent,
    scheduleHorizon
  );
  const teamById = new Map(bootstrap.teams.map((t) => [t.id, t]));
  const anomaliesByEvent = new Map<number, { doubles: string[]; blanks: string[] }>();
  for (const a of scheduleAnomalies) {
    const team = teamById.get(a.teamId);
    if (!team) continue;
    if (!anomaliesByEvent.has(a.event)) {
      anomaliesByEvent.set(a.event, { doubles: [], blanks: [] });
    }
    const bucket = anomaliesByEvent.get(a.event)!;
    (a.type === "double" ? bucket.doubles : bucket.blanks).push(team.short_name);
  }
  const scheduleEvents = Array.from(anomaliesByEvent.keys()).sort((a, b) => a - b);

  const byPos = (id: number, n = 8) =>
    scored.filter((p) => p.element.element_type === id).slice(0, n);

  // The one sentence the whole page exists to produce. Kept short enough to
  // read at a glance; the full reasoning lives in the panel below it.
  // A elite anterior é sinal de contexto; não obriga a copiar a capitania
  // noutra jornada. Quando a diferença é pequena, a incerteza é explícita.
  const referenceCaptain = chooseCaptainWithElite(
    transferAdvice.recommended?.xi ?? starters,
    transferAdvice.recommended?.captain ?? captain,
    elite,
    captainOverrideMargin(backtest?.metrics.mae)
  );
  const captainDecision=selected?{...referenceCaptain,captain:selected.captain,reason:decision?.armband??referenceCaptain.reason}:referenceCaptain;
  let decisionCaptain = selected?.captain??original?.captain??captainDecision.captain;
  // O VICE PASSA A ESTAR NO CABEÇALHO, AO LADO DO CAPITÃO.
  //
  // É uma decisão que se toma na mesma altura, no mesmo ecrã da FPL, e que
  // estava enterrada no meio dos planos. Ganha o seu lugar agora por dois
  // motivos: até à v1.41 era escolhido ao acaso (o termo do seguro valia
  // zero para um capitão indiscutível, e ficava o primeiro do array), e um
  // número que ninguém vê é um número que ninguém verifica.
  const modelVice = transferAdvice.recommended?.viceCaptain ?? viceCaptain;
  // Se a elite levou a braçadeira para o vice do modelo, o vice passa a ser
  // o capitão do modelo — a segunda melhor opção continua lá.
  let decisionVice =
    modelVice && decisionCaptain && modelVice.element.id === decisionCaptain.element.id
      ? captainDecision.modelChoice
      : modelVice;
  let decisionHeadline = (() => {
    const plan = transferAdvice.recommended;
    if (!plan) {
      return "Ainda sem plantel teu publicado — este é o onze que o modelo escolheria hoje.";
    }
    if (plan.transfers === 0) return "Não faças nenhuma transferência esta jornada.";
    // Listing every swap works for one or two. Beyond that it stops being an
    // instruction and becomes a paragraph — which is exactly what happened on
    // a wildcard plan, where five names and five arrows ran off the line.
    if (plan.transfers > 2) {
      return plan.key === "wildcard"
        ? `Joga o Wildcard — ${plan.transfers} transferências, detalhadas em baixo.`
        : `${plan.transfers} transferências, detalhadas em baixo.`;
    }
    return plan.moves
      .map((m) => `${m.out.element.web_name} → ${m.in.element.web_name}`)
      .join("  ·  ");
  })();

  const isPreseason = scored[0]?.isPreseason ?? true;
  const {projections:chipProjections,recommendations:chipAdvice,dates:chipCalendar}=policy(transferAdvice.recommended,selected?decision?.chip:undefined);
  const modelPolicy=selected?policy(original):{dates:chipCalendar};
  const modelChip=modelPolicy.dates.slots.find(x=>x.event===fromEvent)?.chip??null;
  const fhLeaders=fh?.plan?leaders(fh.plan.xi)[0]:undefined;
  const control=modelChip==="freehit"&&fh?.plan?{...fh.plan,captain:fhLeaders?.captain??fh.plan.captain,viceCaptain:fhLeaders?.vice??fh.plan.viceCaptain,hitCost:0,hits:0}:original;
  const xiExpected=starters.reduce((s,p)=>s+p.expectedPointsNext,0);
  const ownedScored=scored.filter(p=>ownedIdSet.has(p.element.id));
  const eliteLookup = (id: number) => (elite ? eliteOwn(elite, id) : null);
  const scenarioCandidates = view==="simular" && squadState.available
    ? includeCandidates(scored, ownedIdSet, eliteLookup)
    : [];
  // Expensive independent whole-squad comparisons are explicit opt-in,
  // never recomputed for every visitor or scheduled capture.
  const wildcardEvidence = results?.[3];
  const wildcardAlternatives = view === "simular" && sp.comparar === "1" && squadState.available
    ? optimizeWildcardBaselines(scored,squadState,{
        ...transferPlanOpts,keepIds,includeIds
      },wildcardProfile)
    : null;
  // Never store what-if experiments from previews, other managers, or postdeadline.
  if (wildcardAlternatives && upcomingEvent && mayCaptureBenchmarks &&
      teamId === Number(DEFAULT_TEAM_ID) && !experimentalRecentMinutes &&
      keepIds.length === 0 && includeIds.length === 0 && wildcardProfile === "equilibrado") {
    const mainWildcard = toScenarioViews(transferAdvice.scenarios,
      squadState.owned.map(o=>o.elementId),eliteLookup).find(s=>s.chip==="wildcard");
    try {
      await captureWildcardExperiment(freezeWildcardExperiment(upcomingEvent.id,
        upcomingEvent.deadline_time,mainWildcard,wildcardAlternatives,nowMs));
    } catch { console.warn("wildcard-prospective-capture-failed"); }
  }
  // O conselho desta jornada fica registado até ao deadline (lib/decisions.ts).
  const temporary=allowFH&&chipAdvice.some(x=>x.chip==="freehit"&&x.verdict==="jogar")?fh?.plan:null;
  if(temporary){
    const pair=leaders(temporary.xi)[0];
    decisionCaptain=pair?.captain??temporary.captain;
    decisionVice=pair?.vice??temporary.viceCaptain;
    decisionHeadline="Free Hit · equipa só para esta jornada";
  }
  const advisedPlan=temporary?{...temporary,captain:decisionCaptain,viceCaptain:decisionVice,hitCost:0,hits:0}:transferAdvice.recommended;
  const riskMove=advisedPlan?.moves.find(m=>min(m.out)<60&&min(m.out)>0);
  const riskText=riskMove?"Confirma "+riskMove.out.element.web_name+" antes de vender. A previsão é de "+Math.round(min(riskMove.out))+" min. "+(riskMove.out.element.news||"Sem confirmação individual da FPL."):"";
  const gateReport=decision?.gate;
  const finalCheck=selected&&gateReport?gateReport.challenger:standardView&&wait&&advisedPlan&&!temporary?evaluate(advisedPlan,wait):null;
  const comparisonPanel=comparison&&<details className="my-3 rounded-xl border border-border p-3 text-xs">
    <summary className="cursor-pointer font-semibold">Comparar {ftRows.map(r=>r.n).join(" / ")} transferências livres</summary>
    <p className="my-2 text-text-muted">Cenários antes do parecer da IA. A margem desce com o saldo de livres. Só comparamos as opções permitidas pelo orçamento e pelo plantel permanente.</p>
    {ftRows.map(r=><div key={r.n} className="border-t border-border py-2 leading-relaxed">
      <b>{r.n} · {r.trocas===null?"Sem solução válida":r.trocas.join(" · ")||"Manter"}</b>
      {r.trocas!==null&&<><span> · {fromEvent<38?<>{r.livresDepois} {r.livresDepois===1?"livre":"livres"} na J{fromEvent+1}</>:"Fim de época"}</span>
      <p>J{fromEvent} · {r.today?.toFixed(1)} pts com braçadeira. Cinco jornadas · {r.gain?.toFixed(1)} pts sem braçadeira ou chip.</p>
      {r.scenario&&r.n>0&&<p>Adverso {r.scenario.downside.toFixed(1)} · central {r.gain?.toFixed(1)} · favorável {r.scenario.upside.toFixed(1)} · média {r.scenario.expected.toFixed(1)} · margem {r.scenario.margin.toFixed(2)} pts. Peso dos cenários negativos {Math.round(100*r.scenario.negative)}%.</p>}
      <p>Valor líquido {r.utility?.toFixed(2)} pts, incluindo capitão, chip e reserva de {r.scenario?.reserve.toFixed(2)} pts pelas livres gastas. {r.reason||(comparison.winner?.plan.moves.length===r.n&&!priority?"Escolha do modelo.":"")}</p></>}
    </div>)}
    <p className="text-text-muted">Pesos assumidos de 25% / 50% / 25%. No cenário adverso, reforços rendem menos 20% e titulares vendidos com poucos minutos recuperam. No favorável, os reforços rendem mais 10%. As probabilidades ainda não foram calibradas.</p>
  </details>;
  const shadowPlan = selectShadowTransferPlan(transferAdvice.plans);
  const advisedChip = temporary?"freehit":advisedPlan?.key==="wildcard" ? "wildcard" :
    chipAdvice.find(c=>c.verdict==="jogar")?.chip ?? null;
  // Keep the side conversation separate from the recorded matchweek decision.
  const askConfig=eligible&&upcomingEvent&&advisedPlan&&wait&&!getFplDataHealth().degraded&&mayCaptureBenchmarks?
    await publishAsk({event:fromEvent,previous:lastPublishedEvent,deadline:upcomingEvent.deadline_time,at:nowMs,
      team:String(teamId),pool:decision?.askPool??scored,state:squadState,hold:decision?.checkedHold??wait,plan:advisedPlan,chip:advisedChip,run:decision?.run,
      calendar:chipCalendar.slots.map(({event,chip})=>({event,chip})),news:decision?.askEvidence,
      recent:verified?recentMinutes?.players:undefined,elite:elite?.event===lastPublishedEvent?elite:null,rivals:publicSquads},
      await authenticated((await cookies()).get(askCookie)?.value).catch(()=>false)).catch(()=>null):null;
  const askPanel=askConfig?<AskFPL config={askConfig}/>:standardView&&mayCaptureBenchmarks?
    <p id="perguntar" className="mb-4 text-xs text-text-muted">Perguntas à IA indisponíveis nesta atualização. <a className="underline" href={viewHref(teamId,view)}>Atualizar dados</a></p>:null;
  if (upcomingEvent && mayCaptureBenchmarks && standardView && squadState.available && advisedPlan && lineOf(advisedPlan,advisedChip) && !getFplDataHealth().degraded) {
    if(control&&baseline.hold)await freezeWeekly({archive:{...decision?.archive,preflight,finalCheck,ftRows},event:fromEvent,deadline:upcomingEvent.deadline_time,plan:advisedPlan,chip:advisedChip,hold:baseline.hold,model:control,modelChip,ai:!!selected,state:squadState,sources:decision?.sources??[],pool:scored,tokens:decision?.tokens??0}).catch(()=>console.warn("snapshot unavailable"));
    await recordAdvice(
      {
        event: upcomingEvent.id,
        at: new Date().toISOString(),
        captain: decisionCaptain?.element.id ?? null,
        vice: decisionVice?.element.id ?? null,
        xi: (advisedPlan?.xi ?? starters).map((p) => p.element.id),
        bench: (advisedPlan?.bench ?? bench).map((p) => p.element.id),
        transfers: (advisedPlan?.moves ?? []).map((m) => ({
          out: m.out.element.id,
          in: m.in.element.id,
        })),
        hitCost: advisedPlan?.hitCost ?? 0,
        chip: advisedChip,
        captainSource: selected&&!temporary?"IA":captainDecision.source,
        shadowPlan: shadowPlan ? {
          xi:shadowPlan.xi.map(p=>p.element.id),bench:shadowPlan.bench.map(p=>p.element.id),
          captain:shadowPlan.captain?.element.id??null,vice:shadowPlan.viceCaptain?.element.id??null,
          hitCost:shadowPlan.hitCost,
          transfers:shadowPlan.moves.map(m=>({out:m.out.element.id,in:m.in.element.id})),
        }:undefined,
        captainMaxXp: (advisedPlan?.xi ?? starters)
          .filter(p => Number.isFinite(p.expectedPointsNext))
          .slice().sort((a,b) => b.expectedPointsNext - a.expectedPointsNext ||
            a.element.id - b.element.id)[0]?.element.id ?? null,
        modelVersion:"weekly-strategy-2",predictedXi: advisedPlan?.xiNextPoints ?? xiExpected,
        teamId,
        holdBaseline: transferAdvice.hold
          ? {
              xi: transferAdvice.hold.xi.map((p) => p.element.id),
              bench: transferAdvice.hold.bench.map((p) => p.element.id),
              captain: transferAdvice.hold.captain?.element.id ?? null,
              vice: transferAdvice.hold.viceCaptain?.element.id ?? null,
            }
          : undefined,
      },
      upcomingEvent.deadline_time
    );
  }
  // v1.62 — A PÁGINA PESAVA 4,4 MB. Quase tudo era isto: os ~560 jogadores
  // completos (elemento da FPL inteiro, razões, risco, decomposição) eram
  // enviados para o browser porque o Shadow Team é um componente de
  // cliente. Ele só usa uma dúzia de campos; vai só isso.
  const shadowPlayers = (view === "simular" || view === "sistema" ? scored : []).map(
    (p) =>
      ({
        element: {
          id: p.element.id,
          element_type: p.element.element_type,
          web_name: p.element.web_name,
        },
        team: { id: p.team.id, short_name: p.team.short_name },
        positionShort: p.positionShort,
        priceM: p.priceM,
        score: p.score,
        expectedPoints: p.expectedPoints,
        expectedPointsNext: p.expectedPointsNext,
        pPlay: p.pPlay,
        ownershipPct: p.ownershipPct,
        risk: p.risk ? { sdIfPlays: p.risk.sdIfPlays } : undefined,
      }) as unknown as ScoredPlayer
  );
  const playerNames = new Map(bootstrap.elements.map((e) => [e.id, e.web_name]));

  return (
    <div className="min-h-full bg-bg text-text">
      <TeamPreferenceSync activeTeamId={teamId} explicit={sp.team !== undefined} />
      {/* ================= top bar =================
          One compact row plus the navigation. The previous header was 370px
          tall — a third of a laptop viewport — of which 150px was four
          bordered tiles reporting internal model state. Nothing above the
          fold answered a question anyone had. */}
      <header className="sticky top-0 z-30 topbar">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="flex items-center justify-between gap-4 py-2.5">
            <div className="flex min-w-0 items-baseline gap-2.5">
              <span className="eyebrow hidden text-white/40 sm:inline">
                FPL Command Center
              </span>
              <h1 className="truncate font-display text-lg font-bold tracking-tight md:text-xl">
                {nextEvent?.name ?? "Gameweek"}
              </h1>
              <span className="hidden truncate text-[11px] text-white/45 md:inline" title="Equipa usada por todas as recomendações">
                Team #{teamId}
              </span>
            </div>
            {nextEvent?.deadline_time && (
              <div className="flex shrink-0 items-center gap-3">
                <div className="hidden text-right sm:block">
                  <p className="eyebrow text-white/40">Deadline</p>
                  <p className="font-mono text-[11px] leading-tight text-white/55">
                    {new Date(nextEvent.deadline_time).toLocaleString("pt-PT", {
                      timeZone: "Europe/Lisbon",
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <CountdownTimer deadlineIso={nextEvent.deadline_time} />
              </div>
            )}
          </div>

          <nav aria-label="Áreas da aplicação" className="grid grid-cols-4 gap-1.5 pb-2">
            {([
              ["hoje", "Hoje"], ["simular", "Simular"],
              ["analisar", "Analisar"], ["sistema", "Sistema"],
            ] as const).map(([id, label]) => (
              <Link prefetch={false}
                key={id}
                href={viewHref(teamId, id)}
                aria-current={view === id ? "page" : undefined}
                className={`rounded-lg px-2 py-2.5 text-center text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  view === id ? "bg-accent text-accent-contrast" : "bg-white/5 text-white/70 hover:bg-white/10"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="brand-rule" />
      </header>

      <main data-view={view} className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-6 md:px-6">
        {/* Antes de tudo o resto: se os dados não são de agora, isso é a
            primeira coisa a saber, não uma nota de rodapé no fim. */}
        <StaleDataBanner health={getFplDataHealth()} now={nowMs} />
        {squadState.available && squadState.fromEvent!==lastPublishedEvent && <section className="rounded-xl border border-accent/40 bg-surface-2 p-4 text-sm">
          <details><summary>Free Hit na J{lastPublishedEvent} · plantel permanente da J{squadState.fromEvent}</summary>
          <p>As previsões usam os 15 jogadores anteriores ao Free Hit. O resultado da J{lastPublishedEvent} continua a contar. Orçamento estimado com base na J{squadState.fromEvent}. Confirma na FPL os preços de venda e as trocas ainda privadas.</p>
          <p className="mt-2 text-xs text-text-muted">{squadState.owned.map(p=>playerNames.get(p.elementId)).join(" · ")}</p></details>
        </section>}
        {view === "hoje" && (<>

        {/* ================= 1. o que fazer ================= */}
        <Section
          id="fazer"

          title="Plano da jornada"
          primary
        >
          <ActionHero ai={!!selected&&!temporary}
            headline={decisionHeadline}
            captain={decisionCaptain?.element.web_name??"—"}
            vice={decisionVice?.element.web_name??"—"}
            freeTransfers={squadState.available?squadState.freeTransfers:null}
            bank={squadState.available?squadState.totalBudgetM:null}
            gain={temporary?null:finalCheck?.score??advisedPlan?.netGainVsHold??null}
            simHref={viewHref(teamId,"simular")+"#comparar"}
          >
            {advisedPlan&&<div className="mt-3 text-sm">
              <strong>{temporary?"Free Hit · regressam os teus 15 e as livres":advisedChip==="3xc"?"Triplo capitão":advisedChip==="bboost"?"Bench Boost":advisedChip==="wildcard"?"Wildcard":"Sem chip"} · {advisedPlan.hitCost} pts de custo</strong>
              {baseline.hold&&advisedPlan.moves.length>0&&<p>Onze vs. manter · {(advisedPlan.xiNextPoints-(decision?.checkedHold??baseline.hold).xiNextPoints-advisedPlan.hitCost).toFixed(1)} pts nesta jornada, sem capitão ou chip.</p>}
              {riskText&&!temporary&&<p className="mt-2 text-[#fbe594]">{riskText}</p>}
              {advisedPlan.moves.length>2&&<details><summary>Ver as {advisedPlan.moves.length} trocas</summary>{advisedPlan.moves.map(m=><p key={m.out.element.id}>{m.out.element.web_name} → {m.in.element.web_name}</p>)}</details>}
              {selected&&gateReport&&<p className="mt-1 text-xs">Decisão · {gateReport.reason}</p>}
              {eligible&&!selected&&!temporary&&<p className="mt-1 text-xs">{gateReport?.reason??decision?.status??"IA indisponível"}</p>}
              {finalCheck&&<details className="mt-2 text-xs"><summary>Auditoria da decisão</summary>
                {preflight&&!preflight.ok&&proposed&&proposed.moves.length>0&&<p>Plano inicial · {preflight.gain.toFixed(1)} pts líquidos em cinco jornadas. Com menos 20% de rendimento dos reforços e recuperação dos minutos de quem sai · {preflight.downside.toFixed(1)} pts.</p>}
                <p>Face a manter · {finalCheck.score.toFixed(1)} pts em cinco jornadas, incluindo a braçadeira desta jornada, penalizações e o valor líquido do chip.</p>
                {advisedPlan.moves.length>0&&<p>Trocas sem braçadeira nem chip · {finalCheck.gain.toFixed(1)} pts líquidos. Se quem entra render menos 20% e quem sai recuperar minutos · {finalCheck.downside.toFixed(1)} pts.</p>}
                {gateReport&&!selected&&<p>O analista escolhe sem conhecer a decisão matemática. Um segundo agente compara as propostas anónimas. Verificamos orçamento, formação, chips e penalizações antes de aplicar a escolha.</p>}
              </details>}
            </div>}
          </ActionHero>
          {askPanel}
          {/* ═══ O ONZE. ═══
              A app dizia quem comprar e quem capitanear, e nunca dizia
              QUEM ALINHA. O plantel são quinze e jogam onze: escolher os
              onze é uma decisão semanal, é obrigatória, e estava a ser
              deixada inteiramente ao utilizador — apesar de o modelo já a
              calcular internamente para avaliar as transferências. Mais um
              caso de peça construída e não ligada ao ecrã. */}
          <div id="onze" tabIndex={-1} className="scroll-mt-32 mb-5 border-b border-border pb-4">
            <p className="eyebrow mb-2 text-text-muted">
              O teu onze — quem alinha e quem fica no banco
            </p>
            <PitchView
              starters={advisedPlan?.xi ?? starters}
              bench={advisedPlan?.bench ?? bench}
              captainId={decisionCaptain?.element.id}
              viceCaptainId={decisionVice?.element.id}
            />

          </div>

          <details className="my-3 rounded-xl border border-border p-3"><summary>Fundamento, notícias e rivais</summary>
          {teamId===Number(DEFAULT_TEAM_ID) && squadState.available && advisedPlan && <RecoveryPanel squads={publicSquads} xi={advisedPlan.xi} event={fromEvent} pool={scored} watched={[...ownedScored,...advisedPlan.squad]} now={nowMs}/>}
          {comparisonPanel}
          {decision?.panel??(eligible?<p>IA temporariamente indisponível. O plano apresentado é o do modelo.</p>:null)}
          {chipCalendar.applies&&<p className="mb-3 text-sm text-accent">{chipCalendar.slots.find(x=>x.event===fromEvent)?.label??"Guardar chips"} · {chipCalendar.note}</p>}
          </details>
          <details className="mb-4 rounded-lg border border-border p-3"><summary className="cursor-pointer text-sm font-semibold">Comparar capitães e planear chips</summary>
          {!selected&&<DeferralPanel plan={deferral} />}

          {/* A braçadeira aparecia como um nome sem contexto. Dobra pontos:
              é a decisão semanal de maior alavancagem e a que mais merece
              ser questionável. */}
          <div className="mb-5 border-b border-border pb-4">
            <p className="eyebrow mb-2 text-text-muted">
              A braçadeira — candidatos e a aposta que representam
            </p>
            <CaptainShortlist
              starters={advisedPlan?.xi ?? starters}
              captainId={decisionCaptain?.element.id ?? null}
              viceId={decisionVice?.element.id ?? null}
              beta={outlook.posture.beta}
            />
          </div>

          <ChipPlanPanel
            advice={chipAdvice}
            calendar={calendar}
            event={fromEvent}
            projections={chipProjections}
          />

          {/* Os chips da liga ficam JUNTO da decisão sobre chips, não numa
              secção de consulta. Foi o Pedro que reparou nisto sozinho —
              se estiver longe de onde a decisão se toma, volta a ser
              informação que ninguém liga ao que decide. */}
          <div className="mt-5 border-t border-border pt-4">
            <p className="eyebrow mb-2 text-text-muted">
              O que a liga já gastou
            </p>
            <LeagueChipsPanel state={leagueChipState} />
          </div>

          </details>
          {!temporary&&<details className="my-4 rounded-lg border border-border p-3"><summary>Plano detalhado, preços e alternativas</summary>
          <TransferPlanPanel
            advice={transferAdvice}
            state={squadState}
            fallback={
              <PitchView
                starters={starters}
                bench={bench}
                captainId={captain?.element.id}
                viceCaptainId={viceCaptain?.element.id}
              />
            }
          />

          </details>}
          <details className="my-3 rounded-lg border border-border p-3"><summary>Registar o que fiz</summary>
          <DecisionConfirmationPanel event={fromEvent} teamId={teamId}
            captain={decisionCaptain?.element.web_name ?? null}
            moves={(advisedPlan?.moves ?? []).map(
              m => m.out.element.web_name + " → " + m.in.element.web_name
            )} />

          </details>
          {/* "E se eu usasse o chip X esta semana?" — o cenário de cada chip
              é sempre calculado, mesmo quando o modelo não o aconselha. */}
          <details className="mt-4 rounded-lg border border-border p-3"><summary className="cursor-pointer text-sm font-semibold">Referências da liga e calendário</summary>
          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>O que a elite faz</SubHeading>
            <ElitePanel
              elite={elite}
              gaps={eliteMissing}
              squad={ownedScored}
              captain={captainDecision}
            />
          </div>

          {chipCalendar.applies && (
            <div className="mt-6 border-t border-border pt-5">
              <SubHeading>Calendário de chips até à GW{chipCalendar.deadlineEvent}</SubHeading>
              <ChipCalendarPanel calendar={chipCalendar} />
            </div>
          )}

          </details>
          <Link prefetch={false} className="mt-4 inline-block rounded-lg border border-accent px-4 py-3 text-sm font-semibold text-accent"
             href={viewHref(teamId,"simular")+"#laboratorio"}>
            Abrir laboratório de cenários — Wildcard, Free Hit e transferências
          </Link>
        </Section>

        {/* ================= alerts =================
            Below the decision, not above it. A missing odds feed is worth
            knowing; it is not worth putting between a manager and the reason
            he opened the page. */}
        {(oddsProblem ||
          researchStale ||
          brokenJobs.length > 0 ||
          emptyJobs.length > 0 ||
          !storageConfigured ||
          neutralNextEvent > 0 ||
          neutralLater > 0 ||
          isPreseason) && (
          <div className="-mt-4 flex flex-col gap-1.5">
            {oddsProblem && (
              <AlertStrip tone="danger" title="Sem odds de mercado.">
                {oddsProblem} É a fonte mais forte para avaliar calendário — sem
                ela o modelo apoia-se numa leitura bastante mais fraca.
              </AlertStrip>
            )}
            {researchStale && (
              <AlertStrip tone="warn" title="Investigação editorial automática sem recolha recente.">
                A monitorização independente dos títulos da Fantasy Football Scout e BBC
                ainda não concluiu uma recolha válida nas últimas 48 horas.
                O modelo não aplica ajustes qualitativos inventados enquanto faltarem fontes.
              </AlertStrip>
            )}
            {/* The computational jobs, separately — the research strip above
                covers only the layer that needs a human-ish session. These two
                run inside the deployment on Vercel's own scheduler, so if THEY
                are stale something is wrong with the app, not with a session
                elsewhere. */}
            {brokenJobs.some((j) => j.job !== "research") && (
              <AlertStrip
                tone="danger"
                title={`Tarefa automática parada: ${brokenJobs
                  .filter((j) => j.job !== "research")
                  .map((j) => j.label)
                  .join(", ")}.`}
              >
                Estas correm sozinhas todos os dias dentro da aplicação. Se estão
                paradas, o modelo continua a decidir com a última medição que
                conseguiu fazer — e essa pode ser antiga.
              </AlertStrip>
            )}
            {emptyJobs.length > 0 && (
              <AlertStrip
                tone="warn"
                title={`Correu sem produzir nada: ${emptyJobs.map((j) => j.label).join(", ")}.`}
              >
                Terminou sem erro e não trouxe resultado nenhum. Não é uma avaria,
                mas também não é trabalho feito — e a diferença entre as duas coisas
                é exatamente o que estava escondido atrás de um visto verde.
              </AlertStrip>
            )}
            {!storageConfigured && (
              <AlertStrip tone="danger" title="Armazenamento não ligado.">
                Sem Upstash Redis nada é guardado: a Shadow Team, o painel de
                precisão, a investigação semanal e a Camada 3 ficam todos inertes.
              </AlertStrip>
            )}
            {neutralNextEvent > 0 ? (
              <AlertStrip tone="danger" title={`Jornada ${fromEvent} sem dados de calendário.`}>
                {neutralNextEvent} jogo{neutralNextEvent === 1 ? "" : "s"} sem
                odds nem resultados — tratados como equipas médias. É a jornada
                para a qual estás a escolher equipa.
              </AlertStrip>
            ) : null}
            {neutralLater > 0 && neutralNextEvent === 0 ? (
              <AlertStrip tone="info" title="Jornadas distantes ainda sem odds.">
                Normal: as casas de apostas só abrem mercados uma a duas semanas
                antes. A próxima jornada está coberta.
              </AlertStrip>
            ) : null}
            {isPreseason && (
              <AlertStrip tone="warn" title="Sem dados de forma ainda.">
                As pontuações apoiam-se na estimativa da FPL e no calendário até
                haver jogos concluídos.
              </AlertStrip>
            )}
          </div>
        )}

        {/* ================= 6. shadow team ================= */}

        </>)}
        {view === "simular" && (<>
          <TierHeading label="Simular" note="escolhe uma opção e vê a equipa" />
          {askPanel}
          {advisedPlan&&baseline.hold&&<CompareNow plan={advisedPlan} hold={decision?.checkedHold??baseline.hold} chip={advisedChip}/>}
          <Section id="laboratorio" title="Experimentar outro plano"
            eyebrow="Sem alterar a tua equipa FPL">
            <div className="mb-4 flex flex-wrap gap-2">
              <a href="#cenarios" className="action-link-primary">Simular Wildcard ou outro chip</a>
              <a href="#alternativas" className="action-link-secondary">Comparar transferências</a>
            </div>
            <div id="alternativas" className="mb-5 scroll-mt-24 rounded-xl border border-border p-3 sm:p-4">
              <SubHeading>Transferências</SubHeading>
              {comparisonPanel}
              <DecisionLabPanel alternatives={toDecisionAlternatives(transferAdvice.plans, transferAdvice.recommended)} />
            </div>
            <details open={expandPeriods} className="mb-5 rounded-xl border border-border bg-surface-2 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-text">Mais opções e análises avançadas</summary>
              <div className="mt-4 space-y-3">
            <div className="mb-6 border-b border-border pb-5">
              <AdviserPanel context={{
                event:fromEvent,
                teamName:squadState.entryName ?? "Equipa "+teamId,
                recommendation:decisionHeadline,
                recommendedMoveNames:(advisedPlan?.moves??[])
                  .map(m=>m.out.element.web_name+" → "+m.in.element.web_name),
                gainVsHold:transferAdvice.recommended?.netGainVsHold??0,
                requiredEdge:transferAdvice.recommended?.requiredEdge??0,
                captain:decisionCaptain?.element.web_name??null,
                captainEp:decisionCaptain?.expectedPointsNext??null,
                wildcardAvailable:transferAdvice.wildcard?.available??false,
                wildcardAdvised:transferAdvice.wildcard?.advise??false,
                wildcardGain:transferAdvice.wildcard?.gain??null,
                wildcardRequired:transferAdvice.wildcard?.requiredGain??null,
                waiting:selected?null:deferral?.headline??null,
                horizon:multiPeriod?.horizon??requestedHorizon,
                multiGain:multiPeriod?.available?multiPeriod.gainVsHold:null,
                multiMoves:multiPeriod?.steps.map(step=>({
                  event:step.event,
                  description:step.moves.map(m=>m.outName+" → "+m.inName).join("; ")||"Não transferir",
                }))??[],
                riskPlayers:ownedScored.filter(p=>p.pPlay<.7).map(p=>p.element.web_name),
              }} />
            </div>
            <div className="mb-6 border-b border-border pb-5">
              <SubHeading>Transferências — comparar e desafiar</SubHeading>
              
              <div className="mt-3 rounded-lg border border-border bg-surface-2 p-3 text-xs text-text-muted">
                <p className="font-semibold text-text">Ensaio de robustez (não altera o conselho)</p>
                <p className="mt-1">
                  Motor atual: {policyShadow.current ?? "sem plano"} · cenário prudente: {policyShadow.shadow ?? "sem alternativa"}.
                  {policyShadow.differs
                    ? " Os dois critérios divergem. A alternativa prudente é experimental e não deve ser adotada sem resultados reais."
                    : " Os critérios estão alinhados neste conjunto de planos."}
                </p>
              </div>
              <div className="mt-4 rounded-lg border border-border bg-surface-2 p-3">
                <p className="text-sm font-semibold">Previsão de minutos: testar recência</p>
                <p className="mt-1 text-xs text-text-muted">
                  Cenário experimental que pondera os últimos jogos com o histórico da época.
                  A versão principal mantém o modelo validado até termos resultados prospetivos.
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <Link prefetch={false} className={`rounded border px-3 py-2 ${!experimentalRecentMinutes?"border-accent text-accent":"border-border"}`}
                     href={viewHref(teamId,"simular",{...periodParams,minutos:"base"})+"#plano-multiplo"}>Minutos base</Link>
                  <Link prefetch={false} className={`rounded border px-3 py-2 ${experimentalRecentMinutes?"border-accent text-accent":"border-border"}`}
                     href={viewHref(teamId,"simular",{...periodParams,minutos:"recentes"})+"#plano-multiplo"}>
                    Minutos recentes · {recentMinutes?.events.length ?? 0} GW
                  </Link>
                </div>
                {experimentalRecentMinutes && (!recentMinutes || recentMinutes.events.length<4) &&
                  <p className="mt-2 text-xs text-warn">Sem histórico recente suficiente: as previsões mantêm a versão base.</p>}
              </div>
              <div id="plano-multiplo" className="mt-6 border-t border-border pt-5">
                {!expandPeriods&&squadState.available&&<Link prefetch={false} className="action-link-primary"
                  href={viewHref(teamId,"simular",periodParams)+"#plano-multiplo"}>Calcular sequências de transferências</Link>}
                {multiPeriod && <MultiPeriodPanel report={multiPeriod} teamId={teamId}
                  horizon={requestedHorizon} />}
                {multiPeriod?.available && <FirstWeekStrategiesPanel
                  comparison={firstWeekComparison} teamId={teamId}
                  horizon={requestedHorizon} />}
              </div>
              <div className="mt-4">
                <SubHeading>E se esperasse e acumulasse mais uma FT?</SubHeading>
          {!selected&&<DeferralPanel plan={deferral} />}
                <p className="mt-2 text-xs text-text-muted">
                  Projeção condicional feita com a informação de hoje. Ainda não é um otimizador
                  completo de sequências de transferências em várias jornadas.
                </p>
              </div>
            </div>

              </div>
            </details>
            <WildcardBenchmark alternatives={wildcardAlternatives}
            main={toScenarioViews(transferAdvice.scenarios, squadState.owned.map(o=>o.elementId),eliteLookup).find(s=>s.chip==="wildcard")} />
          <ChipScenarioPanel
              scenarios={toScenarioViews(
                transferAdvice.scenarios,
                squadState.owned.map((o) => o.elementId),
                eliteLookup
              )}
              initialChip={initialChip ?? "wildcard"}
              wildcardProfile={wildcardProfile}
              candidates={scenarioCandidates}
            />
          </Section>
        <Section
          id="shadow"
          title="Shadow Team"
          eyebrow="Sandbox — testa antes de aplicar a sério"
        >
          <ShadowTeamPanel
            scored={shadowPlayers}
            idealHref={needIdeal?undefined:viewHref(teamId,"simular",idealParams)+"#shadow"}
            suggestedElementIds={squad.map((p) => p.element.id)}
          />
        </Section>

        </>)}
        {view === "analisar" && results && (<>
          <TierHeading label="Resultados" note="o que funcionou e o que melhorar" />
          {teamId===Number(DEFAULT_TEAM_ID) && <Suspense fallback={null}>
            <SeasonComparison events={bootstrap.events} history={decisionHistory}/>
            <LongReview events={bootstrap.events} positions={new Map(bootstrap.elements.map(e=>[e.id,e.element_type]))}/>
            <WeeklyAudit events={bootstrap.events} positions={new Map(bootstrap.elements.map(e=>[e.id,e.element_type]))}/>
          </Suspense>}
          {wildcardEvidence && <details><summary>Wildcard · teste independente</summary><WildcardEvidence {...wildcardEvidence} /></details>}

        {/* ================= 2. revisão da jornada ================= */}
        <Section
          id="revisao"
          eyebrow={
            gwReview.event
              ? `Jornada ${gwReview.event}${gwReview.finished ? "" : " · ainda a decorrer"}`
              : "Ainda sem jornadas"
          }
          title="A última jornada"
          intro="Pontos reais, decisões e oportunidades perdidas."
        >
          <GameweekReviewPanel review={gwReview} />
          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>Seguir a app teria dado mais pontos?</SubHeading>
            <DecisionLogPanel history={decisionHistory} names={playerNames} />
          </div>
        </Section>

        {/* ================= 10. aprendizagem ================= */}
        <Section
          id="aprendizagem"
          title="O Que o Modelo Já Aprendeu"
          eyebrow="Camada 3 · previsto vs. real"
          intro="Todo o número desta app é uma suposição até uma jornada real o confirmar. Esta secção é onde o modelo se confronta com o que aconteceu — e se corrige."
        >
          <StrategyPanel learning={learning} storageConfigured={storageConfigured} />

          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>O modelo acerta? — replay contra jornadas reais</SubHeading>
            <p className="mb-3 text-[13px] leading-relaxed text-text-muted">
              Isto reconstrói o mundo como estava antes de cada jornada já
              jogada, corre o modelo a sério contra essa reconstrução, e
              compara com o que aconteceu. A comparação é contra a resposta
              trivial — a média de pontos por jogo de cada jogador. Se o
              modelo não bater isso, não está a merecer a sua complexidade.
            </p>
            <BacktestPanel
              result={backtest}
              configured={storageConfigured}
            />
          </div>
          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>Benchmark prospetivo — modelo vs. FPL vs. média</SubHeading>
            <ForwardBenchmarkPanel history={results[1]} />
            <div className="mt-5 border-t border-border pt-4">
              <SubHeading>Experiência A/B — minutos da época vs. minutos recentes</SubHeading>
              <MinuteABPanel history={results[2]} />
              {minuteDecisionComparison && <div className="mt-4 rounded-xl border border-border p-4 space-y-2">
                <p className="font-semibold text-sm">Impacto experimental nas decisões</p>
                {!minuteDecisionComparison.comparable
                  ? <p className="text-xs text-text-muted">Comparação indisponível: não foi possível validar a mesma equipa de 15 jogadores nas duas previsões.</p>
                  : <>
                    <p className="text-xs text-text-muted">Recálculo completo de pontos esperados para os mesmos 15 jogadores. Não altera o teu onze nem demonstra mais pontos reais.</p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-surface-2 p-3">Trocas no XI: <strong>{minuteDecisionComparison.changes.out.length}</strong></div>
                      <div className="rounded-lg bg-surface-2 p-3">Capitão: <strong>{minuteDecisionComparison.captainChanged ? `${bootstrap.elements.find(p=>p.id===minuteDecisionComparison.baseline.captain)?.web_name??"—"} → ${bootstrap.elements.find(p=>p.id===minuteDecisionComparison.challenger.captain)?.web_name??"—"}`:"Mantém-se"}</strong></div>
                      <div className="rounded-lg bg-surface-2 p-3">Vice: <strong>{minuteDecisionComparison.viceChanged ? `${bootstrap.elements.find(p=>p.id===minuteDecisionComparison.baseline.vice)?.web_name??"—"} → ${bootstrap.elements.find(p=>p.id===minuteDecisionComparison.challenger.vice)?.web_name??"—"}`:"Mantém-se"}</strong></div>
                      <div className="rounded-lg bg-surface-2 p-3">Alteração de xP no XI: <strong>{(minuteDecisionComparison.challenger.expectedXI-minuteDecisionComparison.baseline.expectedXI).toFixed(1)}</strong></div>
                    </div>
                    {minuteDecisionComparison.changes.out.length>0 && <p className="text-xs text-text-muted">
                      Saem: {minuteDecisionComparison.changes.out.map(id=>bootstrap.elements.find(p=>p.id===id)?.web_name??String(id)).join(", ")}.
                      Entram: {minuteDecisionComparison.changes.in.map(id=>bootstrap.elements.find(p=>p.id===id)?.web_name??String(id)).join(", ")}.
                    </p>}
                  </>}
              </div>}
            </div>
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>
              A largura das previsões — o que o backtest obrigou a corrigir
            </SubHeading>
            <p className="mb-3 text-[13px] leading-relaxed text-text-muted">
              O backtest acima não mede só se o modelo acerta na ordem. Mede
              também se a DISTÂNCIA entre as previsões corresponde à distância
              real — e essa é a medição que mais mexeu nesta versão. Um modelo
              que separa os jogadores num intervalo de oito pontos onde a
              realidade os separa em dois não engana na escolha; engana na
              conta de quanto vale a pena pagar por ela.
            </p>
            <DispersionPanel application={dispersion} />
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>Precisão do modelo, jornada a jornada</SubHeading>
            {!results[0].configured ? (
              <p className="text-sm text-text-muted">
                Precisa da integração Upstash Redis para guardar as previsões
                antes de cada jornada.
              </p>
            ) : results[0].results.length === 0 ? (
              <p className="text-sm text-text-muted">
                Ainda sem jornadas comparadas. Volta aqui depois da próxima
                jornada terminar.
              </p>
            ) : (
              <div className="scroll-x">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-text-muted">
                      <th className="py-2 pr-3 font-semibold">Jornada</th>
                      <th className="py-2 pr-3 text-right font-semibold">
                        Metade top
                      </th>
                      <th className="py-2 pr-3 text-right font-semibold">Resto</th>
                      <th className="py-2 text-right font-semibold">Diferença</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results[0].results.slice(sp.historico==="1"?0:-8).map((r) => (
                      <tr key={r.event} className="border-t border-border">
                        <td className="py-2 pr-3">GW{r.event}</td>
                        <td className="py-2 pr-3 text-right font-mono tabular">
                          {r.topAvgPoints.toFixed(1)}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular">
                          {r.restAvgPoints.toFixed(1)}
                        </td>
                        <td
                          className={`py-2 text-right font-mono tabular font-semibold ${
                            r.lift >= 0 ? "text-success" : "text-danger"
                          }`}
                        >
                          {r.lift >= 0 ? "+" : ""}
                          {r.lift.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {triaged.inactive.length > 0 && (
                  <div className="mt-5 border-t border-border pt-4">
                    {/* ═══ AS INATIVAS APARECEM. ═══
                        Uma nota que desaparece em silêncio é
                        indistinguível de uma nota que nunca existiu — e foi
                        exatamente por isso que este problema durou três
                        semanas sem ninguém lhe conseguir apontar o dedo.
                        Ver o que foi descartado, e porquê, é a única forma
                        de saber que o mecanismo está a funcionar. */}
                    <p className="eyebrow mb-2 text-text-muted">
                      Descartadas nesta jornada — {triaged.inactive.length}
                    </p>
                    <div className="scroll-x">
                      <table className="w-full border-collapse text-[12px]">
                        <tbody>
                          {triaged.inactive.map((x, i) => (
                            <tr
                              key={`off-${x.note.scope}-${x.note.id}-${i}`}
                              className="border-t border-border/50 text-text-muted opacity-70"
                            >
                              <td className="py-1.5 pr-3">{x.note.label}</td>
                              <td className="py-1.5 pr-3 text-right font-mono tabular">
                                {x.note.factor >= 1 ? "+" : ""}
                                {Math.round((x.note.factor - 1) * 100)}%
                              </td>
                              <td className="py-1.5 pr-3">
                                <span className="rounded border border-current px-1.5 py-0.5 text-[10px] uppercase">
                                  {x.status.state}
                                </span>
                              </td>
                              <td className="py-1.5 text-[11px]">
                                {x.status.detail}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-text-muted">
                      Estas notas existem no armazenamento mas{" "}
                      <strong className="text-text">
                        não estão a mexer no modelo
                      </strong>{" "}
                      nesta jornada. Desde a v1.58 nenhuma nota sobrevive por
                      omissão: uma nota que não diga para que jornada foi
                      escrita é tratada como expirada, não como permanente.
                    </p>
                  </div>
                )}
                <p className="mt-3 text-xs leading-relaxed text-text-muted">
                  Comparação feita <strong>dentro de cada posição</strong>: os
                  jogadores que o motor classificou melhor contra os que
                  classificou pior, nunca médios contra defesas. Uma diferença
                  positiva e consistente ao longo da época é o sinal de que o
                  motor está mesmo a distinguir quem vai pontuar.
                </p>
              </div>
            )}
            {results[0].results.length>8 && <p className="mt-3 text-xs text-text-muted">
              {sp.historico==="1"
                ? <Link prefetch={false} className="text-accent underline" href={`/?team=${teamId}&view=analisar#aprendizagem`}>Mostrar apenas oito jornadas</Link>
                : <Link prefetch={false} className="text-accent underline" href={`/?team=${teamId}&view=analisar&historico=1#aprendizagem`}>Ver histórico completo ({results[0].results.length} jornadas)</Link>}
            </p>}
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>Opiniões de especialistas — cruzadas com o modelo</SubHeading>
            <p className="mb-3 text-[13px] leading-relaxed text-text-muted">
              A investigação semanal recolhe o que analistas e fóruns de FPL
              estão a dizer. O valor não está em concordarem — a percentagem
              de posse já é o consenso de milhões de pessoas que os leem. Está
              em <strong className="text-text">discordarem</strong>: aí, ou
              eles sabem algo que os números não mostram, ou estão enganados,
              e as duas hipóteses são úteis.
            </p>
            <ExpertViewsPanel application={expertCheck} />
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>Investigação editorial externa — fontes verificáveis</SubHeading>
            {!externalResearch ? (
              <p className="mb-5 text-sm text-text-muted">
                A primeira recolha programada ainda não foi registada.
                Este serviço é independente de sessões externas do Claude e não precisa de pagamentos por IA.
              </p>
            ) : (
              <div className="mb-6 space-y-2">
                <p className="text-xs text-text-muted">
                  Última recolha: {new Date(externalResearch.at).toLocaleString("pt-PT", {
                    timeZone: "Europe/Lisbon", dateStyle: "short", timeStyle: "short",
                  })}
                  {" · "}{externalResearch.sourcesChecked.length} fonte(s) consultada(s)
                  {" · "}{externalResearch.findings.length} artigo(s) relevantes
                </p>
                {externalResearch.sourcesFailed.length > 0 && (
                  <p className="text-xs text-warn">
                    Fontes indisponíveis: {externalResearch.sourcesFailed.map((x) => x.source).join(", ")}.
                    Não são consideradas como verificadas.
                  </p>
                )}
                {externalResearch.findings.slice(0, 12).map((item) => (
                  <p key={item.url} className="text-[13px] leading-relaxed">
                    <a href={item.url} target="_blank" rel="noopener noreferrer"
                       className="font-medium text-text underline underline-offset-2">{item.title}</a>
                    <span className="ml-2 text-xs text-text-muted">
                      {item.source} · {new Date(item.publishedAt).toLocaleDateString("pt-PT")}
                    </span>
                  </p>
                ))}
                <p className="text-xs text-text-muted">
                  Artigos e títulos provenientes dos feeds RSS. Isto não é uma avaliação
                  automatizada de jogadores nem certificação das conclusões de um especialista.
                  Não aplica multiplicadores às previsões do modelo.
                </p>
              </div>
            )}
            <SubHeading>Observação automática — dados oficiais da FPL</SubHeading>
            {!officialScout ? (
              <p className="text-sm text-text-muted">Ainda não foi registada uma recolha automática. A tarefa diária é independente da investigação qualitativa externa.</p>
            ) : (
              <div className="mb-5 space-y-2">
                <p className="text-xs text-text-muted">GW{officialScout.event} · última recolha {new Date(officialScout.at).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", timeStyle: "short" })} · {officialScout.checkedPlayers} jogadores analisados.</p>
                {officialScout.items.slice(0, 12).map((item, i) => (
                  <p key={item.playerId + "-" + item.category + "-" + i} className="text-xs leading-relaxed text-text-muted">
                    <strong className="text-text">{item.name} ({item.club})</strong> — {item.detail} <a href={item.officialUrl} target="_blank" rel="noopener noreferrer" className="underline">FPL</a>
                  </p>
                ))}
                <p className="text-xs text-warn">Esta recolha é factual e não altera automaticamente os pontos esperados. A investigação editorial externa encontra-se acima, com proveniência independente.</p>
              </div>
            )}
            <SubHeading>Notas qualitativas antigas — ainda aplicáveis após triagem</SubHeading>
            {!storageConfigured ? (
              <p className="text-sm text-danger">
                Sem Upstash Redis não existe onde guardar o que a investigação
                semanal encontrar.
              </p>
            ) : activeInsights.length === 0 ? (
              <p className="text-sm text-text-muted">
                {lastResearchRun ? (
                  <>
                    <strong className="text-text">
                      Nenhuma nota ativa. A investigação correu em{" "}
                      {new Date(lastResearchRun.at).toLocaleString("pt-PT", {
                        timeZone: "Europe/Lisbon",
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                      .
                    </strong>{" "}
                    {lastResearchRun.note ??
                      `${lastResearchRun.acceptedCount} aceites, ${lastResearchRun.rejectedCount} rejeitadas.`}
                  </>
                ) : (
                  <>
                    <strong className="text-text">
                      A investigação semanal ainda nunca registou uma execução
                      aqui.
                    </strong>{" "}
                    Se já devia ter corrido, é sinal de que falhou antes de
                    chegar a escrever — e não de que não encontrou nada.
                  </>
                )}{" "}
                Esta secção mostra ajustes qualitativos que nenhum dado da FPL
                ou das odds capta sozinho, com limites apertados (±20% no
                máximo por nota) e expiração automática ao fim de 2 semanas.
              </p>
            ) : (
              <div className="scroll-x">
                {lastResearchRun && (
                  <p className="mb-3 text-xs text-text-muted">
                    Última investigação:{" "}
                    {new Date(lastResearchRun.at).toLocaleString("pt-PT", {
                      timeZone: "Europe/Lisbon",
                      dateStyle: "short",
                      timeStyle: "short",
                    })}{" "}
                    · {lastResearchRun.acceptedCount} aceites ·{" "}
                    {lastResearchRun.rejectedCount} rejeitadas
                  </p>
                )}
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-text-muted">
                      <th className="py-2 pr-3 font-semibold">Jogador/Equipa</th>
                      <th className="py-2 pr-3 text-right font-semibold">Ajuste</th>
                      <th className="py-2 pr-3 font-semibold">Razão</th>
                      <th className="py-2 pr-3 font-semibold">Fonte</th>
                      <th className="py-2 font-semibold">Validade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeInsights.map((insight, i) => (
                      <tr
                        key={`${insight.scope}-${insight.id}-${i}`}
                        className="border-t border-border"
                      >
                        <td className="py-2 pr-3">{insight.label}</td>
                        <td
                          className={`py-2 pr-3 text-right font-mono tabular font-semibold ${
                            insight.factor >= 1 ? "text-success" : "text-danger"
                          }`}
                        >
                          {insight.factor >= 1 ? "+" : ""}
                          {Math.round((insight.factor - 1) * 100)}%
                        </td>
                        <td className="py-2 pr-3 text-text-muted">{insight.reason}</td>
                        <td className="py-2 pr-3 text-xs text-text-muted">
                          {insight.source}
                        </td>
                        {/* Esta célula dizia "permanente" para qualquer nota
                            sem data — que era exatamente a mentira que
                            deixava notas de pré-época com ar de válidas. Um
                            ecrã que chama "permanente" a uma nota que
                            ninguém decidiu tornar permanente ensina o
                            utilizador a confiar no que não deve. Agora diz
                            até que JORNADA vale, que é a unidade certa. */}
                        <td className="py-2 text-xs text-text-muted">
                          {insightStatus(insight, fromEvent).detail}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Section>

        {/* ================= 4. a liga ================= */}
        <Section
          id="liga"
          eyebrow={`Camada 2 · Liga privada #${DEFAULT_LEAGUE_ID}`}
          title={leagueName ?? "A Minha Liga"}
          intro="Em vez de perguntar 'que equipa faz mais pontos?', esta camada pergunta 'que equipa maximiza a probabilidade de eu acabar à frente destas pessoas em concreto?'. São perguntas diferentes, e a resposta muda conforme estejas à frente ou atrás."
        >
          {leagueError && <p className="mb-4 text-sm text-danger">{leagueError}</p>}
          {!leagueError && leagueResults.length === 0 && (
            <p className="mb-4 text-sm text-text-muted">
              Ainda sem classificação nesta liga — a FPL só calcula rankings
              depois da primeira jornada fechar.
            </p>
          )}

          <LeagueSimPanel outlook={effectiveOutlook} />

          {/* ALWAYS shown, not only when the simulation is unavailable.
              This table used to be a fallback for a broken simulation, which
              meant fixing the simulation would have made the league table
              disappear — the opposite of what it is for. */}
          {leagueResults.length > 0 && (
            <div className="mt-5">
              {leagueResults.length>20 && <p className="mb-2 text-xs">
                {sp.ligaCompleta==="1"
                  ? <Link prefetch={false} className="text-accent underline" href={`/?team=${teamId}&view=analisar#liga`}>Mostrar as primeiras 20 equipas</Link>
                  : <Link prefetch={false} className="text-accent underline" href={`/?team=${teamId}&view=analisar&ligaCompleta=1#liga`}>Ver todas as {leagueResults.length} equipas da liga</Link>}
              </p>}
              <p className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs text-text-muted">
                <span>
                  Liga completa — <strong className="text-text">{leagueResults.length}</strong>{" "}
                  {leagueResults.length === 1 ? "equipa" : "equipas"}
                  {myLeagueRank !== null && (
                    <>
                      {" · estás em "}
                      <strong className="text-text">{myLeagueRank}º</strong>
                    </>
                  )}
                </span>
                {!leagueComplete && (
                  <span className="text-warn">
                    Liga demasiado grande para carregar por inteiro — mostradas as
                    primeiras {leagueResults.length}.
                  </span>
                )}
              </p>
              <div className="max-h-[26rem] overflow-y-auto scroll-x rounded-lg border border-border">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="sticky top-0 bg-surface text-left text-xs uppercase tracking-wide text-text-muted">
                    <th className="py-2 pl-3 pr-3 font-semibold">#</th>
                    <th className="py-2 pr-3 font-semibold">Gestor</th>
                    <th className="py-2 pr-3 font-semibold">Equipa</th>
                    <th className="py-2 text-right font-semibold">Pontos</th>
                  </tr>
                </thead>
                <tbody>
                  {leagueResults.slice(0,sp.ligaCompleta==="1"?undefined:20).map((r) => (
                    <tr
                      key={r.id}
                      className={`border-t border-border ${
                        r.entry === myTeamIdNum
                          ? "bg-[color-mix(in_srgb,var(--accent)_10%,var(--surface))]"
                          : ""
                      }`}
                    >
                      <td className="py-2 pl-3 pr-3 font-mono tabular">{r.rank}</td>
                      <td className="py-2 pr-3">{r.player_name}</td>
                      <td className="py-2 pr-3 text-text-muted">
                        {r.entry_name}
                        {r.entry === myTeamIdNum && (
                          <span className="ml-2 rounded bg-accent-vivid px-1.5 py-0.5 text-[10px] font-bold uppercase text-accent-contrast">
                            tu
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-right font-mono tabular font-semibold">
                        {r.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}
        </Section>

        {sp.detalhe==="1" ? <Link prefetch={false} className="mb-4 inline-block text-xs text-accent underline"
          href={`/?team=${teamId}&view=analisar#liga`}>Fechar dados de apoio</Link>
          : <div className="rounded-xl border border-border bg-surface-2 p-4">
              <p className="text-sm font-semibold">Dados de apoio e referências</p>
              <p className="mt-1 text-xs text-text-muted">Plantel ideal, escolhas, indicadores e playbook.
                Abre apenas quando precisares de investigar — o diagnóstico principal já está acima.</p>
              <Link prefetch={false} className="mt-3 inline-block rounded-lg border border-accent px-3 py-2 text-xs font-semibold text-accent"
                href={`/?team=${teamId}&view=analisar&detalhe=1#ideal`}>Consultar análise detalhada</Link>
            </div>}
        {sp.detalhe==="1" && (<>
        <TierHeading label="Consultar" note="dados de apoio, para quando quiseres investigar" />
        {/* ================= 3. plantel ideal ================= */}
        <Section
          id="ideal"
          eyebrow={`Referência (${squadMethod}) · £${totalCost.toFixed(1)}m de £${budgetM.toFixed(1)}m`}
          title="O Plantel Ideal"
          intro={
            <>
              O melhor plantel que{" "}
              {squadState.available ? "o teu dinheiro" : "£100m"} compra hoje,
              ignorando o custo de lá chegar. Não é um plano —{" "}
              <strong className="text-text">
                é o alvo contra o qual o plano acima mede a distância
              </strong>
              . Capitão:{" "}
              <strong className="text-text">{captain?.element.web_name}</strong> ·
              Vice: <strong className="text-text">{viceCaptain?.element.web_name}</strong>.{" "}
              {oddsActive
                ? "Pontuação enriquecida com odds de mercado."
                : "A correr só com o modelo estatístico — liga a ODDS_API_KEY na Vercel para incluir odds de mercado."}
            </>
          }
        >
          <PitchView
            starters={starters}
            bench={bench}
            captainId={captain?.element.id}
            viceCaptainId={viceCaptain?.element.id}
          />

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <SubHeading>Risco de concentração</SubHeading>
              <div className="mb-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
                <span>
                  Pontos esperados:{" "}
                  <strong className="font-mono tabular">{squadRisk.expectedPoints}</strong>
                </span>
                <span>
                  Desvio-padrão:{" "}
                  <strong className="font-mono tabular">±{squadRisk.stdDev}</strong>
                </span>
                <span>
                  Concentração defensiva:{" "}
                  <strong
                    className={`font-mono tabular ${
                      squadRisk.defensiveConcentrationRatio >= 1.7
                        ? "text-danger"
                        : squadRisk.defensiveConcentrationRatio >= 1.3
                          ? "text-warn"
                          : "text-success"
                    }`}
                  >
                    {squadRisk.defensiveConcentrationRatio.toFixed(2)}×
                  </strong>
                </span>
              </div>
              {squadRisk.warnings.length > 0 && (
                <ul className="mb-2 list-disc space-y-1 pl-5 text-sm text-warn">
                  {squadRisk.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
              <p className="text-xs leading-relaxed text-text-muted">
                Um clean sheet é <strong>um único acontecimento</strong>{" "}
                partilhado por todos os teus defesas do mesmo clube. Empilhar
                não muda os pontos esperados — multiplica a variância. 1.00× é
                totalmente diversificado.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <SubHeading>Valor de ranking</SubHeading>
              <div className="mb-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
                <span>
                  Pontos esperados:{" "}
                  <strong className="font-mono tabular">
                    {rankProfile.totalExpectedPoints}
                  </strong>
                </span>
                <span>
                  Ganho sobre o rival médio:{" "}
                  <strong className="font-mono tabular text-accent">
                    {rankProfile.totalRankValue}
                  </strong>
                </span>
                <span>
                  Posse média:{" "}
                  <strong className="font-mono tabular">
                    {rankProfile.weightedOwnership}%
                  </strong>
                </span>
              </div>
              <p className="mb-2 text-sm text-text-muted">{rankProfile.verdict}</p>
              {rankProfile.missingTemplate.length > 0 && (
                <p className="text-sm text-warn">
                  <strong>Template que não tens:</strong>{" "}
                  {rankProfile.missingTemplate
                    .map(
                      (m) =>
                        `${m.player.element.web_name} (${Math.round(m.player.ownershipPct)}%)`
                    )
                    .join(" · ")}
                  .
                </p>
              )}
            </div>
          </div>

          <div className="mt-6">
            <SubHeading>Porquê cada jogador</SubHeading>
            <PlayerTable players={starters} showReasons />
          </div>
        </Section>

        {/* ================= 8. escolhas ================= */}
        <Section
          id="escolhas"
          title="Melhores Escolhas"
          eyebrow="Por posição, e diferenciais"
        >
          <div className="grid gap-6 lg:grid-cols-2">
            {(
              [
                [1, "Guarda-Redes"],
                [2, "Defesas"],
                [3, "Médios"],
                [4, "Avançados"],
              ] as [number, string][]
            ).map(([id, label]) => (
              <div key={id}>
                <SubHeading>{label}</SubHeading>
                <PlayerTable players={byPos(id)} showReasons />
              </div>
            ))}
          </div>
          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>Diferenciais (menos de 10% de posse)</SubHeading>
            <PlayerTable players={differentials} showReasons />
          </div>
        </Section>

        {/* ================= 7. calendário ================= */}
        <Section
          id="calendario"
          title="Calendário"
          eyebrow="Modelo próprio, não o dígito 1-5 da FPL"
          intro="Ataque = golos esperados da equipa por jogo. Defesa = probabilidade de clean sheet. Uma equipa pode ser boa aposta para os teus atacantes e má para os teus defesas, por isso os dois números aparecem separados."
        >
          <FixtureTicker
            teams={bootstrap.teams}
            ticker={ticker}
            oddsActive={oddsActive}
            strengthsUsable={strengthsUsable}
          />

          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>
              Jornadas duplas e brancas — próximas {scheduleHorizon - fromEvent + 1}
            </SubHeading>
            {scheduleEvents.length === 0 ? (
              <p className="text-sm text-text-muted">
                Nenhuma jornada dupla ou em branco confirmada ainda. É normal no
                início da época — reagendamentos só costumam ser confirmados
                algumas semanas antes; esta secção preenche-se sozinha.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {scheduleEvents.map((event) => {
                  const bucket = anomaliesByEvent.get(event)!;
                  return (
                    <div
                      key={event}
                      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border px-3 py-2 text-sm"
                    >
                      <span className="font-display font-bold tracking-tight">
                        GW{event}
                      </span>
                      {bucket.doubles.length > 0 && (
                        <span className="text-success">
                          Dupla: {bucket.doubles.join(", ")}
                        </span>
                      )}
                      {bucket.blanks.length > 0 && (
                        <span className="text-danger">
                          Branca: {bucket.blanks.join(", ")}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Section>

        {/* ================= 9. mercado ================= */}
        <Section
          id="mercado"
          title="Mercado"
          eyebrow="Preços e disponibilidade"
          intro="A FPL não publica o algoritmo real de mudança de preços. As previsões abaixo são estimativas a partir das transferências líquidas de hoje — úteis para decidires se vale a pena antecipar uma transferência, não garantias."
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <SubHeading>
                <span className="text-success">Prováveis subidas</span>
              </SubHeading>
              {risers.length === 0 ? (
                <p className="text-sm text-text-muted">Sem sinal forte de subida agora.</p>
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {risers.map((r) => (
                    <div
                      key={r.element.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                    >
                      <span>
                        {r.element.web_name}{" "}
                        <span className="text-xs text-text-muted">
                          ({r.team.short_name})
                        </span>
                      </span>
                      <span className="flex items-center gap-3 font-mono text-xs tabular text-text-muted">
                        <span>£{r.priceM.toFixed(1)}m</span>
                        <span className="font-semibold text-success">
                          +{r.netTransfers.toLocaleString("pt-PT")}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <SubHeading>
                <span className="text-danger">Prováveis descidas</span>
              </SubHeading>
              {fallers.length === 0 ? (
                <p className="text-sm text-text-muted">Sem sinal forte de descida agora.</p>
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {fallers.map((r) => (
                    <div
                      key={r.element.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                    >
                      <span>
                        {r.element.web_name}{" "}
                        <span className="text-xs text-text-muted">
                          ({r.team.short_name})
                        </span>
                      </span>
                      <span className="flex items-center gap-3 font-mono text-xs tabular text-text-muted">
                        <span>£{r.priceM.toFixed(1)}m</span>
                        <span className="font-semibold text-danger">
                          {r.netTransfers.toLocaleString("pt-PT")}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>Notícias e lesões</SubHeading>
            {newsWatch.length === 0 ? (
              <p className="text-sm text-text-muted">
                Sem notas de lesão/dúvida/suspensão ativas neste momento.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {newsWatch.map((n) => (
                  <div
                    key={n.element.id}
                    className="flex items-start justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-medium">{n.element.web_name}</span>{" "}
                      <span className="text-xs text-text-muted">
                        ({n.team.short_name} · {n.ownershipPct.toFixed(1)}% posse)
                      </span>
                      {n.isRecent && (
                        <span className="ml-2 rounded border border-[color-mix(in_srgb,var(--warn)_40%,var(--border))] bg-[color-mix(in_srgb,var(--warn)_18%,var(--surface))] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-warn">
                          recente
                        </span>
                      )}
                      <p className="mt-0.5 text-xs text-text-muted">{n.news}</p>
                    </div>
                    <span className="whitespace-nowrap font-mono text-xs tabular text-text-muted">
                      {n.chanceOfPlaying === null ? "—" : `${n.chanceOfPlaying}% jogo`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Section>

        {/* ================= 11. referência ================= */}
        <Section
          id="referencia"
          title="Referência"
          eyebrow="Playbook, regras e estado do projeto"
        >
          <SubHeading>Playbook de estratégia</SubHeading>
          <div className="grid gap-4 md:grid-cols-2">
            {PLAYBOOK.map((p) => (
              <div
                key={p.title}
                className="rounded-lg border border-border bg-surface-2 p-4"
              >
                <h4 className="mb-1.5 font-display text-base font-bold tracking-tight">
                  {p.title}
                </h4>
                <p className="text-sm leading-relaxed text-text-muted">{p.body}</p>
                <p className="mt-2 text-[11px] text-text-muted opacity-70">
                  Fonte: {p.source}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <SubHeading>Regras &amp; cheat sheet 2026/27</SubHeading>
            <div className="grid gap-6 md:grid-cols-3">
              {RULES_2026_27.map((group) => (
                <div key={group.section}>
                  <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-accent">
                    {group.section}
                  </p>
                  <dl className="flex flex-col gap-2 text-sm">
                    {group.facts.map((f) => (
                      <div
                        key={f.label}
                        className="flex justify-between gap-3 border-b border-border pb-1.5"
                      >
                        <dt className="text-text-muted">{f.label}</dt>
                        <dd className="text-right font-medium">{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-6 border-t border-border pt-5 text-sm md:grid-cols-2">
            <div>
              <SubHeading>
                <span className="text-accent">Já funciona</span>
              </SubHeading>
              <ul className="flex flex-col gap-1.5 text-text-muted">
                <li>✓ Dados reais e ao vivo da API oficial da FPL</li>
                <li>✓ Motor de pontos esperados modelado sobre as regras do jogo</li>
                <li>✓ Odds de mercado como fonte primária de dificuldade de calendário</li>
                <li>✓ Otimizador de programação linear inteira (plantel + onze em simultâneo)</li>
                <li>✓ Ameaça individual de golo/assistência e bolas paradas por jogador</li>
                <li>✓ Bónus previsto por BPS e pontos de defesa dos guarda-redes</li>
                <li>✓ Risco de concentração (clean sheet como acontecimento único)</li>
                <li>✓ Valor de ranking — pontos que os rivais não fizeram</li>
                <li>✓ <strong>Camada 2</strong> — simulação Monte Carlo contra os rivais reais da liga, a definir a postura de variância</li>
                <li>✓ <strong>Camada 3</strong> — calibração aprendida por posição e torneio de cinco estratégias</li>
                <li>✓ <strong>Planeamento de transferências</strong> a partir do plantel real, com o orçamento real e o -4 avaliado ao longo de 5 jornadas</li>
                <li>✓ Sinal de Wildcard — distância entre o plantel atual e o ideal, em transferências e em pontos</li>
                <li>✓ Revisão da jornada: previsto vs. real jogador a jogador, avaliação do capitão e do banco</li>
                <li>✓ Investigação tática automática duas vezes por semana, com âmbito por jornada e nível de confiança</li>
                <li>✓ Shadow Team, preditor de preços, monitor de lesões, duplas/brancas</li>
              </ul>
            </div>
            <div>
              <SubHeading>
                <span className="text-gold">A caminho</span>
              </SubHeading>
              <ul className="flex flex-col gap-1.5 text-text-muted">
                <li>
                  → Planeamento de transferências a mais de uma jornada de
                  distância: hoje o plano é ótimo para esta semana, mas não
                  antecipa que guardar duas transferências permitiria uma jogada
                  melhor daqui a duas jornadas
                </li>
                <li>→ Valor esperado de cada chip (Bench Boost, Triple Captain, Free Hit), usando o calendário de duplas/brancas e a simulação da Camada 2</li>
                <li>
                  → Login FPL + execução automática de transferências (autopilot
                  com trilhos de segurança) — o desenho de segurança fica
                  combinado antes de mexer em credenciais reais
                </li>
              </ul>
            </div>
          </div>
        </Section>

        </>)}
        {/* MANUTENÇÃO, NO FIM — E A RAZÃO É UMA QUEIXA DIRETA DO DONO.
            Este painel estava em QUINTO lugar na página, acima do plantel do
            próprio gestor. É diagnóstico da máquina, não uma decisão de FPL:
            só interessa quando alguma coisa pára, e nessa altura há um alarme
            vermelho lá em cima a mandar olhar para aqui. Pôr a canalização à
            frente do jogo foi exatamente a crítica que ele fez, e tinha
            razão. */}
        </>)}
        {view === "sistema" && (<>
          <TierHeading label="Ferramentas e sistema" note="ligações e diagnóstico — só interessa quando algo falha" />
        {/* ================= 5. a minha equipa ================= */}
        <Section
          id="minha-equipa"
          title="A Minha Equipa na FPL"
          eyebrow="Ligado ao teu Team ID"
        >
          <MyTeamPanel scored={shadowPlayers} eventId={squadState.fromEvent??picksEvent} isPreseason={isPreseason} activeTeamId={teamId} />
        </Section>

        <Section id="sistema" title="Saúde do sistema">
          <p className="mb-3 text-sm">Época passada · {lastSeasonTable.size?lastSeasonTable.size+" jogadores disponíveis em cache":"sem registos disponíveis"}</p>
          <AutomationPanel
            jobs={jobHealth.filter(j=>!lastSeasonTable.size||j.status!=="vazia"||!j.label.toLowerCase().includes("época passada"))}
            cronSecretConfigured={(process.env.CRON_SECRET ?? "").trim().length > 0}
          />
        </Section>
        </>)}
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-xs text-text-muted md:px-6">
        Dados da API pública e não-oficial da Fantasy Premier League. Não
        afiliado à Premier League ou à FPL.
      </footer>
    </div>
  );
}

