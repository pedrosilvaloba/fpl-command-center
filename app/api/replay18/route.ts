import {createHash} from "node:crypto";
import {runThird} from "@/lib/third";
export const maxDuration=120;
import {getRedis} from "@/lib/kv";
import {resultKey} from "@/lib/replay";
import {rounds} from "@/lib/replayData";
import {studyKey} from "@/lib/study26";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const db=getRedis();if(!db)return Response.json({available:false});
 const q=new URL(req.url).searchParams;
 if(createHash("sha256").update(q.get("once")??"").digest("hex")==="cee57233eb6c6ef76cf3481a988063ea6c1cb02eb89a9fa7053311d33c8eb4f4"){
 try{
 const x=await runThird(Number(q.get("g")));
 return Response.json({g:x.g,points:[x.real,x.fixed.pts,x.ai.pts,x.model.pts,x.managed.pts,x.resetMath.pts,x.reset.pts,x.keep.pts],estimated:x.estimated,free:x.startFree,tokens:x.tokens,chips:[x.model.chip,x.managed.chip,x.resetMath.chip,x.reset.chip],moves:[x.reset.sell,x.reset.buy],caps:[x.ai.cap,x.managed.cap,x.reset.cap]});
 }catch(e){return Response.json({err:String(e).slice(0,160)})}
 }
 const frozen=await db.mget<(unknown|null)[]>(...rounds.map(resultKey));
 const rows=await db.mget<({g:number;real:number;managed:{pts:number};ai:{pts:number};model:{pts:number};fixed:{pts:number}}|null)[]>(...rounds.map(studyKey));
 return Response.json({season:"2026/27",gameweeks:18,independent:frozen.filter(Boolean).length,fixed:frozen.filter(Boolean).length,
 calls:await db.get("replay26:18:strategy2:count"),snapshot:rows.map(x=>x&&[x.g,x.real,x.fixed.pts,x.ai.pts,x.model.pts,x.managed.pts])});
}
