import {getRedis} from "./kv";
import {getEntryHistory,getEntryPicks} from "./fpl-client";
import {proven} from "./recovery";
import {summariseElite,type ElitePick} from "./elite";

const key="cohort:26:v1:";
export async function buildCohort(){
 const db=getRedis()!;
 let ids=await db.get<number[]>(key+"ids");
 if(!ids){
 const eligible:number[]=[];
 // Fixed entry order, no ranking or performance filters in the study season.
 for(let start=1;start<=240&&eligible.length<12;start+=5){
 const group=Array.from({length:5},(_,i)=>start+i);
 const ok=await Promise.all(group.map(async n=>{
 const h=await getEntryHistory(n).catch(()=>null);
 if(!h)return false;
 const previous=h.past.filter(x=>["2023/24","2024/25","2025/26"].includes(String((x as {season_name?:string}).season_name)));
 return proven(previous);
 }));
 eligible.push(...group.filter((_,i)=>ok[i]));
 await db.set(key+"progress",{checked:start+4,eligible:eligible.length});
 }
 ids=eligible.slice(0,12);
 if(ids.length<3)throw Error("amostra insuficiente");
 await db.set(key+"ids",ids,{ex:31536000});
 }
 for(let g=1;g<=17;g++){
 if(await db.exists(key+g))continue;
 const picks:ElitePick[]=[];
 for(let i=0;i<ids.length;i+=4){
 const a=await Promise.all(ids.slice(i,i+4).map(n=>getEntryPicks(n,g).catch(()=>null)));
 for(const w of a){
 if(!w||w.entry_history.event!==g||w.active_chip==="freehit"||w.picks.length!==15)continue;
 picks.push({picks:w.picks.map(x=>x.element),captain:w.picks.find(x=>x.is_captain)?.element??null});
 }
 }
 if(picks.length>=3)await db.set(key+g,summariseElite(g,picks),{ex:31536000});
 }
}
export async function previousElite(g:number){
 if(g===1)return null;
 const x=await getRedis()!.get<ReturnType<typeof summariseElite>>(key+(g-1));
 if(x?.event!==g-1)throw Error("falta amostra anterior J"+g);
 return x;
}
