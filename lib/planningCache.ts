import {createHash} from "node:crypto";
import {serialize} from "node:v8";
import {planTransfers} from "./transferplan";

// Single entry, only for the owner's standard, fully priced squad. Never
// memoize a page, a session, a vote, news or the results of reading FPL.
// Serialize the entire solver input, including Maps, not just player ids.
export function reusablePlanner(solve:typeof planTransfers=planTransfers) {
  let last:{key:string; until:number; value:ReturnType<typeof planTransfers>}|undefined;
  return (deadline:number, ...args:Parameters<typeof planTransfers>)=>{
    const now=Date.now();
    if(!(now<deadline) || !args[1].available) return solve(...args);
    const key=createHash("sha256").update(serialize([deadline,...args])).digest("hex");
    if(last && last.key===key && now<last.until) return structuredClone(last.value);
    const value=solve(...args);
    // The calling page adjusts the Wildcard flags in place.
    if(value.available) last={key,until:Math.min(deadline,now+30000),value:structuredClone(value)};
    return value;
  };
}
export const standardPlan=reusablePlanner();
