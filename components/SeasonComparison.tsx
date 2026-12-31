import Duel19 from "./Duel19";
import Comparison19 from "./Comparison19";
import Experiment26 from "./Experiment26";
import ThirdResults from "./ThirdResults";
import Study26 from "./Study26";
import ReplayResults from "./ReplayResults";
import OfficialCheck from "./OfficialCheck";
import {getEntryTransfers,getEntryPicks,getBootstrap,getEntryHistory} from "@/lib/fpl-client";
import {DEFAULT_TEAM_ID} from "@/lib/constants";
import type {DecisionHistory} from "@/lib/decisions";
import type {FplEvent} from "@/lib/types";

export default async function SeasonComparison({history,events}:{history:DecisionHistory;events:FplEvent[]}){
 const data=await getEntryHistory(Number(DEFAULT_TEAM_ID)).catch(()=>null);
 if(!data)return null;
 const rows=data.current.filter(h=>h.event<=18).map(h=>{
   const e=events.find(x=>x.id===h.event);
   const r=history.rows.find(x=>x.event===h.event);
   const s=r?.outcome?.settlement;
   const real=h.points-h.event_transfers_cost;
   const recorded=e?.finished&&r?.advice&&r.outcome&&s&&Date.parse(r.advice.at)<Date.parse(e.deadline_time)
     &&Date.parse(r.outcome.settledAt)>Date.parse(e.deadline_time)&&s.actualViaMultipliers===real?s.simulated:null;
   return {gw:h.event,closed:e?.finished,real,recorded,chip:data.chips.find(c=>c.event===h.event)?.name};
 });
 const closed=rows.filter(r=>r.closed),paired=closed.filter(r=>r.recorded!=null);
 const team=Number(DEFAULT_TEAM_ID),last=data.current.at(-1)?.event;
 const official=last?await Promise.all([getEntryPicks(team,last),getEntryTransfers(team),getBootstrap()]).then(([p,t,b])=>{
  const name=(k?:number)=>b.elements.find(e=>e.id===k)?.web_name??"—";
  return <OfficialCheck team={team} event={last} chip={p.active_chip??null} captain={name(p.picks.find(x=>x.is_captain)?.element)}
   moves={t.filter(x=>x.event===last).map(x=>name(x.element_out)+" → "+name(x.element_in))}/>;
 }).catch(()=>null):null;
 return <><Duel19/><details><summary>Versão anterior · transferências e IA</summary><Comparison19/></details><details><summary>Testes anteriores e módulos da IA</summary><Experiment26/><ThirdResults/></details>{official}<details><summary>Arquivo · versões anteriores</summary><Study26/><ReplayResults/></details><section id="historico18" className="space-y-2 rounded-xl border border-border p-4 text-sm">
 <strong>J1–18 · resultados e conselhos da época</strong>
 <p>{closed.length} jornadas fechadas · {closed.reduce((n,r)=>n+r.real,0)} pontos teus após penalizações.</p>
 <p>Nas {paired.length} jornadas com conselho verificado · Tu {paired.reduce((n,r)=>n+r.real,0)} · Modelo da época {paired.reduce((n,r)=>n+(r.recorded??0),0)}</p>
 <details><summary className="cursor-pointer">Ver jornada a jornada</summary>
 <table className="w-full text-right tabular-nums"><thead><tr><th>J</th><th>Chip</th><th>Tu</th><th>Modelo da época</th></tr></thead>
 <tbody>{rows.map(r=><tr key={r.gw}><td>{r.gw}</td><td>{r.chip??"—"}</td><td>{r.real}{!r.closed?"*":""}</td><td>{r.recorded??"—"}</td></tr>)}</tbody></table>
 <p className="text-xs">* Provisório. Só entram conselhos anteriores ao prazo com pontuação real reconciliada. A IA começou na J19.</p></details>
 </section></>;
}
