import type {ElementHistoryRow} from "./backtest";
export function evidence(rows:ElementHistoryRow[],position:number){
 const games=rows.filter(x=>Number(x.minutes)>0).slice(-6);
 const block=(a:typeof games)=>{
  const minutes=a.reduce((n,x)=>n+Number(x.minutes),0);
  const mean=(key:keyof ElementHistoryRow)=>a.every(x=>x[key]!=null&&x[key]!==""&&Number.isFinite(Number(x[key])))&&minutes>=135?
    Math.round(9000*a.reduce((n,x)=>n+Number(x[key]),0)/minutes)/100:null;
  return {minutes,xG:mean("expected_goals"),xA:mean("expected_assists"),goals:mean("goals_scored"),assists:mean("assists"),defensive:mean("defensive_contribution"),saves:mean("saves")};
 };
 const before=block(games.slice(0,-3)),last=block(games.slice(-3));
 const delta=(key:"xA"|"xG")=>last[key]!=null&&before[key]!=null?last[key]!-before[key]!:null;
 const g=delta("xG"),a=delta("xA");
 const trend=g===null||a===null?"Amostra insuficiente":position===1?"Guarda-redes":
  g>=.15&&g-a>=.1?"Mais ocasiões de finalização":a>=.12&&a-g>=.08?"Mais criação para colegas":
  g+a<=-.2?"Menor participação ofensiva":"Sem mudança ofensiva clara";
 return {last,before,trend,games:games.length};
}
