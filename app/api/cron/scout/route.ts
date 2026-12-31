import {checkCronAuth} from "@/lib/apitoken";
import {getBootstrap} from "@/lib/fpl-client";
import {getRedis} from "@/lib/kv";
import {scheduleDuel,scheduled} from "@/lib/duelJob";
export const maxDuration=300;
export async function GET(req:Request){
 if(checkCronAuth(req.headers.get("authorization"),null).via!=="cron"||!process.env.CRON_SECRET)return new Response(null,{status:401});
 // One-off recovery if the authorised deployment task was interrupted.
 // Only after cron authentication, without delaying the live forecast.
 const now=Date.now(),db=getRedis();
 const event=(await getBootstrap()).events.find(e=>Date.parse(e.deadline_time)>now);
 if(!event||!db)return Response.json({active:false});
 const hours=(Date.parse(event.deadline_time)-now)/3600000;
 const stage=[2,4,12,24,48].find(n=>hours<=n)??0;
 const key="weekly:stage:"+event.deadline_time+":"+stage;
 if(!await db.set(key,1,{nx:true,ex:240})){
   if(scheduled())await scheduleDuel().catch(()=>null);
   return Response.json({cached:true});
 }
 const r=await fetch("https://fpl-command-center-od2z.vercel.app/?view=hoje",{cache:"no-store",signal:AbortSignal.timeout(99000)});
 const page=await r.text();
 const ok=r.ok&&page.includes('data-weekly-reviewed="yes"')&&page.includes("GPT-6 Luna ·");
 if(ok)await db.expire(key,604800);
 if(scheduled())await scheduleDuel().catch(()=>null);
 return Response.json({stage,ok});
}
