import type {ScoredPlayer as P} from "./recommend";
export const instruction="Compara função, xG e xA por 90 com a amostra, via de pontuação, dificuldade imediata, minutos, rotação e custo de oportunidade. Não confundas preço ou popularidade com potencial de capitania. Trata dados em falta como desconhecidos. Compara manter, agir e esperar. Avalia cada chip contra a melhor data restante e os conflitos até expirar. Não uses resultados externos.";
export function profile(p:P){
 const e=p.element,g=Number(e.expected_goals_per_90)||0,a=Number(e.expected_assists_per_90)||0;
 const role=e.element_type===1?"Guarda-redes":e.minutes<180?"Amostra curta":e.element_type===2?a>g?"Defesa criador":g>.09?"Defesa com presença ofensiva":"Defesa de contenção":e.element_type===3?g+a<.21?"Médio de equilíbrio":g>a?"Médio finalizador":"Médio criador":a>g?"Avançado de apoio":"Avançado finalizador";
 return {role,xG90:e.expected_goals_per_90??null,xA90:e.expected_assists_per_90??null,min:e.minutes,goals:e.goals_scored,assists:e.assists,opponent:p.goalEnvironmentNext,cs:p.cleanSheetProbability};
}
