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

// Five rank bands, deterministic rotating sample. Never describe this as a census.
export const topSample=cache(async function topSample(event:number){
 const db=getRedis();if(!db||event<1||process.env.VERCEL_ENV!=="production")return null;
 const key="top10ksample:26:"+event;
 const cached=await db.get<ReturnType<typeof summariseElite>>(key);
 if(cached)return cached;
 if(!await db.set(key+":lock",1,{ex:180,nx:true}))return null;
 const picks:ElitePick[]=[],seen=new Set<number>();
 await Promise.all([0,1,2,3,4].map(async band=>{
 const page=1+band*40+((event*7+band*3)%40);
 const standings=await getLeagueStandings(314,page).catch(()=>null);
 for(const x of (standings?.standings.results??[]).filter(x=>x.rank>=1&&x.rank<=10000).slice(0,5)){
 if(seen.has(x.entry))continue;
 seen.add(x.entry);
 const w=await getEntryPicks(x.entry,event).catch(()=>null);
 if(!w||w.active_chip==="freehit"||w.picks.length!==15)continue;
 picks.push({picks:w.picks.map(x=>x.element),captain:w.picks.find(x=>x.is_captain)?.element??null});
 }
 }));
 if(!picks.length)return null;
 const data=summariseElite(event,picks);
 await db.set(key,data,{ex:21600});return data;
});

// Stratify across the first 1000 ranks. Compare only published permanent squads.
export const firstThousand=cache(async function firstThousand(event:number){
 const db=getRedis();if(!db||event<1||process.env.VERCEL_ENV!=="production")return null;
 const key="top1k26:"+event;
 const cached=await db.get<ElitePick[]>(key);if(cached)return cached;
 if(!await db.set(key+":lock",1,{nx:true,ex:120}))return null;
 const picks:ElitePick[]=[],seen=new Set<number>();
 await Promise.all([0,1,2,3,4].map(async b=>{
 const table=await getLeagueStandings(314,1+b*4+event%4).catch(()=>null);
 for(const x of (table?.standings.results??[]).slice(0,4)){
 if(x.rank<1||x.rank>1000||seen.has(x.entry))continue;
 seen.add(x.entry);
 const w=await getEntryPicks(x.entry,event).catch(()=>null);
 if(!w||w.active_chip==="freehit"||w.picks.length!==15)continue;
 picks.push({picks:w.picks.map(p=>p.element),captain:w.picks.find(p=>p.is_captain)?.element??null});
 }
 }));
 if(picks.length)await db.set(key,picks,{ex:21600});
 return picks;
});
