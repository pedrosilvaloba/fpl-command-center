import {gzipSync} from "node:zlib";
import {getRedis} from "./kv";
import {lineOf} from "./decisionCheck";
import {id,min,xp,arm} from "./strategy26";
import type {TransferPlan} from "./transferplan";
import type {SquadState} from "./squadstate";
export async function freezeWeekly(i:{event:number;deadline:string;archive?:object;plan:TransferPlan;hold:TransferPlan;model:TransferPlan;modelChip:string|null;state:SquadState;chip:string|null;ai:boolean;sources:string[][];pool:TransferPlan["squad"];tokens:number}){
 const db=getRedis(),at=Date.now();
 if(!db||at>=Date.parse(i.deadline)||process.env.VERCEL_ENV!=="production")return;
 const agent=lineOf(i.plan,i.chip),hold=lineOf(i.hold),plan=lineOf(i.model,i.modelChip);
 if(!agent||!hold||!plan)return;
 const key="weekly:v6:"+i.deadline;
 const inputs=i.archive?gzipSync(JSON.stringify(i.archive)).toString("base64"):null;
 const data={event:i.event,at,version:7,inputs,choice:i.ai?"IA":"Modelo",tokens:i.tokens,plan,hold,agent,
 moves:i.plan.moves.map(m=>[id(m.out),id(m.in)]),pred:i.pool.map(p=>[id(p),p.element.element_type,xp(p),min(p),arm(p).value,p.element.now_cost,p.pPlay]),
 state:i.state,sources:i.sources};
 await db.set(key+":first",data,{nx:true,ex:31536000});
 await db.eval("local v=redis.call('GET',KEYS[1]); if v and cjson.decode(v).at>=tonumber(ARGV[1]) then return 0 end; redis.call('SET',KEYS[1],ARGV[2],'EX',31536000);return 1",[key],[at,JSON.stringify(data)]);
}
