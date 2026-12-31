import {after} from "next/server";
import {createHash,randomUUID} from "node:crypto";
import {duelPreflight,duelRound,duelResults} from "@/lib/duelReplay";
import {getRedis} from "@/lib/kv";
import {unlockReview} from "@/lib/liveReview";
export const dynamic="force-dynamic";
export const maxDuration=300;
const grants=new Set(["09d869f93be8692d21831096e8c5262dafe1f8598ca85a9cd5d85424c09454c1","2b27714c22d12796e4866db2fe4a36744f93cf31814158fac42b62bf0a6eb198","1cb7358f12d064c99d9506343a795745414b6277d4a8f7cab05d28abc0b14e03","a35962ebb526c2c65302d02a49101508c565ea79ab6ec2b215a71f4315f14e8f","234dc9de11a88369f00cc14537c5eca2d10bc17432d482186ebfff770198fb3f","10d0dd955e11140eefa137d0a1f2530be91b7f4d40b5ce6f31075d221c83f193","558c29c07218bb2e11eb3f3244c54d7376d694d22b145f13c4e5a40d32dffbcb","bf8a8e485db3403f99903837a5eb357045b090eb47e49bbc0539eb4469f261ae","d9462d84eb8b367f65586264129067a47923d0dfce286b4573ffa036cb8c44c1","405b1b1bc13d3c127c3a8cdeabe5ad95b894c1703f97607f9db023d02df12244","4f8ec8371f2683306cfaf573e684ff68a9559c49ef2bd15e1ffcd19104430330","4c3deb85082ab25f6f703925c4dbb121bfc1a1fbbeba0144d1b985398d9eec06","68a403b7fd6717ee87c3a81080d4736606dd52423c7e529b6e246c9e14bedbf5","5a2b6e562d60a87f6263a5214220cff7565c8bcced69a4f504d6ce77fcdfcc36","fea76d748d5ce7ad0653dfcff4cb0704b3ab707236362765dc03b57def47db87","85fef915525de1da9bbb251f6739ecf399066964a6ee3fd84881e7dd6a548f1e","a1751a1ca98d370eee3e2c7b13720b3aa1bac431a2bf0a7eb098ecfe57c9a834","7c9b8a2caa9d12a6eaa170b7bad877b55225a3c9c4a667e7e2559f556bcb5a57","7375ac46652eed59080d11ae6b710303741aabb432c461d8accc0014912e3b35"]);
const tag="fpl:duel:26:v1:",run=tag+"job",status=tag+"progress";
function reply(v:unknown,code=200){return Response.json(v,{status:code,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});}
const errorText=(e:unknown)=>e instanceof Error?e.message.slice(0,125).replace(/(https?:|sk-).*/,""): "erro";
export async function GET(req:Request){
 const db=getRedis();
 if(!db||process.env.VERCEL_ENV!=="production")return reply({available:false},404);
 const url=new URL(req.url);
 const ticket=url.searchParams.get("grant");
 if(!ticket){
   const info=await db.get(status),active=!!await db.exists(run);
   if(url.searchParams.has("preflight"))return reply({info,active,...await duelPreflight()});
   if(url.searchParams.has("report"))try{return reply(await duelResults())}
     catch(e){return reply({error:errorText(e)},500)}
   return reply({info,active,calls:await db.get(tag+"count")});
 }
 const digest=createHash("sha256").update(ticket).digest("hex");
 if(!grants.has(digest)||Date.now()>=Date.parse("2026-12-31T19:00:00Z")||!await db.set(tag+"used:"+digest,1,{ex:86400,nx:true}))return reply({available:false},403);
 const owner=randomUUID();if(!await db.set(run,owner,{nx:true,ex:310}))return reply({active:true});
 after(async()=>{
  let next=0;
  try{
    const stop=Date.now()+112000;
    const c=await duelPreflight();
    if(!c.ready||c.missingPress.length||c.missingCohort.length)throw Error("Faltam referências ou configuração");
    for(next=c.completed+1;next<=18&&Date.now()<stop;next++){
      await db.set(status,{current:next,completed:next-1},{ex:86400});
      const row=await duelRound(next);
      await db.set(status,{completed:next,ai:row.ai,model:row.model},{ex:86400});
    }
  }catch(e){await db.set(status,{failed:next,error:errorText(e)},{ex:86400});}
  finally{await db.eval(unlockReview,[run],[owner]);}
 });
 return reply({started:true});
}
