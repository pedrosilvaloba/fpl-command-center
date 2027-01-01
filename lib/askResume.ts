import {deviceSession,hash,nonce} from "./askSession";
import type {AskAnswer} from "./askTypes";
import type {Turn} from "./askContext";
import type {AskSnapshot} from "./askSnapshot";
import type {getRedis} from "./kv";

type Store=NonNullable<ReturnType<typeof getRedis>>;
type Saved={
 event:number;deadline:string;team:string;until:number;
 request:{question:string;selected:number[];allowHit:boolean};answer:AskAnswer;memory:Turn[];
};
export const lastKey=(token:string)=>"fpl:ask:v1:last:"+hash(token);
const carryKey=(invite:string)=>"fpl:ask:v1:continue:"+hash(invite);
export const scopeFor=(token:string,snapshot:string)=>"fpl:ask:v1:"+hash(token)+":"+snapshot+":";
export function remaining(item:Saved,now=Date.now()){
 return Math.max(0,Math.floor((Math.min(item.until,Date.parse(item.deadline))-now)/1000));
}
export async function saveLast(db:Store,token:string,item:Saved){
 const ttl=remaining(item);
 if(ttl>0)await db.set(lastKey(token),item,{ex:ttl});
}
// Only an explicit conversation transfer can carry a reply to the new
// device. Ordinary device invitations never expose the owner's history.
export async function carry(db:Store,token:string,invite:string,thread:string){
 const item=await db.get<Saved>(lastKey(token));
 if(!item||item.answer.thread!==thread||!remaining(item))return false;
 await db.set(carryKey(invite),item,{ex:remaining(item)});
 return true;
}
export async function receive(db:Store,invite:string,token:string){
 const item=await db.getdel<Saved>(carryKey(invite));
 if(item)await saveLast(db,token,{...item,answer:{...item.answer,thread:nonce()}});
}
export async function resume(db:Store,token:string,source:AskSnapshot,snapshot:string){
 const item=await db.get<Saved>(lastKey(token));
 if(!item||item.event!==source.event||item.deadline!==source.deadline||item.team!==source.team)return null;
 const ttl=remaining(item);
 if(!ttl)return null;
 await db.set(scopeFor(token,snapshot)+"memory:"+item.answer.thread,item.memory,{ex:ttl,nx:true});
 return {request:item.request,answer:item.answer};
}

// A signed-in window may already have picked up its approval before the
// continuation link opens. Keep its cookie and never consume plain invites.
export async function receiveActive(db:Store,invite:string,token:string){
 if(!/^[a-f0-9]{64}$/.test(invite))return false;
 const link="fpl:ask:v1:invite:pair:"+hash(invite),dest=deviceSession(token);
 const [issuer,item]=await Promise.all([db.get<string>(link),db.get<Saved>(carryKey(invite))]);
 if(!issuer||!/^fpl:ask:v1:device:[a-f0-9]{64}$/.test(issuer)||issuer===dest.key||!item||!remaining(item))return false;
 const copy={...item,answer:{...item.answer,thread:nonce()}};
 // Both parties must still be active. A concurrent redemption, logout or a
 // newer conversation must not be overwritten by an older link.
 return Number(await db.eval(`
 if redis.call("GET",KEYS[1])~=KEYS[2] or redis.call("GET",KEYS[2])~=ARGV[1]
    or redis.call("GET",KEYS[3])~=ARGV[1] then return 0 end
 local ttl=redis.call("PTTL",KEYS[4])
 if ttl<=0 or redis.call("PTTL",KEYS[5])>=ttl then return 0 end
 redis.call("SET",KEYS[5],ARGV[2],"PX",ttl)
 redis.call("DEL",KEYS[1],KEYS[4])
 return 1`,[link,issuer,dest.key,carryKey(invite),lastKey(token)],[dest.stamp,JSON.stringify(copy)]))===1;
}
