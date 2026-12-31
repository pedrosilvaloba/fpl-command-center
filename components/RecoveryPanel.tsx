import type {ScoredPlayer} from "@/lib/recommend";
import type {RivalSquad} from "@/lib/rivals";
import {veteranReport} from "@/lib/veterans";
import {recovery} from "@/lib/recovery";
import {press} from "@/lib/press";
import {readExternalResearch} from "@/lib/externalresearch";
import {Suspense} from "react";

type Props={squads:RivalSquad[];xi:ScoredPlayer[];pool:ScoredPlayer[]; watched:ScoredPlayer[];event:number;now:number};

async function Veterans({event,pool}:Props){
 const report=await veteranReport(event-1).catch(()=>null);
 if(!report)return <p>Amostra histórica em recolha ou indisponível.</p>;
 const {summary,buys,sales}=report;
 function list(map:Record<string,number>,percent=false){
   return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,3)
     .map(([id,n])=>(pool.find(p=>p.element.id===Number(id))?.element.web_name??"—")+" ("+n+(percent?"%":"")+")").join(", ")||"sem registos";
 }
 return <div className="space-y-1">
   <b>Gestores com histórico · J{event-1}</b>
   <p>{report.qualified} de {report.checked} com pelo menos duas classificações no top 100 mil nas últimas três épocas registadas. A amostra parte dos 50 primeiros da geral e mantém até 30 gestores já identificados.</p>
   <p>{summary.managers} plantéis válidos · {report.exclusions} Free Hits excluídos</p>
   {summary.managers>0&&<><p>Mais escolhidos · {list(summary.own,true)}</p><p>Capitães · {list(summary.cap,true)}</p>
     <p>Compras · {list(buys)} · Vendas · {list(sales)}</p>
     <p>Movimentos de {report.histories} gestores sem Wildcard nem Free Hit. Amostra exploratória.</p></>}
 </div>;
}
async function Press({watched,pool,now}:Props){
 const news=await readExternalResearch();
 const names=new Set(watched.map(p=>p.element.web_name));
 const ids=new Set(watched.map(p=>p.element.id));
 const alerts=(await press(news?.findings??[],pool,now).catch(()=>[])).filter(a=>("id" in a&&a.id?ids.has(a.id):names.has(a.name))&&!a.status.startsWith("Referência no título")).slice(0,5);
 return <div><b>Conferências e notícias · últimas 72 h</b>
 {alerts.length?alerts.map(a=><a key={a.name+a.url} className="block py-1 text-accent underline" href={a.url} target="_blank" rel="noopener noreferrer">{a.name} · {a.status} · {a.source} · {a.at.slice(8,10)}/{a.at.slice(5,7)}</a>):<p>Sem referências identificadas para o plantel nas fontes disponíveis. A ausência de notícias não confirma a titularidade.</p>}
 {alerts.length>0&&<p>Sinais por nome e contexto. Confirma a identidade e a declaração na fonte antes de decidir.</p>}</div>;
}
export default function RecoveryPanel(props:Props){
 const s=recovery(props.squads,props.xi,props.event);
 return <section className="my-4 space-y-3 rounded-xl border border-border p-4 text-sm">
  {s&&<div><b>Liga · {s.rank}.º lugar</b>
   <p>{s.protect?"Vantagem sobre o perseguidor mais próximo de "+Math.abs(s.gap)+" pts. Evita penalizações sem ganho claro.":"Para passar o "+s.target+".º em "+s.window+" jornadas, precisas de recuperar "+(s.gap+1)+" pontos, ou "+s.pace.toFixed(1)+" por jornada."}</p>
   {s.player&&!s.protect&&<p>{s.player} já diferencia o teu onze proposto. Estava em {s.common} dos {s.n} onzes de referência imediatamente acima. Evita gastar uma transferência só para ser diferente.</p>}</div>}
  <Suspense fallback={<p>A verificar notícias…</p>}><Press {...props}/></Suspense>
  <Suspense fallback={<p>A verificar históricos…</p>}><Veterans {...props}/></Suspense>
 </section>;
}
