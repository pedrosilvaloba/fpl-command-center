import {publishedDuel} from "@/lib/duelReplay";

const labels=["A · Mesmo plantel","B · Época completa","C · Decisão semanal"];
const signed=(n:number)=>n>0?"+"+n:String(n);
const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
const names:Record<string,string>={freehit:"Free Hit",bboost:"Bench Boost",wildcard:"Wildcard","3xc":"Triplo capitão"};
export default async function Duel19(){
 const r=await publishedDuel().catch(()=>null);
 if(!r)return null;
 const corrections=sum(r.repaired);
 return <section id="duelo19" className="mb-5 scroll-mt-24 space-y-3 rounded-xl border border-accent/40 bg-surface-2 p-4 text-sm">
  <div className="flex flex-wrap justify-between gap-2">
   <h3 className="font-semibold">Modelo, analista e árbitro · J1 a J18</h3>
   <strong className="text-accent">A tua equipa · {r.real} pts</strong>
  </div>
  <div className="overflow-x-auto">
   <table className="w-full text-right text-xs tabular-nums">
    <thead><tr className="text-text-muted"><th scope="col" className="text-left">Simulação</th>
      <th scope="col">Antes</th><th scope="col">Modelo</th><th scope="col">Final</th><th scope="col">vs. antes</th><th scope="col">vs. tu</th></tr></thead>
    <tbody>{labels.map((label,j)=><tr key={label} className="border-t border-border">
      <th scope="row" className="py-2 text-left font-medium">{label}</th>
      <td>{r.previousAI[j]}</td><td>{r.model[j]}</td><td className="font-semibold">{r.ai[j]}</td>
      <td>{signed(r.ai[j]-r.previousAI[j])}</td><td>{signed(r.ai[j]-r.real)}</td>
    </tr>)}</tbody>
   </table>
  </div>
  <p className="text-xs text-text-muted">A mantém os teus 15, chips e penalizações. B gere plantel, dinheiro, trocas e chips desde a J1. C recupera o teu plantel permanente antes de cada jornada. As simulações são alternativas e não se somam.</p>
  <p>Em 54 comparações houve {sum(r.matched)} acordos. Nas restantes o árbitro preferiu o analista {sum(r.accepted)} vezes e o modelo {sum(r.rejected)} vezes.</p>
  <details className="text-xs">
   <summary className="cursor-pointer font-semibold">Quanto valeu a arbitragem na própria jornada?</summary>
   <p className="my-2">O modelo volta a decidir com o mesmo plantel inicial do árbitro em cada jornada. Em B, estas diferenças isolam o efeito imediato, sem atribuir ao árbitro de hoje as trocas de semanas anteriores.</p>
   {labels.map((label,j)=>{
     const diff=r.rounds.map(w=>w.ai[j]-w.paired[j]);
     return <p className="mb-1" key={label}>{label} · <strong>{signed(r.ai[j]-r.paired[j])} pts</strong> · {diff.filter(n=>n>0).length} melhores, {diff.filter(n=>n<0).length} piores, {diff.filter(n=>!n).length} iguais.</p>;
   })}
   <p className="mt-2">Analista antes da arbitragem · A {r.raw[0]} pts · B {r.raw[1]===null?"sem total autónomo após a divergência na J"+r.diverged:r.raw[1]+" pts"} · C {r.raw[2]} pts.</p>
  </details>
  <details className="text-xs"><summary className="cursor-pointer font-semibold">Pontos, transferências e chips por jornada</summary>
   <table className="mt-2 w-full text-right tabular-nums">
    <thead><tr><th scope="col" className="text-left">J</th><th scope="col">Tu</th><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th><th scope="col">B · chip / trocas</th></tr></thead>
    <tbody>{r.rounds.map(w=><tr key={w.g} className="border-t border-border">
     <th scope="row" className="py-1 text-left">{w.g}</th><td>{w.real}</td>{w.ai.map((pts,j)=><td key={j}>{pts}</td>)}
     <td>{names[w.chips[1]]??"—"} · {w.moves[1]??"início"}{w.hits[1]>0?" (−"+w.hits[1]+")":""}</td>
    </tr>)}</tbody>
   </table>
  </details>
  <details className="text-xs"><summary className="cursor-pointer font-semibold">Decisões que dividiram o modelo e o analista</summary>
   {r.rounds.map(w=>w.status.map((s,j)=>s==="matched"?null:<details key={w.g+"-"+j} className="my-2 border-t border-border pt-2">
     <summary className="cursor-pointer">J{w.g} · {labels[j]} · {s==="accepted"?"Analista":"Modelo"} · {signed(w.ai[j]-w.paired[j])} pts face ao modelo</summary>
     <p className="mt-2">Modelo {w.paired[j]} · Analista {w.raw[j]} · Final {w.ai[j]} {w.repaired[j]?"· seleção do analista corrigida para cumprir as regras":""}</p>
     <p>Analista · {w.analystReasons[j]}</p>
     <p>Árbitro · {w.reasons[w.g===1&&j===2?0:j]}</p>
     <p>Contraponto · {w.counterarguments[w.g===1&&j===2?0:j]}</p>
    </details>))}
  </details>
  <p className="text-xs text-text-muted">Reconstrução histórica com os dados disponíveis antes de cada fecho. {r.rounds.filter(w=>w.minutes>0).length} jornadas com previsões de minutos arquivadas. As restantes usam estimativas. {corrections} seleções corrigidas antes da arbitragem. A amostra de 18 jornadas não demonstra vantagem futura.</p>
 </section>;
}
