import {cache} from "react";
import {getEntryHistory,getEntryPicks,getLeagueStandings,getEntryTransfers} from "./fpl-client";
import {getRedis} from "./kv";
import {proven} from "./recovery";
import {summariseElite,type ElitePick} from "./elite";

type Report={checked:number;qualified:number;exclusions:number;summary:ReturnType<typeof summariseElite>;buys:Record<string,number>;sales:Record<string,number>;histories:number};

export const veteranReport=cache(async function veteranReport(event:number){
 const db=getRedis();
 if(!db||event<1||process.env.VERCEL_ENV!=="production")return null;
 const key="fpl:consistent:26-27:"+event;
 const cached=await db.get<Report>(key);
 if(cached)return cached;
 if(!await db.set(key+":lock",1,{nx:true,ex:300}))return null;
 const pool="fpl:consistent:26-27:watch";
 const tracked=(await db.smembers(pool)).map(Number).filter(x=>Number.isSafeInteger(x)&&x>0).slice(0,30);
 const top=await getLeagueStandings(314,1);
 const entries=[...new Set([...tracked,...top.standings.results.map(r=>r.entry)])];
 const picks:ElitePick[]=[],buys:Record<string,number>={},sales:Record<string,number>={};
 let checked=0,qualified=0,exclusions=0,histories=0;
 const stop=Date.now()+22000;
 async function worker(){
  while(entries.length&&Date.now()<stop){
   const id=entries.shift();if(!id)break;
   try{
    const good=tracked.includes(id)||proven((await getEntryHistory(id)).past);
    checked++;
    if(!good)continue;
    qualified++;
    if(db&&!tracked.includes(id))await db.sadd(pool,String(id));
    const week=await getEntryPicks(id,event);
    if(week.active_chip==="freehit"){exclusions++;continue}
    if(week.picks.length!==15)continue;
    picks.push({picks:week.picks.map(p=>p.element),captain:week.picks.find(p=>p.is_captain)?.element??null});
    if(week.active_chip==="wildcard")continue;
    const transfers=await getEntryTransfers(id);
    histories++;
    for(const t of transfers.filter(t=>t.event===event)){
      buys[t.element_in]=(buys[t.element_in]??0)+1;
      sales[t.element_out]=(sales[t.element_out]??0)+1;
    }
   }catch{/* count only usable public responses */}
  }
 }
 await Promise.all(Array.from({length:4},worker));
 if(!checked)return null;
 const report={checked,qualified,exclusions,summary:summariseElite(event,picks),buys,sales,histories};
 await db.set(key,report,{ex:checked>=40?86400:3600});
 return report;
});
