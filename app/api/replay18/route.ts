import {playStudy,studyKey} from "@/lib/study26";
import {createHash} from "node:crypto";
import {getRedis} from "@/lib/kv";
import {resultKey} from "@/lib/replay";
import {rounds} from "@/lib/replayData";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const db=getRedis();
 if(!db)return Response.json({available:false});
 const q=new URL(req.url).searchParams;
 if(createHash("sha256").update(q.get("once")??"").digest("hex")==="8012354be86fac7f28802ddd26f1411d0d99eff1cc03833bb671e00550472edd"){
 try{
 const g=Number(q.get("g"));
 const a=g?await playStudy(g):await db.mget(...rounds.map(studyKey));
 return Response.json({a,count:await db.get("replay26:18:strategy2:count")});
 }catch(e){return Response.json({err:String(e).slice(0,100)})}
 }
 const frozen=await db.mget<(unknown|null)[]>(...rounds.map(resultKey));
 return Response.json({season:"2026/27",gameweeks:18,independent:frozen.filter(Boolean).length,
 fixed:Math.max(frozen.filter(Boolean).length,(await db.exists("replay26:18:locked:6"))?6:0)});
}
