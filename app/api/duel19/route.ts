import {checkConversation} from "@/lib/askCheck";
import {createHash} from "node:crypto";
import {duelPreflight,publishedDuel} from "@/lib/duelReplay";
import {signedWindow,scheduleDuel,errorText} from "@/lib/duelJob";
import {permits} from "@/lib/duelPermits";
import {getRedis} from "@/lib/kv";
export const dynamic="force-dynamic";
export const maxDuration=300;
const tag="fpl:duel:26:v1:";
function reply(v:unknown,code=200){return Response.json(v,{status:code,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});}
export async function GET(req:Request){
 const db=getRedis();
 if(!db||process.env.VERCEL_ENV!=="production")return reply({available:false},404);
 const url=new URL(req.url);
 const ticket=url.searchParams.get("grant");
 if(!ticket){
   const info=await db.get(tag+"progress"),active=!!await db.exists(tag+"job");
   if(url.searchParams.has("preflight"))return reply({info,active,...await duelPreflight()});
   if(url.searchParams.has("report"))try{
     const report=await publishedDuel();
     return reply(report??{complete:false,info,active});
   }catch(e){return reply({error:errorText(e)},500)}
   return reply({info,active,calls:await db.get(tag+"count"),chat:await db.get("fpl:ask:v1:check19:status")});
 }
 const digest=createHash("sha256").update(ticket).digest("hex");
 if(!signedWindow()||!permits.includes(digest)||!await db.set(tag+"used:"+digest,1,{ex:86400,nx:true}))return reply({available:false},403);
 if(url.searchParams.has("chat"))return reply(await checkConversation());
 return reply(await scheduleDuel());
}
