import {review} from "@/lib/longReview";
import type {FplEvent} from "@/lib/types";
export default async function LongReview({events,positions}:{events:FplEvent[];positions:Map<number,number>}){
 const rows=await review(events,positions).catch(()=>null);
 return <details className="rounded-xl border border-border p-3 text-xs"><summary className="cursor-pointer">Impacto observado · 1, 3 e 5 jornadas</summary>
 <p className="my-2">Último plano guardado antes do prazo. A cada semana voltamos a escolher onze, banco e capitão com a previsão arquivada. Só o primeiro chip conta. O Free Hit reverte. As janelas sobrepõem-se e não se somam. O custo das trocas só entra uma vez. A coluna trocas mede compras menos vendas, mesmo no banco.</p>
 {rows?.length?<table className="w-full text-right"><thead><tr><th>J</th><th>Janela</th><th>Trocas</th><th>Plano vs. manter</th><th>Erro min J1</th></tr></thead><tbody>
 {rows.map(x=><tr key={x.event+"-"+x.weeks}><td>{x.event}</td><td>{x.weeks} J</td><td>{x.trade}</td><td>{x.gain}</td><td>{Math.round(x.minutesError/Math.max(1,x.count))}</td></tr>)}</tbody></table>:rows?"A aguardar jornadas fechadas com decisões da nova versão.":"Avaliação indisponível."}
 </details>
}
