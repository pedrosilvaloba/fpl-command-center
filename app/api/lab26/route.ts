import {frame,run,results} from "@/lib/experiment26";
import {collect} from "@/lib/scout26";
import {getFixtures,getBootstrap} from "@/lib/fpl-client";
import {createHash} from "node:crypto";
import {getRedis} from "@/lib/kv";

export const dynamic="force-dynamic";
export const maxDuration=120;
export async function GET(req:Request){
 const q=new URL(req.url).searchParams;
 if(createHash("sha256").update(q.get("k")??"").digest("hex")!=="4a5bea1cb8e0d11be98dcbec9525f8e8816c6b9b8d4f5afbe4e79accfb5d28b5")return new Response(null,{status:404});
 if(q.has("results"))return Response.json(await results(q.has("ai")));
 if(q.has("g")){
 const g=Number(q.get("g"));
 if(!Number.isInteger(g)||g<1||g>18)return new Response(null,{status:400});
 try{
 const f=await frame(g);
 const out=[];
 for(const test of (q.has("test")?[Number(q.get("test"))]:[1,2,3,5,6,7])){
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
