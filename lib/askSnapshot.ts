import {gzipSync,gunzipSync} from "node:zlib";
import {getRedis} from "./kv";
import {fingerprint} from "./liveReview";
import {id, min, xp} from "./strategy26";
import {lineOf} from "./decisionCheck";
import type {SquadState} from "./squadstate";
import type {TransferPlan} from "./transferplan";
import type {ScoredPlayer} from "./recommend";
import type {EliteSnapshot} from "./elite";
import type {RivalSquad} from "./rivals";
import type {RecentMinutesPlayer} from "./recentminutes";
import type {press} from "./press";
import type {assess} from "./scout26";
import type {AskConfig} from "./askTypes";
import {DEFAULT_TEAM_ID} from "./constants";
import type {RunIn} from "./liveStrategy";

export type AskEvidence={
 views:Record<number,ReturnType<typeof assess>>;
 press:Awaited<ReturnType<typeof press>>;
 top:EliteSnapshot;similar:EliteSnapshot;
};
export type AskSnapshot={
 team:string;event:number;previous:number;deadline:string;at:number;run?:RunIn;
 state:SquadState;pool:ScoredPlayer[];hold:TransferPlan;plan:TransferPlan;
 chip:string|null;calendar:{event:number;chip:string}[];
 news?:AskEvidence;recent?:Record<string,RecentMinutesPlayer>;elite:EliteSnapshot|null;
 rivals:Pick<RivalSquad,"rank"|"xi"|"projectionXi"|"temporary"|"captainId"|"totalPoints"|"isMe">[];
};
const prefix="fpl:ask:v1:source:";
export function directory(s:AskSnapshot){
 const owned=new Set(s.state.owned.map(p=>p.elementId));
 return s.pool.map(p=>({id:id(p),name:p.element.web_name,full:[p.element.first_name,p.element.second_name].filter(Boolean).join(" "),
   club:p.team.short_name,pos:p.element.element_type,price:p.priceM,owned:owned.has(id(p))}));
}
export function readySource(s:AskSnapshot,now:number){
 const end=Date.parse(s.deadline),age=now-s.at;
 const own=new Set(s.state.owned.map(o=>o.elementId));
 return s.team===String(DEFAULT_TEAM_ID)&&s.state.available&&own.size===15&&s.state.owned.length===15&&
  s.state.fromEvent!==null&&s.state.fromEvent<=s.previous&&s.event===s.previous+1&&
  Number.isFinite(end)&&now<end&&age>=0&&age<=(end-now<=7200000?15:45)*60000&&
  s.hold.squad.every(p=>own.has(id(p)))&&s.pool.filter(p=>own.has(id(p))).length===15&&
  !!lineOf(s.hold)&&!!lineOf(s.plan,s.chip);
}
export function cleanSource(s:AskSnapshot):AskSnapshot {
 return {...s,state:{...s.state,entryName:null},rivals:s.rivals.map(({rank,xi,projectionXi,temporary,captainId,totalPoints,isMe})=>
   ({rank,xi,projectionXi,temporary,captainId,totalPoints,isMe}))};
}
export function snapshotId(s:AskSnapshot){
 return fingerprint(["strategy-2",s.team,s.deadline,s.state.owned,s.state.freeTransfers,s.state.chips,s.state.bankM,
  s.run,cleanSource(s).rivals,s.elite?.own,s.elite?.cap,s.news?.similar?.own,s.recent,
  lineOf(s.plan,s.chip),lineOf(s.hold),s.pool.map(p=>[id(p),p.element.status,p.element.news,p.priceM,
    xp(p),min(p),p.expectedPoints]),s.news?.press,s.news?.views,s.calendar,Math.floor(s.at/300000)]);
}
// Never accept player prices, expected points, budgets or team IDs from the browser.
export async function publishAsk(s:AskSnapshot,unlocked:boolean):Promise<AskConfig|null>{
 const db=getRedis();
 if(!db||process.env.VERCEL_ENV!=="production"||!readySource(s,Date.now()))return null;
 const safe=cleanSource(s),snapshot=snapshotId(safe),key=prefix+snapshot;
 if(!await db.exists(key)){
   const data=gzipSync(JSON.stringify(safe),{level:2}).toString("base64");
   await db.set(key,data,{nx:true,ex:Math.max(1,Math.min(3000,Math.ceil((Date.parse(s.deadline)-Date.now())/1000)))});
 }
 if(s.event===19&&s.deadline.startsWith("2027-01-01"))await db.set("fpl:ask:v1:check19:latest",snapshot,{ex:900}).catch(()=>null);
 // The mobile app can be suspended for longer than the current source
 // lifetime. Only the server can publish a replacement for the same deadline.
 await db.set(prefix+"current:"+s.event+":"+s.deadline,snapshot,{ex:3000}).catch(()=>null);
 const move=s.plan.moves[0];
 const reserve=!s.chip&&s.plan.bench.find(p=>s.plan.moves.some(m=>id(m.in)===id(p)));
 const prompt=reserve?{id:id(reserve),text:"Porque comprar "+reserve.element.web_name+" se fica no banco? E se esperar?"}:
   move&&s.chip!=="freehit"&&s.chip!=="wildcard"?{
   id:id(move.out),text:"E se eu mantiver "+move.out.element.web_name+"?"}:undefined;
 return {snapshot,prompt,event:s.event,deadline:s.deadline,free:s.state.freeTransfers,bank:s.state.bankM,
   players:directory(s),unlocked,fromEvent:s.state.fromEvent!};
}
export async function readSource(key:string){
 const db=getRedis();
 if(!db||!/^[a-f0-9]{64}$/.test(key))return null;
 const data=await db.get<string>(prefix+key);
 if(!data)return null;
 const s=JSON.parse(gunzipSync(Buffer.from(data,"base64"),{maxOutputLength:16_000_000}).toString()) as AskSnapshot;
 return readySource(s,Date.now())?s:null;
}

export async function freshAsk(event:unknown,deadline:unknown){
 const db=getRedis();
 if(!db||typeof event!=="number"||!Number.isInteger(event)||event<1||event>38||
    typeof deadline!=="string"||deadline.length>32||!(Date.parse(deadline)>Date.now()))return;
 const key=await db.get<string>(prefix+"current:"+event+":"+deadline);
 if(!key)return;
 const source=await readSource(key);
 if(source?.event===event&&source.deadline===deadline)return {key,source};
}
