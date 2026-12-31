import {report,columns} from "@/lib/thirdResults";
const labels=["A · Modelo","A · IA","B · Modelo","B · IA","C · Modelo","C · IA","C · Manter"];
const signed=(n:number)=>n>0?"+"+n:String(n);
export default async function ThirdResults(){
 const data=await report().catch(()=>null);
 if(!data)return <p>Estudo em atualização</p>;
 const {rows,old,closed,expiryCheck:check}=data;
 const label=(chip:string)=>chip==="bboost"?"Bench Boost":"Triplo Capitão";
 const real=rows.reduce((n,x)=>n+x.real,0);
 return <section id="estudo3" className="scroll-mt-32 rounded-xl border border-accent/50 p-4 text-sm">
 <h2 className="text-xl font-bold">J1–18 · Tu {real} pts {closed?"":"· J18 provisória"}</h2>
 <p className="mb-3 text-xs">A · os teus 15 e chip reais. B · gestão livre desde a J1. C · recomeça a cada prazo com a tua equipa permanente antes das trocas.</p>
 <table className="w-full text-right tabular-nums text-xs"><thead><tr><th className="text-left">Estratégia</th><th>Anterior</th><th>Estudo 3</th><th>Δ</th><th>vs. tu</th></tr></thead>
 <tbody>{columns.map((k,i)=>{
 const n=rows.reduce((s,x)=>s+x[k].pts,0);
 const prev=k==="fixed"||k==="ai"||k==="model"||k==="managed"?old.reduce((s,x)=>s+x[k].pts,0):null;
 return <tr className="border-t border-border" key={k}><td className="py-2 text-left">{labels[i]}</td><td>{prev??"—"}</td><td><strong>{n}</strong></td><td>{prev?signed(n-prev):"—"}</td><td>{signed(n-real)}</td></tr>})}</tbody></table>
 {check&&<details className="my-3 rounded-lg bg-surface-2 p-3"><summary>J18 · impacto da nova regra de chips · {signed(check.gain)} pts</summary>
 <p>Com o mesmo onze, banco e capitão da IA livre, o calendário indicaria {label(check.chip)} na J18 e reservaria {label(check.reserved)} para a J19.</p>
 {check.forecasts.map(([bb,tc],i)=><p key={i}>J{18+i} · ganho previsto com banco {bb.toFixed(1)} ou capitão {tc.toFixed(1)} pts</p>)}
 <p>J18 · sem chip {rows[17].managed.pts} · Bench Boost {check.bench} · Triplo Capitão {check.triple}. A escolha foi calculada com projeções reconstruídas até à J17.</p>
 <p>Teste isolado após a jornada, sem repetir decisões da IA. A tabela original permanece intacta. Falta medir a segunda utilização na J19.</p></details>}
 <details className="my-3"><summary>Quanto acrescentou a IA?</summary>
 {(["ai","managed","reset"] as const).map((k,i)=>{
 const base=(["fixed","model","resetMath"] as const)[i];
 const d=rows.map(r=>r[k].pts-r[base].pts),sum=d.reduce((a,b)=>a+b,0);
 return <p className="my-2" key={k}>{["A","B","C"][i]} · {signed(sum)} vs. modelo · {d.filter(n=>n>0).length} vitórias · {d.filter(n=>n===0).length} empates · {d.filter(n=>n<0).length} derrotas · sem a melhor jornada {signed(sum-Math.max(...d))} · sem chips de ambos {signed(d.reduce((n,v,j)=>n+(!rows[j][k].chip&&!rows[j][base].chip?v:0),0))}</p>})}
 <p>Comparações de pontos por jornada, sem isolar efeitos acumulados. Uma vantagem pode depender de uma só semana.</p></details>
 <details><summary>Ver as 18 jornadas, trocas e capitães</summary>
 {rows.map(r=><details key={r.g} className="my-2 border-t border-border py-2 text-xs"><summary>J{r.g} · Tu {r.real} · IA A {r.ai.pts} / B {r.managed.pts} / C {r.reset.pts}</summary>
 <p>C · {r.g===1?"Plantel inicial":r.startFree+" livres · £"+(r.startCash/10).toFixed(1)+" M em caixa · "+r.estimated+" preços sem histórico"}</p>
 {columns.map((k,i)=>{const x=r[k];return <div key={k} className="my-3"><strong>{labels[i]} · {x.pts} pts · {x.chip||"sem chip"} · custo {x.hit}</strong><p>C {x.cap} · V {x.vice}</p>
 <p>Onze · {x.xi.join(", ")}</p><p>Banco · {x.bench.join(", ")}</p>
 {i>=2&&r.g>1&&!!x.buy.length&&<p>Saem {x.sell.join(", ")} · Entram {x.buy.join(", ")}</p>}</div>})}</details>)}</details>
 <p className="mt-3 text-xs text-text-muted">Estudo 3 anterior à nova regra de chips · 18 chamadas conjuntas · {data.verified===126?"126 onzes conferidos":"verificação em falta"}.  Em C, a J1 coincide com A. O mesmo chip pode reaparecer em C até o usares na realidade. Falta o arquivo integral de notícias, rivais e odds. Os cenários partilham contexto e usam opções históricas reconstruídas. Os resultados não são um registo de recomendações em direto.</p>
 </section>
}
