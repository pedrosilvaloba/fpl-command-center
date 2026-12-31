import { isValidSquad, type ScoredPlayer } from "./recommend";
import type { SquadState } from "./squadstate";
import { makePlan, planConfidence, solveSquad, type TransferPlan } from "./transferplan";
import { formation, id, leaders, rnd, total, xp } from "./strategy26";
import { assessPlan, legal } from "./decisionGate";

type Request = { buy:number[]; sell:number[]; keep:number[]; allowHit:boolean };
type Result = { plans:TransferPlan[]; reason:string; shortfallM?:number };
type P = ScoredPlayer;
const price = (m:number) => Math.round(m * 10);
const pos = (p:P) => p.element.element_type;
const counts = [0,2,5,5,3];
const eligible = (p:P) => p.pPlay > 0 && p.element.status !== "u" &&
  p.element.chance_of_playing_next_round !== 0 &&
  (!["i","s","n"].includes(p.element.status) || (p.element.chance_of_playing_next_round ?? 0) > 0);

/**
 * Minimum cost for each attainable transfer count, in tenths of a million.
 * Group by club, then keep the cheapest way of reaching each combination of
 * (GK,DEF,MID,FWD,buys). Each club can use at most three slots, so beyond
 * the cheapest three interchangeable players no further price can improve it.
 * This considers the whole eligible market even if the scoring LP is pruned.
 */
function cheapest(players:P[], mandatory:Set<number>, owned:Set<number>, cost:(p:P)=>number, limit:number) {
  type Entry = { cost:number; squad:P[] };
  const clubs = new Map<number,P[]>();
  for (const p of players) {
    const list = clubs.get(p.team.id) ?? [];
    list.push(p);
    clubs.set(p.team.id,list);
  }
  // Mixed radix, with 3*6*6*4 = 432 position combinations.
  const unit = [0,1,3,18,108], step = 432;
  const fixed = players.filter(p => mandatory.has(id(p)));
  const start = fixed.reduce((n,p) => n + unit[pos(p)] + (owned.has(id(p)) ? 0 : step), 0);
  const best = new Map<number,Entry>([[start, {cost:total(fixed,cost), squad:fixed}]]);
  for (const club of clubs.values()) {
    const room = 3 - club.filter(p => mandatory.has(id(p))).length;
    if (!room) continue;
    const layers = [best, ...Array.from({length:room}, () => new Map<number,Entry>())];
    const seen = new Map<number,number>();
    for (const p of club.sort((a,b) => cost(a)-cost(b))) {
      if (mandatory.has(id(p))) continue;
      const buy = !owned.has(id(p)), slot = pos(p), group = slot + (buy ? 4 : 0);
      if ((seen.get(group) ?? 0) >= room) continue;
      seen.set(group,(seen.get(group) ?? 0)+1);
      const delta = unit[slot] + (buy ? step : 0);
      for (let k=room; k>0; k--) for (const [key,v] of layers[k-1]) {
        if (buy && key >= limit * step) continue;
        if (Math.floor(key/unit[slot]) % (counts[slot]+1) >= counts[slot]) continue;
        const next = key + delta, amount = v.cost + cost(p);
        if (amount < (layers[k].get(next)?.cost ?? Infinity))
          layers[k].set(next,{cost:amount,squad:[...v.squad,p]});
      }
    }
    for (const layer of layers.slice(1)) for (const [key,v] of layer)
      if (v.cost < (best.get(key)?.cost ?? Infinity)) best.set(key,v);
  }
  return Array.from({length:limit+1},(_,n) => best.get(step*n+step-1));
}

export function askPlans(pool:ScoredPlayer[], state:SquadState, event:number, request:Request):Result {
  const fail = (reason:string):Result => ({plans:[],reason});
  const free = state.freeTransfers;
  const sales = new Map(state.owned.map(p => [p.elementId,p.sellingPriceM]));
  const owned = new Set(sales.keys()), byId = new Map(pool.map(p => [id(p),p]));
  if (!state.available || state.owned.length !== 15 || owned.size !== 15 ||
      !Number.isInteger(event) || event<1 || event>38 || !Number.isInteger(free) || free<0 || free>5 ||
      !Number.isFinite(state.bankM) || state.bankM<0 ||
      state.owned.some(o => !byId.has(o.elementId) || !Number.isFinite(o.sellingPriceM) || o.sellingPriceM<=0))
    return fail("Faltam dados do plantel permanente, dos preços de venda ou das transferências livres.");
  const current = state.owned.map(o => byId.get(o.elementId)!);
  const valid = (p:P) => Number.isInteger(p.team.id) && counts[pos(p)] > 0 &&
    [p.priceM,p.expectedPoints,xp(p),p.pPlay].every(Number.isFinite) && p.priceM>0;
  if (!current.every(valid) || [1,2,3,4].some(t => current.filter(p => pos(p)===t).length!==counts[t]))
    return fail("O plantel permanente tem posições ou projeções incompletas.");
  const {buy,sell,keep,allowHit} = request;
  if ([buy,sell,keep].some(a => !Array.isArray(a) || a.length>15 || new Set(a).size!==a.length ||
      a.some(k => !Number.isInteger(k) || !byId.has(k))))
    return fail("Há jogadores repetidos ou desconhecidos. Confirma os nomes e os clubes.");
  const label = (k:number) => byId.get(k)!.element.web_name;
  for (const k of sell) {
    if (!owned.has(k)) return fail(label(k)+" não pertence ao teu plantel permanente. Não o podes vender.");
    if (keep.includes(k) || buy.includes(k)) return fail("Pediste para vender e manter ou comprar "+label(k)+" na mesma operação.");
  }
  for (const k of keep) if (!owned.has(k)) return fail(label(k)+" não está no plantel permanente. Para o incluir, pede a compra.");
  for (const k of buy) {
    if (owned.has(k)) return fail("Já tens "+label(k)+" no plantel permanente.");
    if (!valid(byId.get(k)!) || !eligible(byId.get(k)!))
      return fail(label(k)+" está indisponível ou sem projeção válida para esta jornada.");
  }
  const limit = free + (allowHit===true ? 1 : 0);
  if (!limit) return fail("Não tens transferências livres. Podes esperar pela próxima jornada ou simular uma troca por −4 pontos.");
  const forced = new Set([...keep,...buy]), required = [...forced].map(k => byId.get(k)!);
  for (const p of required) {
    if (required.filter(q => pos(q)===pos(p)).length>counts[pos(p)])
      return fail("As compras e os jogadores a manter excedem o limite da posição de "+label(id(p))+".");
    if (required.filter(q => q.team.id===p.team.id).length>3)
      return fail("O limite é de três jogadores por clube. Retira um dos pedidos de "+(p.team.short_name || p.team.name || "esse clube")+".");
  }
  const minimum = [1,2,3,4].reduce((n,t) => n + Math.max(...[buy,sell].map(xs =>
    xs.filter(k => pos(byId.get(k)!)===t).length)),0);
  if (minimum>limit) return fail("Para respeitar as posições precisas de pelo menos "+minimum+
    " trocas. O limite pedido é "+limit+(allowHit?" incluindo um hit.":" sem hits."));
  if (keep.length===15) return fail("Pediste para manter todos os 15 jogadores. Indica quem pode sair.");
  const cost = (p:P) => price(sales.get(id(p)) ?? p.priceM);
  const budget = price(state.bankM) + total(current,cost);
  const basis = {...state,totalBudgetM:budget/10};
  const market = [...byId.values()].filter(p => !owned.has(id(p)) && valid(p) && eligible(p));
  const retained = current.filter(p => !sell.includes(id(p)));
  const frontier = cheapest([...retained,...market],forced,owned,cost,limit);
  const possible = frontier.slice(1).flatMap((x,n) => x ? [{...x,n:n+1}] : []);
  if (!possible.length) return fail("Não há combinação válida com estes limites de clube, posição e trocas. Revê os jogadores a manter ou permite mais uma troca.");
  const affordable = possible.filter(x => x.cost <= budget);
  if (!affordable.length) {
    const shortfallM = (Math.min(...possible.map(x => x.cost))-budget)/10;
    return {plans:[],shortfallM,reason:"Faltam pelo menos £"+shortfallM.toFixed(1).replace(".",",")+
      " M, usando os preços de venda. Escolhe uma entrada mais barata ou liberta verba noutra posição."};
  }

  // At most three solves: shortest, best with free transfers, optional single hit.
  const shortlist = new Set([...retained,...required,...affordable.flatMap(x => x.squad)]);
  for (const t of [1,2,3,4]) {
    const ps = market.filter(p => pos(p)===t);
    for (const score of [(p:P)=>p.expectedPoints,xp,(p:P)=>-p.priceM]) {
      ps.sort((a,b) => score(b)-score(a));
      for (const p of ps.slice(0,12)) shortlist.add(p);
    }
  }
  const none = new Set<number>();
  const hold = makePlan("manter","Manter",current,current,basis,sales,0,none,none);
  const neutral = {chip:null,edge:0};
  const plans:TransferPlan[] = [];
  function add(squad:P[], count:number, exact:boolean) {
    const ids = new Set(squad.map(id));
    const moves = squad.filter(p => !owned.has(id(p))).length;
    const hit = Math.max(0,moves-free);
    const cash = budget-total(squad,cost);
    if (!moves || moves>count || (exact && moves!==count) || hit>1 || (hit && allowHit!==true) ||
        ids.size!==15 || !isValidSquad(squad,Infinity) || cash<0 || sell.some(k => ids.has(k)) ||
        required.some(p => !ids.has(id(p))) || squad.some(p => !owned.has(id(p)) && !eligible(p))) return false;
    const {xi,bench} = formation(squad);
    const pair = leaders(xi)[0];
    if (!pair) return false;
    const title = hit ? "Com um hit de 4 pontos" : moves===1 ? "Troca direta" : moves+" trocas livres";
    const p = makePlan(hit?"com-hit":"gratuitas",title,squad,current,basis,sales,0,none,none);
    Object.assign(p,{xi,bench,captain:pair.captain,viceCaptain:pair.vice,
      xiNextPoints:rnd(total(xi,xp)),xiWindowPoints:rnd(total(xi,q=>q.expectedPoints)),confidence:planConfidence(p)});
    if (p.transfers!==moves || p.hitCost!==4*hit || price(p.bankAfterM)!==cash || !legal(p,hold,free)) return false;
    const assessment = assessPlan(p,hold,neutral,neutral,free,event-1);
    p.netGainVsHold = assessment.gain;
    p.requiredEdge = assessment.scenario?.margin ?? 0;
    p.rationale = assessment.reason || title;
    if (!plans.some(q => q.squad.every(x => ids.has(id(x))))) plans.push(p);
    return true;
  }
  function search(n:number, exact:boolean) {
    const squad = solveSquad({pool:[...shortlist],ownedIds:owned,costM:sales,budgetM:budget/10,
      maxTransfers:n,freeTransfers:free,allowHits:n>free,exactTransfers:exact,forceIds:forced,beta:0,retention:0});
    if (squad && add(squad,n,exact)) return;
    if (exact) {
      const fallback = frontier[n];
      if (fallback && fallback.cost<=budget) add(fallback.squad,n,true);
    }
  }
  const first = affordable[0].n;
  search(first,true);
  if (first < free) search(free,false);
  if (allowHit===true && first<=free && affordable.some(p => p.n===free+1)) search(free+1,false);
  if (!plans.length) return fail("Não consegui validar um onze, o orçamento e a capitania para esta combinação.");
  const direct = possible[0];
  const extra = first>direct.n ? "A opção mais curta exige "+first+" trocas para caber no orçamento. " : "";
  const fee = plans[0].hitCost ? "É necessário um hit de 4 pontos." : "A primeira opção não custa pontos.";
  return {plans,reason:extra+fee+(state.sellingPriceIsEstimated?" Preços de venda estimados.":"")};
}
