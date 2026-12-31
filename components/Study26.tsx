import {inspectStudy} from "@/lib/studyReview";
import {studyKey,type Row} from "@/lib/study26";
import {getRedis} from "@/lib/kv";
import {rounds} from "@/lib/replayData";
import {resultKey,type Outcome} from "@/lib/replay";
import {getBootstrap,getEntryPicks,getEventLive} from "@/lib/fpl-client";
import {simulateLineup,type SimulatedPlayer} from "@/lib/lineupsettlement";
import {DEFAULT_TEAM_ID} from "@/lib/constants";
const keys=["fixed","ai","model","managed"] as const;
const labels=["Modelo · teus 15","IA · teus 15","Modelo · gestão livre","IA · gestão livre"];
const delta=(n:number)=>n>0?"+"+n:String(n);
async function settle(old:Outcome,latest:Row){
 const b=await getBootstrap();if(!b.events[17]?.finished||!b.events[0].deadline_time.startsWith("2026"))return false;
 const [p,l]=await Promise.all([getEntryPicks(Number(DEFAULT_TEAM_ID),18),getEventLive(18)]);
 const players=new Map<number,SimulatedPlayer>();
 for(const e of l.elements)players.set(e.id,{id:e.id,position:b.elements.find(x=>x.id===e.id)?.element_type as SimulatedPlayer["position"],minutes:e.stats.minutes,points:e.stats.total_points});
 const total=p.picks.reduce((n,x)=>n+players.get(x.element)!.points*x.multiplier,0);
 if(total!==p.entry_history.points)return false;
 const lines=[old,latest].flatMap(a=>keys.map(k=>a[k]));
 const calc=lines.map(x=>simulateLineup({...x.line,chip:x.chip,hitCost:x.hit,players}));
 if(calc.some(x=>!x.reliable))return false;
 lines.forEach((x,i)=>{x.pts=calc[i].points});
 latest.real=old.real=total-p.entry_history.event_transfers_cost;return true;
}
export default async function Study26(){
 try{
 const db=getRedis();if(!db)return null;
 const [old,rows]=await Promise.all([db.mget<Outcome[]>(...rounds.map(resultKey)),db.mget<Row[]>(...rounds.map(studyKey))]);
 if(!rows.every((r,i)=>r&&r.g===i+1&&old[i]?.real===r.real))return <p>Comparação incompleta.</p>;
 const checks=await inspectStudy(rows).catch(()=>[]);
 const closed=await settle(old[17],rows[17]).catch(()=>false);
 if(closed)for(const x of checks)x.windows=x.windows.map((v,i)=>x.g+[1,3,5][i]-1>=18?null:v);
 const table=(n:number)=>{
 const sum=(a:(Outcome|Row)[],k:typeof keys[number])=>a.slice(0,n).reduce((s,r)=>s+r[k].pts,0);
 const actual=rows.slice(0,n).reduce((s,r)=>s+r.real,0);
 return <><p className="font-semibold">J1–{n} · Tu {actual} pts {n===18&&!closed?"· provisório":""}</p>
 <table className="w-full text-right tabular-nums text-xs"><thead><tr><th className="text-left">Estratégia</th><th>Antes</th><th>Agora</th><th>Δ</th><th>vs. tu</th></tr></thead>
 <tbody>{keys.map((k,i)=>{const a=sum(old,k),b=sum(rows,k);return <tr key={k}><td className="text-left">{labels[i]}</td><td>{a}</td><td>{b}</td><td>{delta(b-a)}</td><td>{delta(b-actual)}</td></tr>})}</tbody></table></>};
 return <section id="estudo26" className="space-y-3 rounded-xl border border-accent/50 p-4 text-sm">
 <strong className="text-accent">Versões 1 e 2 · 18 jornadas</strong>
 {table(18)}{!closed&&table(17)}
 <p className="text-xs">Mesmos dados históricos e custos. Gestão livre a partir de £100 M. As duas versões foram simuladas após os jogos. Não havia arquivo completo de notícias, odds ou decisões dos adversários. Este teste não mede o efeito dessas fontes.</p>
 {checks.length>=13&&<details className="text-xs"><summary className="cursor-pointer">Auditoria · 72 onzes e impacto das compras</summary>
 <p className="my-2">J1–17 · pontos extra da braçadeira, incluindo Triple Captain. Tu {checks.slice(0,17).reduce((n,r)=>n+r.realArm,0)} · IA com os teus 15 {checks.slice(0,17).reduce((n,r)=>n+r.fixedArm,0)} · IA livre {checks.slice(0,17).reduce((n,r)=>n+r.arm,0)}.</p>
 <p>Gestão livre · pontos de quem entrou menos quem saiu após custos, incluindo suplentes. Janela fixa, mesmo com transferências posteriores. As janelas sobrepõem-se. Não somar os ganhos. Após o fecho da J18, só se mostram janelas já verificadas até à J17.</p>
 <table className="w-full text-right tabular-nums"><thead><tr><th>J</th><th>Trocas</th><th>1 J</th><th>3 J</th><th>5 J</th></tr></thead><tbody>
 {checks.filter(x=>x.transfers).map(x=><tr key={x.g}><td>{x.g}</td><td>{x.transfers}</td>{x.windows.map((v,j)=><td key={j}>{v===null?"—":delta(v)}</td>)}</tr>)}</tbody></table>
 </details>}
 <details><summary className="cursor-pointer">Nova versão · decisões por jornada</summary>
 <p className="my-2 text-xs">Na gestão livre, a IA chegou à J19 com Free Hit e Triple Captain. Só pode usar um. A proteção contra esse conflito foi reforçada após este teste.</p>
 {rows.map(r=><details key={r.g} className="border-t border-border py-2 text-xs"><summary className="cursor-pointer">J{r.g} · Tu {r.real} · IA teus 15 {r.ai.pts} · IA livre {r.managed.pts} ({delta(r.managed.pts-old[r.g-1].managed.pts)} face à anterior)</summary>
 <p>{r.plans} planos de gestão livre · Onze escolhido vs. manter, sem braçadeira nem chips {r.g===1?"—":delta(r.matches-r.control)}</p>
 {keys.map((k,i)=>{const x=r[k];return <div key={k} className="my-3"><b>{labels[i]} · {x.pts} pts · {x.chip||"sem chip"}</b>
 <p>C {x.cap} · V {x.vice}</p><p>Onze · {x.xi.join(", ")}</p><p>Banco · {x.bench.join(", ")}</p>
 {i>=2&&<><p>Entradas · {x.buy.join(", ")||"—"}</p><p>Saídas · {x.sell.join(", ")||"—"}</p><p>Saldo £{(x.bank/10).toFixed(1)} M · Penalização {x.hit} · {x.free} livres a seguir</p></>}</div>})}
 </details>)}</details></section>
 }catch{return <p>Estudo temporariamente indisponível.</p>}
}
