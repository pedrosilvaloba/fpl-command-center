import {after} from "next/server";
import {randomUUID} from "node:crypto";
import {duelPreflight,duelRound,publishedDuel} from "./duelReplay";
import {getRedis} from "./kv";
import {unlockReview} from "./liveReview";

const tag="fpl:duel:26:v1:",run=tag+"job",status=tag+"progress";
export const errorText=(e:unknown)=>e instanceof Error?e.message.slice(0,125).replace(/(https?:|sk-).*/,""): "erro";
export function scheduled(now=Date.now()){
 return now>=Date.parse("2027-01-01T09:30:00Z")&&now<Date.parse("2027-01-01T18:20:00Z");
}

// The signed release may start earlier than the scheduled fallback.
// The regular cron still has its original window, and both share the same lock.
export function signedWindow(now=Date.now()){
 return now>=Date.parse("2026-12-31T14:30:00Z")&&now<Date.parse("2027-01-01T18:20:00Z");
}

export async function scheduleDuel(){
 const db=getRedis();
 if(!db||process.env.VERCEL_ENV!=="production"||!signedWindow()||!process.env.OPENAI_API_KEY)return {scheduled:false};
 if(await db.exists(tag+"18"))return {complete:true};
 const owner=randomUUID();
 if(!await db.set(run,owner,{nx:true,ex:310}))return {active:true};
 after(async()=>{
  let next=0;
  try{
    const stop=Date.now()+112000;
    const c=await duelPreflight();
    if(!c.ready||c.missingPress.length||c.missingCohort.length)throw Error("Faltam referências ou configuração");
    for(next=c.completed+1;next<=18&&Date.now()<stop&&signedWindow();next++){
      await db.set(status,{current:next,completed:next-1},{ex:86400});
      const row=await duelRound(next);
      await db.set(status,{completed:next,ai:row.ai,model:row.model},{ex:86400});
    }
    if(next===19)await publishedDuel();
  }catch(e){await db.set(status,{failed:next,error:errorText(e)},{ex:86400});}
  finally{await db.eval(unlockReview,[run],[owner]);}
 });
 return {started:true};
}
