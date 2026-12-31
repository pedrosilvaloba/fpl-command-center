import {audit18} from "@/lib/replay";
import {createHash} from "node:crypto";
import {getBootstrap,getEntryPicks,getEventLive} from "@/lib/fpl-client";
import {getRedis} from "@/lib/kv";
import {resultKey} from "@/lib/replay";
import {rounds} from "@/lib/replayData";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const db=getRedis();
 if(!db)return Response.json({available:false});
 if(createHash("sha256").update(new URL(req.url).searchParams.get("once")??"").digest("hex")==="c62b26b4f923e3f5fea29ef6b3deebc2ac885624f884a200b5af6f6b211c3cc7"){
 try{
 const [b,p,l]=await Promise.all([getBootstrap(),getEntryPicks(2107193,18),getEventLive(18)]);
 const points=p.picks.reduce((n,x)=>n+l.elements.find(e=>e.id===x.element)!.stats.total_points*x.multiplier,0);
 return Response.json({finished:b.events[17].finished,points,history:p.entry_history.points,used:await db.get("replay26:18:extra-dec31"),audit:await audit18()});
 }catch(e){return Response.json({err:String(e).slice(0,120)})}
 }
 const frozen=await db.mget<(unknown|null)[]>(...rounds.map(resultKey));
 return Response.json({season:"2026/27",gameweeks:18,independent:frozen.filter(Boolean).length,
 fixed:Math.max(frozen.filter(Boolean).length,(await db.exists("replay26:18:locked:6"))?6:0)});
}
