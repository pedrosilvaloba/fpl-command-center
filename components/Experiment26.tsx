import {results,names} from "@/lib/experiment26";
const delta=(x:number)=>x>0?"+"+x:String(x);
type Study=NonNullable<Awaited<ReturnType<typeof results>>>;
function Table({study,ai}:{study:Study;ai:boolean}){
 const base=study.group[0];
 const total=(a:typeof base,i:number)=>a.reduce((n,x)=>n+x.scores[i],0);
 const real=base.reduce((n,x)=>n+x.real,0);
 const n=base.filter(x=>x.minutes>0).length;
 return <>
 <p className="my-2 text-xs">{ai?"Decisões da IA":"Controlo por regras, sem novas decisões da IA"} · {base.length}/18 jornadas · {study.verified} onzes reverificados · {study.closed?"J18 fechada":"J18 provisória"}</p>
 <table className="w-full text-xs tabular-nums text-right">
 <thead><tr><th className="text-left">Teste</th>{["A","B","C"].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{names.map((name,i)=>{
 const rows=study.group.find(r=>r[0]?.test===i+1)??[];
 return <tr key={name} className="border-t border-border"><td className="text-left py-2">{i+1}. {name}</td>
 {[0,1,2].map(j=><td key={j}>{i===7&&base.length===18?real:rows.length!==18?"—":<>{total(rows,j)}{i>0&&<small className="block text-text-muted">{delta(total(rows,j)-total(base,j))}</small>}</>}</td>)}</tr>
 })}</tbody></table>
 <p className="my-2 text-xs">Variação face ao modelo. A mantém os teus 15 e o chip. B gere a época desde a J1. C reinicia a partir do plantel permanente em cada jornada. As decisões de C não formam uma época contínua.</p>
 <p className="text-xs">Minutos arquivados em {n}/18 jornadas. Sem projeção anterior ao prazo, mantém-se a estimativa de base. As notícias incluem apenas artigos anteriores ao prazo que conseguimos recuperar. Os onzes projetados pelos sites não foram arquivados. Elite usa as escolhas da jornada anterior de gestores com pelo menos duas épocas no top 100 mil das três anteriores. Sem IA, esse sinal não altera o modelo. Na J1 a elite mantém a referência.</p>
 <details className="mt-2 text-xs"><summary>Onde se ganharam e perderam pontos</summary>
 {study.group.slice(1).map(rows=>rows.length===18&&<div key={rows[0].test} className="my-3"><strong>{names[rows[0].test-1]}</strong>
 {[0,1,2].map(j=>{
 const diff=rows.map((x,i)=>x.scores[j]-base[i].scores[j]);
 const gains=diff.filter(x=>x>0).length,loss=diff.filter(x=>x<0).length;
 return <p key={j} className="my-1">{"ABC"[j]} · {gains} {gains===1?"vitória":"vitórias"} · {loss} {loss===1?"derrota":"derrotas"} · sem a melhor jornada {delta(diff.reduce((n,x)=>n+x,0)-Math.max(...diff))} pts. {diff.map((x,i)=>x?"J"+(i+1)+" "+delta(x):"").filter(Boolean).join(" · ")}</p>
 })}</div>)}
 </details></>
}
function Effect({rules,ai}:{rules:Study;ai:Study}){
 return <div className="space-y-2 text-xs">
 <h3 className="mt-4 font-bold">O que mudou com a IA?</h3>
 <p>Comparamos cada variante com as suas regras sem IA. Só a IA recebe o texto da imprensa e as escolhas dos gestores. Na gestão livre os planteis podem divergir. As diferenças acumuladas incluem esse efeito.</p>
 <table className="w-full text-right tabular-nums"><thead><tr><th className="text-left">IA vs. regras</th><th>A</th><th>B</th><th>C</th></tr></thead><tbody>
 {ai.group.slice(1).map((a,i)=>a.length===18&&rules.group[i+1].length===18&&<tr key={i} className="border-t border-border"><td className="py-2 text-left">{names[a[0].test-1]}</td>{[0,1,2].map(j=><td key={j}>{delta(a.reduce((sum,x,k)=>sum+x.scores[j]-rules.group[i+1][k].scores[j],0))}</td>)}</tr>)}
 </tbody></table>
 <details><summary>Fontes por jornada</summary>
 <p className="my-1">As menções podem repetir informação. A amostra de gestores exclui quem usou Free Hit na jornada de referência.</p>
 {ai.trace.map(x=><div key={x.g} className="border-t border-border py-2">J{x.g} · {x.n||"—"} gestores · {x.mentions} menções no teste 3
 {x.source.map(([url,at])=><a key={url} className="block underline" href={url}>FFScout · {new Date(at).toLocaleString("pt-PT",{timeZone:"Europe/Lisbon"})}</a>)}</div>)}
 </details>
 {ai.group.slice(1).map((a,i)=>{
 const b=rules.group[i+1];
 if(a.length!==18||b.length!==18)return null;
 const sum=(j:number)=>a.reduce((n,x,k)=>n+x.scores[j]-b[k].scores[j],0);
 return <details key={i} className="rounded-lg bg-surface-2 p-2"><summary className="cursor-pointer">{names[a[0].test-1]} · {["A","B","C"].map((x,j)=>x+" "+delta(sum(j))).join(" · ")}</summary>
 <p className="mt-2">{a.reduce((v,x)=>v+x.calls,0)} chamadas à API · {a.reduce((v,x)=>v+x.tokens,0)} tokens. Cada linha mostra regra → IA.</p>
 {["A","B","C"].map((format,j)=><details key={j} className="my-2"><summary>{format} · {delta(sum(j))} pts</summary>
 {a.map((x,k)=>{
 const y=b[k],d=x.scores[j]-y.scores[j];
 const desc=(r:typeof x)=>[r.chips[j],"C "+r.captains[j],j&&k&&r.moves[j].trim()!=="→"?r.moves[j]:"",r.hits[j]?"−"+r.hits[j]:""].filter(Boolean).join(" · ");
 return <div className="border-t border-border py-2" key={x.g}><b>J{x.g} · {y.scores[j]} → {x.scores[j]} ({delta(d)})</b><p>Regra · {desc(y)}</p><p>{x.calls?"IA":"Sem dados adicionais"} · {desc(x)}</p></div>
 })}
 </details>)}</details>
 })}
 </div>
}
export default async function Experiment26(){
 const [rules,ai]=await Promise.all([results(false).catch(()=>null),results(true).catch(()=>null)]);
 if(!rules?.group[0].length)return null;
 const ready=!!ai?.group.slice(1).some(x=>x.length===18);
 return <section className="space-y-2 border border-border rounded-xl p-4" id="laboratorio">
 <h2 className="font-bold text-lg">Contributo de cada módulo</h2>
 {ready&&ai&&<p className="text-xs">Chamadas à API · {ai.group.flat().reduce((s,x)=>s+x.calls,0)} · {ai.group.flat().reduce((s,x)=>s+x.tokens,0).toLocaleString("pt-PT")} tokens</p>}
 <p className="text-xs">J1–18 · 2026/27 · Uma execução por variante com três formatos no mesmo pedido. Na J1, A e C começam iguais. As previsões foram reconstruídas. Resultados exploratórios, sem garantia de repetição.</p>
 {ready&&ai?<><Table study={ai} ai/><Effect rules={rules} ai={ai}/><details><summary>Controlo sem IA</summary><Table study={rules} ai={false}/></details></>:<Table study={rules} ai={false}/>}
 </section>
}
