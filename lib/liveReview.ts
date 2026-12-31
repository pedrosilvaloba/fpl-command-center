import {createHash} from "node:crypto";
import type {Choice} from "./agentChoice";
import type {EditorialFinding} from "./externalresearch";

const hour=3600000;
const day=24*hour;

/** Leave six requests for the last twelve hours and three for the last two. */
export function liveBudget(now:number,end:number){
  if(!Number.isFinite(now)||!Number.isFinite(end)||now>=end)return null;
  const date=new Date(now).toISOString().slice(0,10);
  const cap=end-now<=2*hour?20:end-now<=12*hour?17:14;
  const nextDay=(Math.floor(now/day)+1)*day;
  const nextStage=cap===14?end-12*hour:cap===17?end-2*hour:end;
  return {cap,live:"weekly:live:quota:"+date,legacy:"weekly:quota:"+date,
    nextDay,nextStage,expires:Math.ceil((nextStage-now)/1000)+60};
}

// Keep the old mixed ledger intact. On migration only, if it was already full,
// allow a live review and at most one retry/change, never a fresh daily budget.
// The return value on denial indicates whether the whole day is exhausted.
export const reserveLive=`
local used=tonumber(redis.call('GET',KEYS[1]) or 0)
local old=tonumber(redis.call('GET',KEYS[2]) or 0)
local cap=tonumber(ARGV[1])
if used+old>=cap and not (old>=cap and used<2) then
  if used+old>=20 then return -1 end
  return 0
end
redis.call('INCR',KEYS[1])
redis.call('EXPIRE',KEYS[1],172800)
return 1`;

export const unlockReview=`
if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end
return 0`;

export function quotaNotice(b:NonNullable<ReturnType<typeof liveBudget>>,daily:boolean,end:number){
  const reset=daily?b.nextDay:Math.min(b.nextDay,b.nextStage);
  if(reset>=end)return "Limite diário da app atingido · modelo ativo até ao fecho";
  const at=new Date(reset).toLocaleString("pt-PT",{timeZone:"Europe/Lisbon",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  return "Limite da app · nova análise possível a partir de "+at+" · modelo ativo";
}

export const fingerprint=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
export function choiceKey(c:Choice){
  const p=c.plan;
  return fingerprint([p.key,p.moves.map(m=>[m.out.element.id,m.in.element.id]).sort(),
    p.xi.map(x=>x.element.id).sort((a,b)=>a-b),p.bench.map(x=>x.element.id),
    c.captain.element.id,c.vice.element.id,p.hitCost,p.bankAfterM]);
}
export const articleKey=(a:EditorialFinding)=>fingerprint([a.source,a.url,a.publishedAt,a.title]);

// Choice labels and citations are positional. Never attach a cached answer to
// a different XI, captain, transfer or article after the lists are reordered.
export function rebind(saved:{option:string;citations:string[]},options:{key:string;id:string}[],articles:string[]){
  const choice=options.find(o=>o.key===saved.option)?.id;
  const refs=saved.citations.map(k=>articles.indexOf(k)+1);
  return choice&&!refs.includes(0)?{choice,refs}:null;
}
