import {deviceSession,hash,lifetime,nonce} from "./askSession";
import type {getRedis} from "./kv";

type Store=NonNullable<ReturnType<typeof getRedis>>;
const prefix="fpl:ask:v1:connect:";
const queue=prefix+"pending";
// Approving a request and returning to the installed app are independent.
export const pendingSeconds=30*60;
export const pickupSeconds=24*3600;
export const cookieSeconds=pendingSeconds+pickupSeconds;
export const pendingCookie="__Host-fpl-connect";
const valid=(key:string)=>/^[a-f0-9]{64}$/.test(key);
const words=["Sol","Lua","Rio","Mar","Onda","Ponte","Farol","Nuvem","Serra","Vento","Praia","Ilha","Neve","Estrela","Lago","Monte"];
export function phrase(id:string){
 return words[parseInt(id[0],16)]+" · "+words[parseInt(id[1],16)]+" · "+id.slice(2,6).toUpperCase();
}
// The request ID is visible only to signed-in devices. The new device
// must still prove possession of a separate HttpOnly cookie to sign in.
export async function waiting(db:Store,secret:string){
 if(!/^[a-f0-9]{48}$/.test(secret))return;
 const id=hash(secret),until=Number(await db.zscore(queue,id));
 if(!Number.isFinite(until)||until<=Date.now())return;
 return {phrase:phrase(id),until};
}
export async function connectDevice(db:Store){
 const secret=nonce(),id=hash(secret),until=Date.now()+pendingSeconds*1000;
 await db.eval(`
 redis.call("ZREMRANGEBYSCORE",KEYS[1],"-inf",ARGV[3])
 redis.call("ZADD",KEYS[1],ARGV[2],ARGV[1])
 redis.call("EXPIRE",KEYS[1],ARGV[4])
 return 1`,[queue],[id,until,Date.now(),pendingSeconds]);
 return {secret,phrase:phrase(id),until};
}
export async function requests(db:Store){
 const ids=await db.zrange<string[]>(queue,Date.now()+1,"+inf",{byScore:true,offset:0,count:8});
 return ids.filter(valid).map(id=>({id,phrase:phrase(id)}));
}
export async function approve(db:Store,id:string,owner:string){
 if(!valid(id))return false;
 const device=deviceSession(owner);
 return Number(await db.eval(`
 if redis.call("GET",KEYS[2])~=ARGV[1] then return 0 end
 local expires=tonumber(redis.call("ZSCORE",KEYS[1],ARGV[2]) or 0)
 local ttl=expires-tonumber(ARGV[3])
 if ttl<=0 or ttl>tonumber(ARGV[4]) then return 0 end
 redis.call("ZREM",KEYS[1],ARGV[2])
 redis.call("SET",KEYS[3],KEYS[2],"EX",ARGV[5])
 return 1`,[queue,device.key,prefix+id],[device.stamp,id,Date.now(),pendingSeconds*1000,pickupSeconds]))===1;
}
export async function claim(db:Store,secret:string){
 if(!/^[a-f0-9]{48}$/.test(secret))return;
 const key=prefix+hash(secret),owner=await db.get<string>(key);
 if(!owner||!/^fpl:ask:v1:device:[a-f0-9]{64}$/.test(owner))return;
 const token=nonce(),device=deviceSession(token);
 const ok=await db.eval(`
 if redis.call("GET",KEYS[1])~=KEYS[2] or redis.call("GET",KEYS[2])~=ARGV[1] then return 0 end
 if not redis.call("SET",KEYS[3],ARGV[1],"NX","EX",ARGV[2]) then return 0 end
 redis.call("DEL",KEYS[1])
 return 1`,[key,owner,device.key],[device.stamp,lifetime]);
 return Number(ok)===1?token:undefined;
}
