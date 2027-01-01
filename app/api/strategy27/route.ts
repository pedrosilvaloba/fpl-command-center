import {after} from "next/server";
import {createHash,randomUUID} from "node:crypto";
import {duelPreflight,duelRound,duelResults,publishedDuel,tag,cap} from "@/lib/trial27";
import {getRedis} from "@/lib/kv";
import {unlockReview} from "@/lib/liveReview";
import {errorText} from "@/lib/duelJob";

export const maxDuration=300;
export const dynamic="force-dynamic";
export const runtime="nodejs";
const job=tag+"job",status=tag+"progress",scorecard=tag+"scorecard";
const readOnly="e1272dbf556d7c55b2d45e4f751e2b194993e9a477e9054e9227759ab941c76a";
const oneUse=new Set([
 "55ceced9d720462ff981b69ecbc88bc6b41564565e01853c3d77febcb3a2fe5e",
 "c54236bea32d6b9fa2183d843ff6fbbcb534d061ab2617e441b14ce7eca5cb3d",
 "6c9256ae47f4960e4f347cd993b71d4c1164826d12becf6afc4b5a3b7f272f71",
 "5f9e876d8185db54944480fc26c81b881d34475027464b0d60635bdb95398689",
 "5b917509c22f9a73dc4115a549eea151491ec7a4f310a66ebc086ccdd858b7e3",
 "24a776fcc6b27bca7ebc445554f730054768ed3f396494063cd59d0cfa8d2108",
 "63f26c3751f1d80fe371aced6c15c0d8dba90c6fc75629ef216f13acd7a6e1d7",
 "3e3ef160bf50c78e97fc4cd32dd8eaa909d40a5d5cb0ccd2d0ae49c327a31b9c",
 "68e9857b1dc19a7809484894488e17575929f9e2ebea295ad62c6cdf73fdd007",
 "c978e530deba9c9612b9823ea37e6c1a78742e120fc7a7eef4f82dbd1fe738bb",
 "30e6da44a481642c4e90a5578a2847d8857b53c9c35202daaabd68df0aed8c46",
 "bef5476f54848539d378e6f628b3b18369b1a9b61cee080a10c031206843d1aa",
 "30a17c64c1f44671d3c1c10f129d46cee71c040de5f1389472563b5c119675c5",
 "c53ae50fcd631ba61277afa3627c3500ce33d7ea051ec51e492b461eb2d7e5a0",
 "f807c4492cdfb3c6e468558c81342107b882015ed5d2cc4558f6c81813166751",
 "47364793f2b9a9b724cd46f0aa656fa3e19bcfcf097e68d460b987b1eae6f283",
 "4cbc3f93166cac2e199b8c3c7dc5189a9354dd1e03d07cbefea1c9853cd47917",
 "d3982ff8324fd6ec0d3d2e504f16e6240ef980e8b207b1b20ebb4eda20667564",
 "4f8038a6efac64db0c88b18ebf98c20e9053b28975c3dbe456b0cbb74f24366f",
 "86f9fdd441c18755d70342a88299e03c3346aa41f0f2be3c6f19f1ffad0c0334",
 "499ccf3ec3ede7e902a78ab2d17e3d087865a7977d4190feeddb9a827a3bae99",
 "712b99f2b9082b40aae4a97aaad61d9c96c7d858070a26edf8db7b0df728d136",
 "34dd9e1b2af053106674162d290ce99c3318ac6e1fefa9b60c572c44822575d4",
 "4cf9896568035346a5ef11da2632dd80c800ca1e09d20c6eaee95e8cdcba63d8",
 "7e6cbcfeff59e464ae5221ef4d32659a48f149a211239025c12744ec22a63c1a",
 "34aae4f64f765d9d63c20c2cab9fd5eee34b0651e6dfafb1388f9020b77e5e45"
]);
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
const response=(data:unknown,code=200)=>Response.json(data,{status:code,headers:{
 "Cache-Control":"private, no-store, max-age=0","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"}});
const denied=()=>response({error:"indisponível"},404);
const open=()=>Date.now()>=Date.parse("2027-01-01T09:30:00Z")&&Date.now()<Date.parse("2027-01-01T18:20:00Z");
type Report=NonNullable<Awaited<ReturnType<typeof publishedDuel>>>;
export function HEAD(){return new Response(null,{status:404})}
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production"||req.method!=="GET"||!open())return denied();
 const q=new URL(req.url).searchParams;
 const viewer=digest(q.get("report")??"")===readOnly;
 const token=digest(q.get("tick")??"");
 if(!viewer&&!oneUse.has(token))return denied();
 const db=getRedis();
 if(!db)return response({error:"arquivo indisponível"},503);
 if(viewer){
   try{
     if(q.has("preflight"))return response(await duelPreflight());
     const [active,progress,calls,complete]=await Promise.all([
       db.exists(job),db.get(status),db.get<number>(tag+"count"),db.exists(scorecard)]);
     if(q.has("result")&&(complete||!active)){
       const result=complete?await db.get<Report>(scorecard):await duelResults();
       if(!result)return response({error:"relatório em falta"});
       const {rounds,...totals}=result;
       const week=Number(q.get("week"));
       if(week>=1&&week<=18&&Number.isInteger(week))return response(rounds[week-1]);
       return response({...totals,rounds:rounds.map(r=>({
          g:r.g,real:r.real,ai:r.ai,previousAI:r.previousAI,model:r.model,paired:r.paired,raw:r.raw,
          chips:r.chips,modelChips:r.modelChips,hits:r.hits,moves:r.moves,captains:r.captains,
          minutes:r.minutes,estimated:r.estimated,press:r.press,elite:r.elite,signals:r.predictedXIs,
          adjustments:r.adjustments,custom:r.custom,invalid:r.invalidSwaps,ties:r.ties,status:r.status}))});
     }
     return response({active:!!active,progress,calls:Number(calls??0),cap,complete:!!complete});
   }catch(e){return response({error:errorText(e)})}
 }
 if(!process.env.OPENAI_API_KEY||req.headers.has("next-router-prefetch")||req.headers.has("purpose")||
    !await db.set(tag+"used:"+token,"1",{nx:true,ex:86400}))return denied();
 if(await db.exists(scorecard))return response({complete:true});
 const owner=randomUUID();
 if(!await db.set(job,owner,{nx:true,ex:310}))return response({active:true});
 after(async()=>{
   let next=0;
   try{
     const c=await duelPreflight();
     if(!c.ready||c.missingPress.length||c.missingCohort.length)throw Error("Faltam referências ou configuração");
     next=c.completed+1;
     if(next<=18&&open()){
       const cached=await db.exists(tag+next+":analyst",tag+next+":judge");
       if(c.calls+2-cached>cap)throw Error("limite para jornada completa");
       await db.set(status,{current:next,completed:next-1},{ex:86400});
       const row=await duelRound(next);
       await db.set(status,{completed:next,ai:row.ai,model:row.model},{ex:86400});
       next++;
     }
     if(next===19&&!await publishedDuel())throw Error("Verificação final pendente");
   }catch(e){await db.set(status,{failed:next,error:errorText(e)},{ex:86400})}
   finally{await db.eval(unlockReview,[job],[owner])}
 });
 return response({started:true});
}
