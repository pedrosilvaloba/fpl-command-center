import {getRedis} from "./kv";
import {limit} from "./askSession";
import {readySource,type AskSnapshot} from "./askSnapshot";
import type {Provider} from "./askCoach";

export class Busy extends Error{}
export class Temporary extends Error{}
export function askProvider(source:AskSnapshot):Provider {
   const db=getRedis();
   if(!db||process.env.VERCEL_ENV!=="production"||!process.env.OPENAI_API_KEY)throw Error("serviço");
   const stop=Date.now()+103000;
   return async(phase,system,context,schema)=>{
    const remaining=Math.min(stop,Date.parse(source.deadline))-Date.now();
    if(remaining<=1500||!readySource(source,Date.now()))throw Error("prazo");
    // Authenticated conversations have an independent burst limit. No interaction
    // with the daily weekly review ledger or with retrospective simulations.
    if(!await limit("provider",48,60))throw new Busy();
    const response=await fetch("https://api.openai.com/v1/chat/completions",{
     method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(Math.floor(Math.min(remaining,phase==="intent"?20000:39500))),
     headers:{Authorization:"Bearer "+process.env.OPENAI_API_KEY,"Content-Type":"application/json"},
     body:JSON.stringify({model:"gpt-6-luna",store:false,reasoning_effort:"low",max_completion_tokens:phase==="intent"?1600:3200,
       messages:[{role:"system",content:system},{role:"user",content:JSON.stringify(context)}],
       response_format:{type:"json_schema",json_schema:{name:"fpl_question_"+phase,strict:true,schema}}})
    }).catch(()=>{throw new Temporary("rede");});
    if(!response.ok){
      if(response.status===429)throw new Busy();
      if(response.status>=500||response.status===408)throw new Temporary("indisponível");
      throw Error("serviço");
    }
    const result=await response.json().catch(()=>{throw new Temporary("formato");});
    const ledger="fpl:ask:v1:usage:"+new Date().toISOString().slice(0,10);
    await db.eval("redis.call('HINCRBY',KEYS[1],ARGV[1],1); redis.call('HINCRBY',KEYS[1],'tokens',ARGV[2]); return redis.call('EXPIRE',KEYS[1],7776000)",
      [ledger],[phase,Number(result.usage?.total_tokens??0)]).catch(()=>null);
    if(result.choices?.[0]?.finish_reason==="length")throw new Temporary("incompleta");
    if(result.choices?.[0]?.finish_reason!=="stop"||result.choices[0].message?.refusal)throw Error("sem parecer");
    try{return JSON.parse(result.choices[0].message.content);}
    catch{throw new Temporary("formato");}
   };
}
