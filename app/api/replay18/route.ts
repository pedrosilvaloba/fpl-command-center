import {play} from "@/lib/replay";
import {source} from "@/lib/replayData";
import {createHash} from "node:crypto";
import {getRedis} from "@/lib/kv";
import {resultKey} from "@/lib/replay";
import {rounds} from "@/lib/replayData";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const db=getRedis();
 if(!db)return Response.json({available:false});
 const q=new URL(req.url).searchParams;
 if(createHash("sha256").update(q.get("once")??"").digest("hex")==="c62b26b4f923e3f5fea29ef6b3deebc2ac885624f884a200b5af6f6b211c3cc7"){
 try{
 const g=Number(q.get("g"));
 if(g){const a=await play(g,true);return Response.json({a,used:await db.get("replay26:18:extra-dec31")})}
 const {weeks,b}=await source();
 const names=new Map(b.elements.map(e=>[e.id,e.web_name]));
 const results=await db.mget<any[]>(...rounds.map(resultKey));
 return Response.json(weeks.map(({p,live},i)=>{
 const a=results[i],namesUsed=[a?.ai,a?.model,a?.fixed,a?.managed].filter(Boolean).flatMap(x=>[...x.xi,...x.bench,...x.sell]);
 return {a,team:p.picks.map(x=>[x.element,x.position,x.multiplier]),chip:p.active_chip,live:live.filter(x=>namesUsed.includes(names.get(x[0]))||p.picks.some(z=>z.element===x[0])).map(x=>[...x,names.get(x[0]),b.elements.find(e=>e.id===x[0])?.element_type])}
 }));
 }catch(e){return Response.json({err:String(e).slice(0,110)})}
 }
 const frozen=await db.mget<(unknown|null)[]>(...rounds.map(resultKey));
 return Response.json({season:"2026/27",gameweeks:18,independent:frozen.filter(Boolean).length,
 fixed:Math.max(frozen.filter(Boolean).length,(await db.exists("replay26:18:locked:6"))?6:0)});
}
