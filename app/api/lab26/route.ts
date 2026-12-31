import {createHash} from "node:crypto";
import {getRedis} from "@/lib/kv";
import {source} from "@/lib/replayData";
export const dynamic="force-dynamic";
export const maxDuration=120;
export async function GET(req:Request){
 const q=new URL(req.url).searchParams;
 if(createHash("sha256").update(q.get("k")??"").digest("hex")!=="4a5bea1cb8e0d11be98dcbec9525f8e8816c6b9b8d4f5afbe4e79accfb5d28b5")return new Response(null,{status:404});
 const db=getRedis()!;
 const {b}=await source();
 const archive=await Promise.all(b.events.slice(0,18).map(async e=>[e.id,...await Promise.all(["weekly:v6:"+e.deadline_time,"weekly:lead-freeze:"+e.deadline_time,"fpl:forward:snapshot:"+e.id,"top10ksample:26:"+(e.id-1),"fpl:consistent:26-27:"+(e.id-1)].map(k=>db.exists(k)))]));
 const sites=await Promise.all(["https://www.fantasyfootballscout.co.uk/team-news","https://www.rotowire.com/soccer/lineups.php"].map(async url=>{
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(8500)});
 const s=await r.text();
 return [r.status,s.length,[...new Set(Array.from(s.matchAll(/class="([^"]{1,90})"/g),x=>x[1]).filter(x=>/team|news|lineup|player|formation|pitch|date|predict/i.test(x)))].slice(0,100),s.match(/.{0,80}(?:Raya|Saliba|Haaland).{0,80}/ig)?.slice(-4)];
 }).map(p=>p.catch(()=>null)));
 return Response.json({archive,sites});
}
