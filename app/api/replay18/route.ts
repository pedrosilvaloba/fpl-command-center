import {createHash} from "node:crypto";
import {dry,play,verifyReplay} from "@/lib/replay";
import {source,chunk,prefix} from "@/lib/replayData";
import {getRedis} from "@/lib/kv";
export const maxDuration=120;
export const dynamic="force-dynamic";
export async function GET(req:Request){
 try{
 if(createHash("sha256").update(new URL(req.url).searchParams.get("once")??"").digest("hex")!=="1ea070903c9c44a056742a3223671ffbc32d3c9d9aeaa878bcb3b6b96f644107")return Response.json({closed:true});
 if(new URL(req.url).searchParams.has("test"))return Response.json(await verifyReplay());
 const j=Number(new URL(req.url).searchParams.get("j"));if(j)return Response.json(await play(j));
 const g=Number(new URL(req.url).searchParams.get("g"));if(Number.isInteger(g)&&g>0&&g<=18)return Response.json(await dry(g));
 const i=Number(new URL(req.url).searchParams.get("i")??-1);
 const {b,weeks,h}=await source();
 if(!b.events[0].deadline_time.startsWith("2026"))return Response.json({season:false});
 const db=getRedis()!;
 if(i>=0&&Number.isInteger(i)&&i*60<b.elements.length){
 if(!await db.set(prefix+"lock"+i,1,{nx:true,ex:55}))return Response.json({busy:true});
 const a=await chunk(i);
 return Response.json({i,n:a.length,rows:a.flatMap(x=>x[1]).length,priced:a.filter(x=>x[1].some(r=>r.value)).length,sample:i===0?a[0][1][0]:null});
 }
 return Response.json({n:b.elements.length,q:await db.get("weekly:quota:"+new Date().toISOString().slice(0,10)),weeks:weeks.map(({p,live},j)=>[j+1,live.length,h.current[j]?.points,p.picks.reduce((v,x)=>v+x.multiplier*(live.find(r=>r[0]===x.element)?.[2]??0),0)])});
 }catch(e){return Response.json({error:String(e).slice(0,100)})}
}
