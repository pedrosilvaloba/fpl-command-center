import {compareMinutes} from "@/lib/decisionCheck";
import type {TransferPlan} from "@/lib/transferplan";
export default function CompareNow({plan,hold,chip}:{plan:TransferPlan;hold:TransferPlan;chip:string|null}){
 const rows=chip==="freehit"||chip==="wildcard"?[]:compareMinutes(plan,hold);
 return <section id="comparar" className="scroll-mt-32 rounded-xl border border-border p-3 text-sm">
 <h3 className="font-bold">Manter ou mudar · esta jornada</h3>
 <div className="my-3 grid gap-2 sm:grid-cols-2">{[hold,plan].map((p,i)=>{
 const pts=p.xiNextPoints+(p.captain?.expectedPointsNext??0)*(i&&chip==="3xc"?2:1)+(i&&chip==="bboost"?p.bench.reduce((a,b)=>a+b.expectedPointsNext,0):0)-p.hitCost;
 return <div key={i} className="rounded-lg bg-surface-2 p-3"><strong>{i?"Plano proposto":"Manter sem chip"} · {pts.toFixed(1)} pts</strong>
 <p className="my-1">C · {p.captain?.element.web_name} · V · {p.viceCaptain?.element.web_name}</p>
 <p>Banco · {p.bench.map(x=>x.element.web_name).join(", ")}</p>
 <p>Saldo £{p.bankAfterM.toFixed(1)} M · Custo {p.hitCost} pts</p>
 <details><summary>Onze e trocas</summary>{p.xi.map(x=>x.element.web_name).join(", ")}{p.moves.map(m=><p key={m.out.element.id}>{m.out.element.web_name} → {m.in.element.web_name}</p>)}</details></div>})}</div>
 {rows.map(x=><div key={x.name}><strong>Se {x.name} jogar mais</strong>
 {x.rows.map(r=><details key={r.m}><summary>{r.m} min · plano vs. manter {r.gain>0?"+":""}{r.gain.toFixed(1)} pts · saldo a 5 J {r.window.toFixed(1)}</summary>Ao manter · C {r.cap} · banco {r.bench}</details>)}
 <p className="text-xs">{x.cross!=null?"Abaixo da margem de "+plan.requiredEdge.toFixed(1)+" a partir de "+x.cross+" min.":"Margem preservada nos cenários."} Teste aproximado de minutos nesta jornada com novo onze. A coluna de cinco jornadas exclui a braçadeira.</p></div>)}
 </section>
}
