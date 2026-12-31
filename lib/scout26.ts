import type {FplFixture,FplTeam,FplElement} from "./types";
import type {ScoredPlayer as P} from "./recommend";
import {getRedis} from "./kv";
import {getEventLive} from "./fpl-client";
import {min,rnd,xp} from "./strategy26";
const urls=["https://www.fantasyfootballscout.co.uk/team-news","https://www.rotowire.com/soccer/lineups.php"];
const plain=(s:string)=>s.replace(/<[^>]+>/g," ").replace(/&#(?:39|039|8217);|&apos;/g,"'").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
const norm=(s:string)=>plain(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
type Vote={source:string;url:string;team:number;ids:number[];notes:Record<number,string>;at:number};
type Pool={element:FplElement;team:FplTeam}[];
const aliases:Record<string,string[]>={HUL:["Hull"],IPS:["Ipswich"],COV:["Coventry"],AVL:["Aston Villa","AV","AST"],CRY:["Palace","CP"],SUN:["Sunderland"],MUN:["Man Utd","Manchester United"],MCI:["Man City","Manchester City"],TOT:["Tottenham Hotspur","Spurs"],WOL:["Wolverhampton Wanderers"],NFO:["Nottingham Forest","Nottm Forest"],BHA:["Brighton and Hove Albion","Brighton & Hove Albion"],WHU:["West Ham United"],NEW:["Newcastle United"],BOU:["AFC Bournemouth"],LEE:["Leeds United"]};
export function parseXI(html:string,index:number,pool:Pool,fx:FplFixture[],at:number){
 const rows:Vote[]=[];
 const teams=[...new Map(pool.map(p=>[p.team.id,p.team])).values()];
 const names=(t:FplTeam)=>[t.name,t.short_name,...aliases[t.short_name]??[]].map(norm);
 const blocks=index?html.split(/class="lineup is-soccer[^"]*"/i).slice(1):html.split(/class="team-news-item[^"]*"/i).slice(1);
 for(const block of blocks){
 const chunks=index?block.split(/<ul[^>]*class="lineup__list[^"]*"[^>]*>/i).slice(1,3):[block];
 const clubs=Array.from(block.matchAll(/class="lineup__abbr[^"]*"[^>]*>([^<]+)/gi),x=>norm(x[1]));
 for(const [side,chunk] of chunks.entries()){
 const text=plain(chunk);
 const codeHint=block.match(/data-team-code="([a-z]+)"/i)?.[1]?.toUpperCase();
 const club=index?teams.find(t=>names(t).includes(clubs[side])):teams.find(t=>t.short_name===codeHint||names(t).includes(norm(block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1]??"")));
 if(!club)continue;
 const games=fx.filter(f=>[f.team_h,f.team_a].includes(club.id));
 if(games.length!==1)continue;
 const game=games[0],opp=teams.find(t=>t.id===(game.team_h===club.id?game.team_a:game.team_h));
 if(!opp||!game.kickoff_time||Date.parse(game.kickoff_time)<=at)continue;
 if(index?!names(opp).includes(clubs[1-side]):!names(opp).includes(norm(text.match(/Next Match\s*:?\s*(.*?)\s*\([HA]\)/i)?.[1]??"")))continue;
 if(index&&((side===0)!==(game.team_h===club.id)))continue;
 if(!index&&text.match(/Next Match[^()]*\(([HA])\)/i)?.[1]!== (game.team_h===club.id?"H":"A"))continue;
 const roster=pool.filter(x=>x.team.id===club.id).map(x=>x.element);
 const lineup=index?chunk.split(/lineup__title|<\/ul>/i)[0]:chunk;
 const labels=index?Array.from(lineup.matchAll(/<a[^>]*title="([^"]+)"[^>]*\/soccer\/player\//gi),m=>m[1]):Array.from(lineup.matchAll(/class="player-name[^"]*"[^>]*>([^<]+)/gi),m=>m[1]);
 if(labels.length!==11)continue;
 const codes=index?[]:Array.from(lineup.matchAll(/photos\/players\/110x140\/(\d+)\.png/g),m=>+m[1]);
 const ids=labels.map((n,j)=>{
 const code=codes.length===11&&roster.find(e=>(e as FplElement&{code?:number}).code===codes[j]);
 if(code)return code.id;
 const matches=roster.filter(e=>[e.web_name,e.second_name,e.first_name+e.second_name].map(norm).includes(norm(n)));
 if(matches.length===1)return matches[0].id;
 const surname=roster.filter(e=>norm(e.second_name).length>=4&&norm(n).endsWith(norm(e.second_name)));
 return surname.length===1?surname[0].id:0;
 });
 if(ids.includes(0)||new Set(ids).size!==11||rows.some(r=>r.team===club.id))continue;
 const notes:Record<number,string>={};
 if(!index){
 const paragraphs=Array.from(chunk.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi),x=>plain(x[1])).filter(x=>x.length>40);
 for(const e of roster){
 const n=norm(e.web_name);
 if(n.length<4||roster.filter(x=>norm(x.web_name)===n).length!==1)continue;
 const sentence=paragraphs.flatMap(s=>s.split(/(?<=[.!?])\s+/)).filter(s=>norm(s).includes(n)).slice(0,2).join(" ");
 if(sentence)notes[e.id]=sentence.slice(0,460);
 }}
 rows.push({team:club.id,ids,notes,at,url:urls[index],source:index?"RotoWire":"FFScout"});
 }}
 return rows;
}
export async function collect(pool:Pool,fx:FplFixture[],deadline:string,now:number){
 const db=getRedis(),end=Date.parse(deadline);
 if(!db||!(now<end))return [];
 const key="xi26:"+deadline;
 const old=await db.get<Vote[]>(key);
 const ttl=end-now<7200000?600000:3600000;
 if(old?.length&&now-old[0].at<ttl)return old;
 if(!await db.set(key+":fetch",1,{nx:true,ex:90}))return old?.filter(x=>now-x.at<ttl*2)??[];
 const rows=(await Promise.all(urls.map(async(url,n)=>{
 try{
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(6200)});
 if(!r.ok||new URL(r.url).origin!==new URL(url).origin)return [];
 return parseXI((await r.text()).slice(0,1500000),n,pool,fx,now);
 }catch{return []}
 }))).flat();
 if(rows.length&&Date.now()<end){
   await db.set(key+":first",rows,{nx:true,ex:31536000});
   await db.set(key,rows,{ex:31536000});
 }
 return rows;
}
export async function learn(events:{id:number;deadline_time:string;finished:boolean}[]){
 const db=getRedis();if(!db)return [];
 return (await Promise.all(events.filter(e=>e.finished).slice(-8).map(async e=>{
 const k="xi26:"+e.deadline_time;
 const cached=await db.get<{source:string;n:number;correct:number}[]>(k+":scores");
 if(cached)return cached;
 const votes=await db.get<Vote[]>(k);if(!votes?.length)return [];
 const live=await getEventLive(e.id);
 const starts=new Map(live.elements.map(x=>[x.id,(x.stats as {starts?:number}).starts]));
 const result=urls.map(url=>{
 const rows=votes.filter(v=>v.url===url&&v.at<Date.parse(e.deadline_time));
 const ids=rows.flatMap(v=>v.ids).filter(x=>starts.get(x)!=null);
 return {source:rows[0]?.source??"",n:ids.length,correct:ids.filter(x=>Number(starts.get(x))>0).length};
 }).filter(x=>x.n);
 if(result.length)await db.set(k+":scores",result,{ex:31536000});
 return result;
 }))).flat();
}
export function assess(p:P,votes:Vote[],scores:Awaited<ReturnType<typeof learn>>,starts:(number|null)[]=[]){
 const e=p.element;
 const signals=votes.filter(v=>v.team===e.team).map(v=>{
 const hist=scores.filter(s=>s.source===v.source);
 const rate=(hist.reduce((n,x)=>n+x.correct,0)+40)/(hist.reduce((n,x)=>n+x.n,0)+50);
 return {source:v.source,xi:v.ids.includes(e.id),notes:v.notes[e.id],reliability:rnd(rate),url:v.url};
 });
 const initial=p.pStart??Math.min(p.pPlay,min(p)/82);
 const recent=starts.slice(-5).filter((x):x is number=>x===1||x===0);
 const prior=recent.length>=3?Math.min(p.pPlay,(8*initial+recent.reduce((a,x)=>a+x,0))/(8+recent.length)):initial;
 const conflict=new Set(signals.map(s=>s.xi)).size>1;
 const weight=signals.reduce((n,x)=>n+x.reliability,0);
 const share=weight?signals.reduce((n,x)=>n+(x.xi?x.reliability:0),0)/weight:prior;
 const blocked=e.chance_of_playing_next_round===0||!p.pPlay;
 const blend=conflict?.08:signals.length>=2?.38:.18;
 const start=blocked?0:Math.min(p.pPlay,Math.max(0,prior+(share-prior)*blend));
 const minutes=blocked?0:Math.max(0,Math.min(90,min(p)+65*(start-initial)));
 const role=p.contextForm?.role;
 const shift=role?.trend.startsWith("Mais ")?0.035:role?.trend.startsWith("Menor ")?-.035:0;
 const next=blocked?0:rnd(xp(p)*(1+shift)*Math.min(1.2,Math.max(.55,(minutes+15)/(min(p)+15))));
 return {signals,conflict,starts,prior:rnd(prior),start:rnd(start),minutes:Math.round(minutes),next,shift};
}
