import {collectPast,coverage} from "@/lib/pressArchive26";
import {buildCohort} from "@/lib/cohort26";
import {after} from "next/server";
import {frame,run,results} from "@/lib/experiment26";
import {collect} from "@/lib/scout26";
import {getFixtures,getBootstrap} from "@/lib/fpl-client";
import {createHash} from "node:crypto";
import {getRedis} from "@/lib/kv";

export const dynamic="force-dynamic";
export const maxDuration=300;
export async function GET(req:Request){
 const q=new URL(req.url).searchParams;
 if(createHash("sha256").update(q.get("k")??"").digest("hex")!=="4a5bea1cb8e0d11be98dcbec9525f8e8816c6b9b8d4f5afbe4e79accfb5d28b5")return new Response(null,{status:404});
 if(q.has("results"))return Response.json(await results(q.has("ai")));
 if(q.has("press")){
 const db=getRedis()!;
 if(q.has("build")&&await db.set("press26:busy",1,{ex:300,nx:true}))after(async()=>{try{await collectPast()}finally{await db.del("press26:busy")}});
 return Response.json({busy:await db.exists("press26:busy"),progress:await db.get("press:history:progress"),rows:await coverage()});
 }
 if(q.has("cohort")){
 const db=getRedis()!,key="cohort:26:v1:";
 if(q.has("build")&&await db.set(key+"busy",1,{ex:310,nx:true}))after(async()=>{
 try{await buildCohort()}catch(e){await db.set(key+"err",String(e).slice(0,80))}finally{await db.del(key+"busy")}
 });
 const b=await getBootstrap();
 return Response.json({status:await db.get(key+"progress"),error:await db.get(key+"err"),busy:await db.exists(key+"busy"),sample:(await db.mget<({managers:number}|null)[]>(...Array.from({length:17},(_,j)=>key+(j+1)))).map(x=>x?.managers??0),deadlines:b.events.slice(0,18).map(x=>x.deadline_time)});
 }
 if(q.has("start")){
 const tests=(q.get("start")??"").split(",").map(Number);
 if(tests.some(n=>![2,3,4,5,6,7].includes(n)))return new Response(null,{status:400});
 const db=getRedis()!;
 await db.set("isolated26:1:authorised",108,{ex:7200,nx:true});
 const begin=Date.now();
 const launched=[];
 for(const test of new Set(tests)){
 const worker="isolated26:1:worker:"+test;
 if(!await db.set(worker,1,{nx:true,ex:310}))continue;
 launched.push(test);
 after(async()=>{
 try{
 for(let g=1;g<=18;g++){
 if(await db.exists("isolated26:1:1:"+test+":"+g))continue;
 if(Date.now()-begin>185000)break;
 await db.set(worker+":log",{g,stage:"frame"},{ex:86400});
 const f=await frame(g);
 await db.set(worker+":log",{g,stage:"solve"},{ex:86400});
 const r=await run(g,test,true,f);
 await db.set(worker+":log",{g,stage:"done",tokens:r.tokens},{ex:86400});
 }
 }catch(e){await db.set(worker+":log",{error:String(e).slice(0,120)},{ex:86400})}
 finally{await db.del(worker)}
 });
 }
 return Response.json({launched});
 }
 if(q.has("progress")){
 const db=getRedis()!;
 const group=await Promise.all([2,3,4,5,6,7].map(async test=>{
 const worker="isolated26:1:worker:"+test;
 return [test,await db.exists(worker),await db.get(worker+":log")];
 }));
 return Response.json({group,calls:await db.get("isolated26:1:count")});
 }
 if(q.has("g")){
 const g=Number(q.get("g"));
 if(!Number.isInteger(g)||g<1||g>18)return new Response(null,{status:400});
 try{
 const f=await frame(g);
 const out=[];
 for(const test of (q.has("test")?[Number(q.get("test"))]:[1,2,3,4,5,6,7])){
 const r=await run(g,test,q.has("ai"),f);
 out.push([test,...r.points.map(x=>x.pts)]);
 }
 return Response.json({g,out});
 }catch(e){return Response.json({error:String(e).slice(0,120)})}
 }
 const bb=await getBootstrap(),fx=(await getFixtures()).filter(x=>x.event===19);
 const pool=bb.elements.map(element=>({element,team:bb.teams.find(t=>t.id===element.team)!}));
 const votes=await collect(pool,fx,bb.events[18].deadline_time,Date.now());
 const db=getRedis()!;
 return Response.json({votes:votes.map(x=>[x.source,x.team,x.ids.length]),cron:!!process.env.CRON_SECRET,calls:await db.get("isolated26:1:count"),quota:await db.get("weekly:quota:"+new Date().toISOString().slice(0,10))});
}
