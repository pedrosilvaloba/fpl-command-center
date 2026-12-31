// Fixed 2026/27 study. Only render for the corresponding frozen decisions.
const controls=[[2,69,55,55,-5],[5,37,41,41,2],[6,53,57,57,4],[7,50,39,49,-1],[8,36,52,58,22],[9,46,48,48,1],[11,25,35,35,10],[12,47,48,48,1],[14,81,79,79,-2],[16,114,101,101,-13]];
const signed=(v:number)=>v>0?"+"+v:String(v);
export default function ReplayDiagnosis(){
 return <details className="space-y-3 rounded-lg border border-border p-3 text-xs">
 <summary className="cursor-pointer text-sm font-semibold">Diagnóstico · J1–17 fechadas</summary>
 <p>Em gestão livre, a IA ganhou-te 11 jornadas e perdeu 6. Ficou a 4 pontos de ti. Perdeu 32 nas primeiras sete e recuperou 28 nas dez seguintes.</p>
 <table className="w-full text-right tabular-nums"><thead><tr><th className="text-left">Origem</th><th>Tu</th><th>IA · teus 15</th><th>IA · livre</th></tr></thead>
 <tbody>{[["Onze após substituições",853,849,870],["Braçadeira normal",96,66,81],["Extra Triple Captain",5,2,6],["Banco no Bench Boost",19,13,12],["Penalizações",0,0,0],["Total",973,930,969]].map(([k,a,b,c])=><tr key={k}><td className="text-left">{k}</td><td>{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody></table>
 <p>Com os teus 15, a braçadeira explica 33 dos 43 pontos perdidos. Só na J2, Bruno Fernandes marcou 23 e Palmer 7. Na J6, João Pedro fez 12 e Bruno Fernandes 1.</p>
 <p>Na J12 o Bench Boost contou os 15 nos dois casos. A diferença entre banco e onze anulou-se. Foram os capitães que decidiram os 5 pontos de diferença.</p>
 <p className="font-semibold">Quanto valeram as trocas da IA nessa jornada?</p>
 <p>Recalculei o onze com o mesmo modelo antes e depois das trocas, sem duplicar o capitão na coluna Δ onze. Manter preserva o plantel da semana anterior. A coluna IA inclui a decisão final de capitania e o chip.</p>
 <table className="w-full text-right tabular-nums"><thead><tr><th>J</th><th>Manter</th><th>Trocar</th><th>IA</th><th>Δ onze</th></tr></thead>
 <tbody>{controls.map(([g,h,t,a,d])=><tr key={g}><td>{g}{g===2?" WC":g===8?" FH":""}</td><td>{h}</td><td>{t}</td><td>{a}</td><td>{signed(d)}</td></tr>)}</tbody></table>
 <p>As oito jornadas com trocas normais somaram +2 pontos no onze. A Wildcard deu −5 e o Free Hit +22. Esta medição cobre só a própria jornada. Não estima o valor das compras nas jornadas seguintes.</p>
 <p>Na J16, a IA fez 101 pontos mas manter dava 114 com o mesmo capitão. Barnes ficou no banco com 18 pontos. Na J14 a IA fez 79 contra 81 se mantivesse, apesar de te ganhar por 34.</p>
 <p className="font-semibold">O que rever primeiro</p>
 <ol className="list-decimal space-y-1 pl-4"><li>Testar capitães fora dos três primeiros em projeção e exigir evidência de minutos para o vice.</li><li>Comparar a Wildcard com manter por várias jornadas. Na J2 saíram 14 jogadores e ficaram £15,2 M por gastar.</li><li>Comparar o onze completo após cada compra e registar o ganho após uma, três e cinco jornadas.</li><li>Reservar cenários de chips para jornadas futuras e mostrar o custo de antecipar o Free Hit.</li></ol>
 <p className="text-text-muted">Estudo fixo de 2026/27. A IA escolheu entre planos gerados pelo modelo. Com os teus 15 repetiu o onze e o banco do modelo nas 17 jornadas. Na J1 estimámos a projeção pelo preço e pelos minutos de épocas anteriores. Não havia histórico completo de notícias e rivais. Os dados não demonstram vantagem futura.</p>
 </details>
}
