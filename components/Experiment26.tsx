import {results,names} from "@/lib/experiment26";
const delta=(x:number)=>x>0?"+"+x:String(x);
type Study=NonNullable<Awaited<ReturnType<typeof results>>>;
function Table({study,ai}:{study:Study;ai:boolean}){
 const base=study.group[0];
 const total=(a:typeof base,i:number)=>a.reduce((n,x)=>n+x.scores[i],0);
 const real=base.reduce((n,x)=>n+x.real,0);
 const n=base.filter(x=>x.minutes>0).length;
 return <>
 <p className="my-2 text-xs">{ai?"Decisões da IA":"Controlo por regras, sem novas decisões da IA"} · {base.length}/18 jornadas · {study.closed?"J18 fechada":"J18 provisória"}</p>
 <table className="w-full text-xs tabular-nums text-right">
 <thead><tr><th className="text-left">Teste</th>{["A","B","C"].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{names.map((name,i)=>{
 const rows=study.group.find(r=>r[0]?.test===i+1)??[];
 return <tr key={name} className="border-t border-border"><td className="text-left py-2">{i+1}. {name}</td>
 {[0,1,2].map(j=><td key={j}>{i===7&&base.length===18?real:rows.length!==18?"—":<>{total(rows,j)}{i>0&&<small className="block text-text-muted">{delta(total(rows,j)-total(base,j))}</small>}</>}</td>)}</tr>
 })}</tbody></table>
 <p className="my-2 text-xs">Variação face ao modelo. A mantém os teus 15 e o chip. B gere a época desde a J1. C reinicia a partir do plantel permanente em cada jornada. As decisões de C não formam uma época contínua.</p>
 <p className="text-xs">Minutos arquivados em {n}/18 jornadas. Sem projeção anterior ao prazo, mantém-se a estimativa de base. Faltam conferências e onzes externos históricos. Elite sem amostras datadas. O combinado exclui essas fontes.</p>
 <details className="mt-2 text-xs"><summary>Onde se ganharam e perderam pontos</summary>
 {study.group.slice(1).map(rows=>rows.length===18&&<div key={rows[0].test} className="my-3"><strong>{names[rows[0].test-1]}</strong>
 {[0,1,2].map(j=>{
 const diff=rows.map((x,i)=>x.scores[j]-base[i].scores[j]);
 const gains=diff.filter(x=>x>0).length,loss=diff.filter(x=>x<0).length;
 return <p key={j} className="my-1">{"ABC"[j]} · {gains} vitórias · {loss} derrotas · sem a melhor jornada {delta(diff.reduce((n,x)=>n+x,0)-Math.max(...diff))} pts. {diff.map((x,i)=>x?"J"+(i+1)+" "+delta(x):"").filter(Boolean).join(" · ")}</p>
 })}</div>)}
 </details></>
}
export default async function Experiment26(){
 const [rules,ai]=await Promise.all([results(false).catch(()=>null),results(true).catch(()=>null)]);
 if(!rules?.group[0].length)return null;
 const ready=!!ai?.group.slice(1).some(x=>x.length===18);
 return <section className="space-y-2 border border-border rounded-xl p-4" id="laboratorio">
 <h2 className="font-bold text-lg">Contributo de cada módulo</h2>
 {ready&&ai?<><Table study={ai} ai/><details><summary>Controlo sem IA</summary><Table study={rules} ai={false}/></details></>:<Table study={rules} ai={false}/>}
 </section>
}
