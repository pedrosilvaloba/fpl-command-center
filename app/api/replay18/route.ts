import {report,columns} from "@/lib/thirdResults";
import {getRedis} from "@/lib/kv";
import {resultKey} from "@/lib/replay";
import {rounds} from "@/lib/replayData";
import {studyKey} from "@/lib/study26";
export const dynamic="force-dynamic";
export async function GET(){
 const db=getRedis();if(!db)return Response.json({available:false});
 const frozen=await db.mget<(unknown|null)[]>(...rounds.map(resultKey));
 const data=await report().catch(()=>null);
 const rows=data?.old??await db.mget<({g:number;real:number;managed:{pts:number};ai:{pts:number};model:{pts:number};fixed:{pts:number}}|null)[]>(...rounds.map(studyKey));
 return Response.json({expiryCheck:data?.expiryCheck,verified:data?.verified,v3:data?.rows.map(r=>[r.g,r.real,...columns.map(k=>r[k].pts)]),closed:data?.closed,season:"2026/27",gameweeks:18,independent:frozen.filter(Boolean).length,fixed:frozen.filter(Boolean).length,
 calls:await db.get("replay26:18:strategy2:count"),snapshot:rows.map(x=>x&&[x.g,x.real,x.fixed.pts,x.ai.pts,x.model.pts,x.managed.pts])});
}
