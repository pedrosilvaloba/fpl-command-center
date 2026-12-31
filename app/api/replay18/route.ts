import {getRedis} from "@/lib/kv";
import {resultKey} from "@/lib/replay";
import {rounds} from "@/lib/replayData";
export const dynamic="force-dynamic";
export async function GET(){
 const db=getRedis();
 if(!db)return Response.json({available:false});
 const frozen=await db.mget<(unknown|null)[]>(...rounds.map(resultKey));
 return Response.json({season:"2026/27",gameweeks:18,independent:frozen.filter(Boolean).length,
 fixed:Math.max(frozen.filter(Boolean).length,(await db.exists("replay26:18:locked:6"))?6:0)});
}
