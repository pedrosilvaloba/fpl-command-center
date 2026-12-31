import {getRedis} from "./kv";
import {getBootstrap,getEntryPicks,getEntryHistory,getElementSummary,getFixtures,getEventLive} from "./fpl-client";
import {DEFAULT_TEAM_ID} from "./constants";
import type {ElementHistoryRow} from "./backtest";
import {gzipSync,gunzipSync} from "node:zlib";
export const prefix="replay26:18:";
export async function memo<T>(k:string,fn:()=>Promise<T>){
 const db=getRedis()!,key=prefix+k;
 const prev=await db.get<string>(key);
 if(prev)return JSON.parse(gunzipSync(Buffer.from(prev,"base64")).toString()) as T;
 const result=await fn();
 await db.set(key,gzipSync(JSON.stringify(result)).toString("base64"),{ex:604800});
 return result;
}
async function batch<T,U>(xs:T[],fn:(x:T)=>Promise<U>){
 const result:U[]=[];
 for(let n=0;n<xs.length;n+=6)result.push(...await Promise.all(xs.slice(n,n+6).map(fn)));
 return result;
}
export type H=ElementHistoryRow&{fixture:number;was_home:boolean;opponent_team:number};
export const rounds=Array.from({length:18},(_,i)=>i+1);
export async function source(){
 const team=Number(DEFAULT_TEAM_ID);
 const [b,f,h]=await Promise.all([memo("b",getBootstrap),memo("f",()=>getFixtures()),memo("h",()=>getEntryHistory(team))]);
 const weeks=await memo("weeks",()=>batch(rounds,async n=>{
  const [p,l]=await Promise.all([getEntryPicks(team,n),getEventLive(n)]);
  if(p.entry_history.event!==n||p.picks.length!==15||!l.elements.length)throw Error("J"+n);
  return {p,live:l.elements.map(x=>[x.id,x.stats.minutes,x.stats.total_points])};
 }));
 return {b,f,h,weeks};
}
export async function chunk(index:number){
 return memo("pool"+index,async()=>{
 const b=await memo("b",getBootstrap);
 return batch(b.elements.slice(index*60,index*60+60),async e=>{
 const cached=await getRedis()!.get<H[]>("backtest:hist:"+e.id+":17");
 const hist=cached?.some(r=>r.round===18)?cached:(await getElementSummary(e.id)).history as H[];
 return [e.id,hist.filter(r=>Number(r.round)<=18)] as [number,H[]];
 });
 });
}
