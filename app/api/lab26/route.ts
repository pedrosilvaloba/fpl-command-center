import {frame,run,results} from "@/lib/experiment26";
import {parseXI} from "@/lib/scout26";
import {getFixtures,getBootstrap} from "@/lib/fpl-client";
import {createHash} from "node:crypto";
import {getRedis} from "@/lib/kv";
import {source} from "@/lib/replayData";
export const dynamic="force-dynamic";
export const maxDuration=120;
export async function GET(req:Request){
 const q=new URL(req.url).searchParams;
 if(createHash("sha256").update(q.get("k")??"").digest("hex")!=="4a5bea1cb8e0d11be98dcbec9525f8e8816c6b9b8d4f5afbe4e79accfb5d28b5")return new Response(null,{status:404});
 if(q.has("results"))return Response.json(await results(false));
 if(q.has("g")){
 const g=Number(q.get("g"));
 if(!Number.isInteger(g)||g<1||g>18)return new Response(null,{status:400});
 try{
 const f=await frame(g);
 const out=[];
 for(const test of [1,2,3,5,6,7]){
 const r=await run(g,test,false,f);
 out.push([test,...r.points.map(x=>x.pts)]);
 }
 return Response.json({g,out});
 }catch(e){return Response.json({error:String(e).slice(0,120)})}
 }
 const db=getRedis()!;
 const {b}=await source();
 const archive=await Promise.all(b.events.slice(0,18).map(async e=>[e.id,...await Promise.all(["weekly:v6:"+e.deadline_time,"weekly:lead-freeze:"+e.deadline_time,"fpl:forward:snapshot:"+e.id,"top10ksample:26:"+(e.id-1),"fpl:consistent:26-27:"+(e.id-1)].map(k=>db.exists(k)))]));
 const bb=await getBootstrap(),fx=(await getFixtures()).filter(x=>x.event===19);
 const pool=bb.elements.map(element=>({element,team:bb.teams.find(t=>t.id===element.team)!}));
 const sites=await Promise.all(["https://www.fantasyfootballscout.co.uk/team-news","https://www.rotowire.com/soccer/lineups.php"].map(async (url,n)=>{
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(8500)});
 const s=await r.text();
 const part=s.slice(s.indexOf(n?'class="lineup is-soccer':'class="team-news-item'));
 return [parseXI(s,n,pool,fx,Date.now()).map(x=>[x.team,Object.keys(x.notes).length]),[fx.map(x=>[x.team_h,x.team_a]),bb.teams.map(x=>[x.id,x.short_name,x.name]),part.split('class="team-news-item"').slice(0,2).map(h=>[h.match(/class="player-name[^"]*"[^>]*>([^<]+)/gi)?.length,h.match(/photos\/players\/110x140\/(\d+)\.png/g)?.length,h.replace(/<[^>]+>/g," ").replace(/\s+/g," ").slice(0,280)])],part.match(/.{0,30}(?:Next Match|lineup__abbr|lineup__list|lineup__player|<h2|<h3|Last updated).{0,60}/gi)?.slice(0,6)];
 }).map(p=>p.catch(()=>null)));
 return Response.json({archive,sites});
}
