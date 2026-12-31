import {createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {getRedis} from "./kv";

export const askCookie="__Host-fpl-coach";
export const lifetime=180*86400;
export const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
export const nonce=()=>randomBytes(24).toString("hex");
export const stateKey=(token:string)=>"fpl:ask:v1:device:"+hash(token);
const verifier=()=>process.env.FPL_CHAT_CODE_SHA256?.trim()??"";
export function validCode(raw:string,expected=verifier()){
 const code=raw.replace(/[\s-]/g,"").toUpperCase();
 return /^[A-Z0-9]{16}$/.test(code)&&/^[a-f0-9]{64}$/.test(expected)&&
   timingSafeEqual(Buffer.from(hash(code),"hex"),Buffer.from(expected,"hex"));
}
export function configured(){return /^[a-f0-9]{64}$/.test(verifier());}
export async function authenticated(token?:string){
 if(!configured()||!token||!/^[a-f0-9]{48}$/.test(token))return false;
 const db=getRedis();
 return !!db&&await db.get<string>(stateKey(token))===hash(verifier());
}
export async function enroll(){
 const token=nonce();
 if(!configured()||!await getRedis()?.set(stateKey(token),hash(verifier()),{ex:lifetime,nx:true}))throw Error("sessão");
 return token;
}
export async function limit(key:string,max:number,seconds:number){
 const db=getRedis();
 if(!db)return false;
 return Number(await db.eval(`
 local n=redis.call('INCR',KEYS[1])
 if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end
 return n`,["fpl:ask:v1:rate:"+key],[seconds]))<=max;
}
