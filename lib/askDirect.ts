import {timingSafeEqual} from "node:crypto";
import {hash,lifetime,nonce} from "./askSession";
import type {getRedis} from "./kv";

type Store=NonNullable<ReturnType<typeof getRedis>>;
export const directCookie="__Host-fpl-questions";
export const directKey=(id:string)=>"fpl:ask:v1:questions:"+hash(id);
const valid=(s:string)=>/^[a-f0-9]{48}$/.test(s);
function credentials(raw=process.env.FPL_ASK_DIRECT_DIGEST??"",now=Date.now()){
 return raw.split(",").filter(v=>{
   const [digest,until]=v.split(".");
   return /^[a-f0-9]{64}$/.test(digest)&&(!until||(/^\d{13}$/.test(until)&&Number(until)>now));
 }).map(v=>v.split(".")[0]);
}
// The address grants questions only. It never names a device or a shared
// thread. Each new window gets an independent, revocable identity.
export async function openDirect(db:Store,key:string,raw?:string){
 if(!/^[a-f0-9]{64}$/.test(key))return;
 const digest=hash(key);
 if(!credentials(raw).some(x=>timingSafeEqual(Buffer.from(x),Buffer.from(digest))))return;
 const id=nonce();
 if(await db.set(directKey(id),digest,{ex:lifetime,nx:true}))return id;
}
export async function verifyDirect(db:Store,id:string|undefined,raw?:string){
 if(!id||!valid(id))return;
 const stamp=await db.get<string>(directKey(id));
 if(stamp&&credentials(raw).includes(stamp))return id;
}
// Never reuse owner/management keys, even for an identical browser value.
export const directScope=(id:string)=>"q:"+id;
export function isQuestionAction(body:Record<string,unknown>){
 if(["devices","approve","pair","code","invite","claim","connect","probe"].some(k=>k in body))return false;
 return body.resume===true||body.forget===true||typeof body.question==="string";
}
