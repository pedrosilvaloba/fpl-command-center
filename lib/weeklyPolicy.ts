import type {ChipAdvice} from "./chipplan";

export function oneChip(options: ChipAdvice[], event:number, wildcard:boolean) {
  const expiry = event===19 || event===38;
  const priority = (c:ChipAdvice)=>c.valueNow-(expiry?0:c.bestLaterValue);
  const winner = wildcard ? undefined : options.filter(c=>c.verdict==="jogar" ||
    (expiry && c.verdict==="esperar" && c.valueNow>0))
    .sort((a,b)=>priority(b)-priority(a))[0];
  return options.map((c):ChipAdvice=>{
    if(c.verdict==="indisponível") return c;
    const base=expiry?{...c,bestLaterValue:0,bestLaterEvent:null}:c;
    if(c===winner) return expiry ? {...base,verdict:"jogar",reason:"Última oportunidade. É o maior ganho estimado entre os chips avaliados para este onze."}:base;
    if(expiry || c.verdict==="jogar") return {...base,verdict:"esperar",
      reason:(expiry?"Expira nesta jornada. ":"")+(wildcard||winner?
        "Só podes usar um chip. A prioridade é "+(wildcard?"Wildcard":winner?.label)+".":"Sem ganho estimado para este onze.")};
    return base;
  });
}
export function timeSlot(now:number, deadline:number){
  const hours=(deadline-now)/3600000;
  if(!Number.isFinite(hours)||hours<=0) return null;
  const minutes=hours<=2?20:hours<=12?60:360;
  return minutes+"-"+Math.floor(now/(minutes*60000));
}
export function validBrief(value:unknown, sources:number, allowed:string[]){
  if(!value||typeof value!=="object")return null;
  const b=value as Record<string,unknown>;
  if(typeof b.choice!=="string"||!allowed.includes(b.choice))return null;
  for(const key of ["reason","armband","risk","check"]){
    const t=b[key];
    if(typeof t!=="string"||!t.trim()||t.length>520||/https?:|www\./i.test(t))return null;
  }
  if(!Array.isArray(b.refs)||b.refs.some(i=>!Number.isInteger(i)||i<1||i>sources))return null;
  return {choice:b.choice,reason:String(b.reason),armband:String(b.armband),risk:String(b.risk),check:String(b.check),refs:[...new Set<number>(b.refs)]};
}
