import {after} from "next/server";
import {createHash,randomUUID} from "node:crypto";
import {comparePreflight,compareRound,compareResults} from "@/lib/compare19";
import {getRedis} from "@/lib/kv";
import {unlockReview} from "@/lib/liveReview";
export const dynamic="force-dynamic";
export const maxDuration=300;
const grants=new Set(["972c5dcd51b983cae00bcd0538c1df5047fbb801574d5b52fb8c48279a4a37bf","9bff951310faf6fd97c3ff8c55f8933a3062768b6ff6d2772d958314887f4028","7f40e4dca88c0fe42b06662f5cdbe85248dfec0bf61575e44a1b9cd962962ef6","bb253a2627433337e19331f7389cdd7cc340b2999fa94d6511444727b5445aae","5cdf296ce06e5965263c3bf15b4e73a2b653080efad9f1ad36c9c062b3381842","973e042f2ac8aa052a95add68032d5565c5ca8c8000348f41005f1d0c9b68971","c42984763f66abfc98f8adfebf2e8cbe25b57cfe2ef0aede0cab2170051833c4","a616973f2f2b5c3616488aaffd0a65f9a3d68ad4f6f3b1336f6acbe555936a93","b8b17d78236ab28717e949456ac2458188b7fa90b61c93f4d3f652d348bfc042","8b389f63ae69c499bb3e9c05a93b887bc2136c49fc3f78bbb1a16f814b8f97b1","696cd072784090698f08aa5b55081991791547115f746bd882661a72aa2aeefa","7ef41a5dc7308e761723bd52dff2b9d53f55ede1eab47490b75490e0d59761e1","6da6e5885d32414dc6990ba8fcf3789de34830105d2be8e986618216d4510a5c","1ce1e66979f9443fb1fd24466f9b06232cc891c2a5780cb7854c06bb6e9e6b81","a3c3ac8173d0ae67f7f759a7b1a0e172920a8784f6cb17674b148998f8b5c9ce","1570ea16c23b9a03c8fb775b88e8db400e0e0c381f261f3acdc9f5c0df2c69e0","f6edf5af6fd6f8e329f1293fe5b2702fa4696f9ec357ec8ab0074c48f3324ae3","382324e277e7cd10b655c4a5f5414462356f4ca38beadab8046e04e21f3eba8f","8062c056bf67550cd5d64749166b209f73aa25b16720816042e565385191af7d"]);
const tag="fpl:comparison19:v1:",run=tag+"job",status=tag+"progress";
function reply(v:unknown,code=200){return Response.json(v,{status:code,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});}
const errorText=(e:unknown)=>e instanceof Error?e.message.slice(0,125).replace(/(https?:|sk-).*/,""): "erro";
export async function GET(req:Request){
 const db=getRedis();
 if(!db||process.env.VERCEL_ENV!=="production")return reply({available:false},404);
 const url=new URL(req.url);
 const ticket=url.searchParams.get("grant");
 if(!ticket){
   const info=await db.get(status),active=!!await db.exists(run);
   if(url.searchParams.has("preflight"))return reply({info,active,...await comparePreflight()});
   if(url.searchParams.has("report"))try{return reply(await compareResults())}
     catch(e){return reply({error:errorText(e)},500)}
   return reply({info,active,calls:await db.get(tag+"count")});
 }
 const digest=createHash("sha256").update(ticket).digest("hex");
 if(!grants.has(digest)||Date.now()>=Date.parse("2026-12-31T19:00:00Z")||
   !await db.set(tag+"used:"+digest,1,{ex:86400,nx:true}))return reply({available:false},403);
 const owner=randomUUID();
 if(!await db.set(run,owner,{nx:true,ex:310}))return reply({active:true});
 after(async()=>{
  let next=0;
  try{
    const stop=Date.now()+201000;
    const c=await comparePreflight();
    if(!c.ready)throw Error("Faltam referências ou configuração");
    for(next=c.completed+1;next<=18&&Date.now()<stop;next++){
      await db.set(status,{current:next,completed:next-1},{ex:86400});
      const row=await compareRound(next);
      await db.set(status,{completed:next,ai:row.ai,model:row.model},{ex:86400});
    }
  }catch(e){await db.set(status,{failed:next,error:errorText(e)},{ex:86400});}
  finally{await db.eval(unlockReview,[run],[owner]);}
 });
 return reply({started:true});
}
