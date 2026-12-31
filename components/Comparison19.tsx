import {publishedComparison} from "@/lib/compare19";

const signed=(n:number)=>n>0?"+"+n:String(n);
const labels=["A · Mesmo plantel","B · Época completa","C · Recomeçar a cada jornada"];
const chipName:Record<string,string>={wildcard:"Wildcard",freehit:"Free Hit",bboost:"Bench Boost","3xc":"Triplo capitão"};

export default async function Comparison19(){
 const r=await publishedComparison().catch(()=>null);
 if(!r)return null;
 return <section id="comparacao19" className="mb-5 scroll-mt-24 space-y-3 rounded-xl border border-accent/40 bg-surface-2 p-4 text-sm">
   <div className="flex flex-wrap justify-between gap-2">
     <h3 className="font-semibold">Transferências e IA · J1 a J18</h3>
     <strong className="text-accent">A tua equipa · {r.real} pts</strong>
   </div>
   <table className="w-full text-right text-xs tabular-nums">
     <thead><tr className="text-text-muted"><th scope="col" className="text-left">Simulação</th>
       <th scope="col">Antes</th><th scope="col">Modelo</th><th scope="col">IA</th><th scope="col">App</th>
     </tr></thead>
     <tbody>{labels.map((label,j)=><tr className="border-t border-border" key={label}>
       <th scope="row" className="py-2 text-left font-medium">{label}</th>
       <td>{r.previousAI[j]}</td><td>{r.model[j]}</td><td>{r.raw[j]??"—"}</td>
       <td className="font-semibold">{r.ai[j]} <span className="block text-accent">{signed(r.ai[j]-r.previousAI[j])}</span></td>
     </tr>)}</tbody>
   </table>
   <p className="text-xs text-text-muted">Antes = IA combinada anterior. Modelo = novas regras sem IA. IA = proposta antes da validação. App = plano final e diferença face à versão anterior.</p>
   <p>{r.matched.reduce((a,b)=>a+b,0)} de 54 decisões coincidiram com o modelo. A app aceitou {r.accepted.reduce((a,b)=>a+b,0)} alterações e rejeitou {r.rejected.reduce((a,b)=>a+b,0)}.</p>
   <details className="text-xs"><summary className="cursor-pointer font-semibold">Ver as 18 jornadas e os chips</summary>
     <p className="my-2">A usa os teus 15 jogadores, chips e penalizações. B gere o plantel, dinheiro, transferências e chips desde a J1. C parte do teu plantel permanente antes das trocas de cada jornada. As semanas de C são independentes.</p>
     <table className="w-full text-right tabular-nums">
       <thead><tr><th scope="col" className="text-left">J</th><th scope="col">Tu</th><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th><th scope="col">B · chip / trocas</th></tr></thead>
       <tbody>{r.rounds.map(w=><tr key={w.g} className="border-t border-border">
         <th scope="row" className="py-1 text-left">{w.g}</th><td>{w.real}</td>
         {w.ai.map((n,j)=><td key={j}>{n}</td>)}
         <td>{chipName[w.chips[1]]??""} {w.moves[1]??"Início"}</td>
       </tr>)}</tbody>
     </table>
     <p className="my-2">Nos casos em que a app rejeitou o parecer, estes seriam os pontos antes e depois da validação.</p>
     {r.rounds.flatMap(w=>w.status.map((s,j)=>s==="rejected"?<p key={w.g+"-"+j}>J{w.g} · {labels[j]} · {w.raw[j]} → {w.ai[j]} pts</p>:null))}
     <p className="mt-2 text-text-muted">Simulação retrospetiva de 2026/27. Só foram usados indícios anteriores ao prazo. Há projeções de minutos arquivadas em {r.rounds.filter(x=>x.minutes>0).length} jornadas. Nas restantes, usaram-se estimativas. Os resultados incluem substituições automáticas e penalizações.</p>
   </details>
 </section>;
}
