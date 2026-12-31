import ReplayDiagnosis from "./ReplayDiagnosis";
import {getRedis} from "@/lib/kv";
import {getBootstrap,getEntryPicks,getEventLive} from "@/lib/fpl-client";
import {DEFAULT_TEAM_ID} from "@/lib/constants";
import type {Outcome} from "@/lib/replay";
import {simulateLineup,type SimulatedPlayer} from "@/lib/lineupsettlement";
import {gunzipSync} from "node:zlib";
type Row=Partial<Outcome>&{g:number;real:number;fixed:Outcome["fixed"];model:Outcome["model"]};
const keys=["fixed","ai","model","managed"] as const;
const labels=["Modelo · teus 15","IA · teus 15","Modelo · gestão livre","IA · gestão livre"];
async function close18(r:Row){
 if(!r.ai||!r.managed)return false;
 const [b,p,l]=await Promise.all([getBootstrap(),getEntryPicks(Number(DEFAULT_TEAM_ID),18),getEventLive(18)]);
 if(!b.events[17]?.finished||!b.events[0].deadline_time.startsWith("2026"))return false;
 const players=new Map<number,SimulatedPlayer>();
 for(const e of l.elements)players.set(e.id,{id:e.id,position:b.elements.find(x=>x.id===e.id)?.element_type as SimulatedPlayer["position"],minutes:e.stats.minutes,points:e.stats.total_points});
 const total=p.picks.reduce((n,x)=>n+players.get(x.element)!.points*x.multiplier,0);
 if(total!==p.entry_history.points)return false;
 const scores=keys.map(k=>{const s=r[k]!;return s.line?simulateLineup({...s.line,players,chip:s.chip,hitCost:s.hit}):null});
 if(scores.some(x=>!x?.reliable))return false;
 keys.forEach((k,i)=>{r[k]!.pts=scores[i]!.points});
 r.real=total-p.entry_history.event_transfers_cost;
 return true;
}
export default async function ReplayResults(){
 try{
 const db=getRedis();
 if(!db)return null;
 const prefix="replay26:18:",gs=Array.from({length:18},(_,i)=>i+1);
 const results=await db.mget<(Outcome|null)[]>(...gs.map(g=>prefix+(g===1?"locked:":"v2:")+g));
 const rows:Row[]=[];
 for(const g of gs){
 const r=results[g-1];
 if(r){rows.push(r);continue}
 const m=await db.get<string>(prefix+"math"+g);
 if(!m)continue;
 const old=g<=6?await db.get<Outcome>(prefix+"locked:"+g):null;
 rows.push({...JSON.parse(gunzipSync(Buffer.from(m,"base64")).toString()),g,ai:old?.ai});
 }
 if(!rows.length)return null;
 const last=rows.find(x=>x.g===18);
 const settled=last?await close18(last).catch(()=>false):false;
 const closed=rows.filter(x=>x.g!==18||settled);
 const sum=(r:Row[],k:typeof keys[number])=>r.reduce((n,x)=>n+x[k]!.pts,0);
 const total=(r:Row[])=>r.reduce((n,x)=>n+x.real,0);
 return <section id="simulacao18" className="space-y-3 rounded-xl border border-border p-4 text-sm">
 <strong>Simulação retroativa · J1–18</strong>
 <p>{rows.filter(x=>x.ai).length}/18 escolhas da IA com o teu plantel · {rows.filter(x=>x.managed).length}/18 com gestão independente.</p>
 <p>J1–{closed.at(-1)?.g} · Tu {total(closed)} · Modelo com os teus 15 {sum(closed,"fixed")} · Modelo com gestão livre {sum(closed,"model")}</p>
 {(["ai","managed"] as const).map(k=>{
 const paired=closed.filter(x=>x[k]);
 if(!paired.length)return null;
 const diff=sum(paired,k)-total(paired);
 return <div key={k} className="rounded-lg border border-border p-3">
 <b>{k==="ai"?"Teus 15":"Gestão livre"} · {paired.length===1?"J1":"J1–"+paired.at(-1)?.g}</b>
 <p>Tu {total(paired)} · Modelo {sum(paired,k==="ai"?"fixed":"model")} · IA {sum(paired,k)} ({diff>0?"+":""}{diff} pts face a ti)</p></div>
 })}
 <p className="text-xs text-text-muted">Nos teus 15 mantêm-se as tuas compras, chips e penalizações. Na gestão livre cada equipa começa com £100 M. Preços históricos, minutos e forma anteriores ao prazo. Sem arquivo completo de notícias, lesões ou previsões iniciais. As escolhas foram reconstruídas hoje.</p>
 <table className="w-full text-right tabular-nums text-xs"><thead><tr><th rowSpan={2}>J</th><th rowSpan={2}>Tu</th><th colSpan={2}>Teus 15</th><th colSpan={2}>Gestão livre</th></tr><tr><th>Modelo</th><th>IA</th><th>Modelo</th><th>IA</th></tr></thead>
 <tbody>{rows.map(r=><tr key={r.g}><td>{r.g}{r.g===18&&!settled?"*":""}</td><td>{r.real}</td>{keys.map(k=><td key={k}>{r[k]?.pts??"—"}</td>)}</tr>)}</tbody></table>
 {!settled&&rows.length===18&&rows.every(r=>r.ai&&r.managed)&&<p>J1–18 provisório · Tu {total(rows)} · IA com os teus 15 {sum(rows,"ai")} · IA livre {sum(rows,"managed")}</p>}
 {!settled&&<p className="text-xs">* J18 provisória. Todas as equipas usam pontos por jogador. O histórico oficial pode divergir.</p>}
 {rows.length===18&&rows.every(r=>r.ai&&r.managed)&&total(rows.slice(0,17))===973&&sum(rows.slice(0,17),"managed")===969&&sum(rows.slice(0,17),"ai")===930&&<ReplayDiagnosis/>}
 <details><summary className="cursor-pointer">Onzes, capitães, transferências e chips</summary>
 {rows.map(r=><details key={r.g} className="my-2"><summary className="cursor-pointer">J{r.g}</summary>
 {keys.map((k,i)=>{const a=r[k];return a?<div key={k} className="my-3 text-xs"><b>{labels[i]} · {a.pts} pts · {a.chip||"sem chip"}</b>
 <p>C {a.cap} · V {a.vice} · Penalização {a.hit} pts</p>
 <p>Onze · {a.xi.join(", ")}</p><p>Banco · {a.bench.join(", ")}</p>
 {i>=2&&<><p>Entradas · {a.buy.join(", ")||"—"}</p><p>Saídas · {a.sell.join(", ")||"—"}</p><p>Saldo permanente £{(a.bank/10).toFixed(1)} M · {a.free} livres na próxima jornada</p></>}</div>:null})}</details>)}</details></section>
 }catch{return <p>Simulação temporariamente indisponível.</p>}
}
