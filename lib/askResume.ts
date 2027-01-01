import {hash,nonce} from "./askSession";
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
