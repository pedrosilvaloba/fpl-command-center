import {after} from "next/server";
import {getRedis} from "./kv";
import {configured,nonce} from "./askSession";
import {readSource,readySource} from "./askSnapshot";
import {askProvider} from "./askProvider";
import {consult} from "./askCoach";

// Called only by the authenticated J19 release job, never by a page visit.
// No user input, saved conversation or changes to the matchweek forecast.
export async function checkConversation(){
 const db=getRedis(),tag="fpl:ask:v1:check19:";
 if(!db||!configured()||!process.env.OPENAI_API_KEY)return {chat:"setup"};
 const key=await db.get<string>(tag+"latest");
 const s=key?await readSource(key):null;
 if(!s||s.event!==19||!s.deadline.startsWith("2027-01-01"))return {chat:"refresh"};
 const own=new Set(s.state.owned.map(p=>p.elementId));
 const player=s.plan.moves[0]?.in??s.pool.find(p=>p.pPlay>.8&&!own.has(p.element.id));
 if(!player||own.has(player.element.id))return {chat:"player"};
 if(!await db.set(tag+"status",{state:"running"},{nx:true,ex:86400}))return {chat:await db.get(tag+"status")};
 after(async()=>{
  let phases=0;
  try{
   const call=askProvider(s);
   const target=player.element.id;
   const {answer}=await consult(s,{question:"Quero meter "+player.element.web_name+", o que achas?",
     thread:nonce(),selected:[target],allowHit:false},[],async(...args)=>{phases++;return call(...args);},false);
   const valid=readySource(s,Date.now())&&answer.reviewed&&phases===3&&
     answer.players.some(p=>p.name===player.element.web_name)&&answer.plans.some(p=>p.hit===0&&
       [...p.xi,...p.bench].includes(player.element.web_name))&&answer.plans.every(p=>p.hit===0&&p.bank>=0);
   await db.set(tag+"status",{state:valid?"verified":"review",phases},{ex:86400});
  }catch{await db.set(tag+"status",{state:"failed",phases},{ex:86400});}
 });
 return {chat:"started"};
}
