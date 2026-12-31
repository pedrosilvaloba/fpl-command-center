import {getRedis} from "./kv";
import {getBootstrap} from "./fpl-client";
import {extractPress} from "./press";
import type {ScoredPlayer as P} from "./recommend";
const articles=[
 [
  "08/20/fpl-gameweek-1-team-news-thursdays-live-injury-updates",
  "08/21/fpl-gameweek-1-team-news-fridays-live-injury-updates-2"
 ],
 [
  "08/27/fpl-gameweek-2-team-news-thursdays-live-injury-updates-2",
  "08/28/fpl-gameweek-2-team-news-fridays-live-injury-updates-3"
 ],
 [
  "09/04/fpl-gameweek-3-team-news-fridays-live-injury-updates-3",
  "09/03/fpl-gameweek-3-team-news-thursdays-live-injury-updates-2"
 ],
 [
  "09/10/fpl-gameweek-4-team-news-thursdays-live-injury-updates-2",
  "09/11/fpl-gameweek-4-team-news-fridays-live-injury-updates-4"
 ],
 [
  "09/17/fpl-gameweek-5-team-news-thurs-live-injury-updates-pedro-latest",
  "09/18/fpl-gameweek-5-team-news-fridays-live-injury-updates-3"
 ],
 [
  "10/08/fpl-gameweek-6-team-news-thursdays-live-injury-updates-2",
  "10/09/fpl-gameweek-6-team-news-fridays-live-injury-updates-3"
 ],
 [
  "10/15/fpl-gameweek-7-team-news-thursdays-live-injury-updates-3",
  "10/16/fpl-gameweek-7-team-news-fridays-live-injury-updates-4"
 ],
 [
  "10/21/fpl-gameweek-8-team-news-weds-injury-updates-gibbs-white-latest",
  "10/22/fpl-gameweek-8-team-news-thursdays-live-injury-updates",
  "10/23/fpl-gameweek-8-team-news-fridays-live-injury-updates-3"
 ],
 [
  "10/29/fpl-gameweek-9-team-news-thursdays-live-injury-updates-2",
  "10/30/fpl-gameweek-9-team-news-fridays-live-injury-updates-3"
 ],
 [
  "11/04/fpl-gameweek-10-team-news-weds-injury-updates-thomas-latest",
  "11/05/fpl-gameweek-10-team-news-thursdays-live-injury-updates-2",
  "11/06/fpl-gameweek-10-team-news-fridays-live-injury-updates-3"
 ],
 [
  "11/19/fpl-gameweek-11-team-news-thursdays-live-injury-updates-3",
  "11/20/fpl-gameweek-11-team-news-fridays-live-injury-updates-4"
 ],
 [
  "11/25/fpl-gameweek-12-team-news-weds-injury-updates",
  "11/26/fpl-gameweek-12-team-news-thursdays-live-injury-updates-2",
  "11/27/fpl-gameweek-12-team-news-fridays-live-injury-updates-raya-latest"
 ],
 [
  "11/30/fpl-gameweek-13-team-news-mondays-live-injury-updates"
 ],
 [
  "12/03/fpl-gameweek-14-team-news-thursdays-live-injury-updates",
  "12/04/fpl-gameweek-14-team-news-fridays-live-injury-updates-2"
 ],
 [
  "12/11/fpl-gameweek-15-team-news-fridays-live-injury-updates-2",
  "12/10/fpl-gameweek-15-team-news-thursdays-live-injury-updates-2"
 ],
 [
  "12/17/fpl-gameweek-16-team-news-thursdays-live-injury-updates-2",
  "12/18/fpl-gameweek-16-team-news-fridays-live-injury-updates-3"
 ],
 [
  "12/23/fpl-gameweek-17-team-news-wednesdays-live-injury-updates",
  "12/24/fpl-gameweek-17-team-news-xmas-eves-live-injury-updates"
 ],
 [
  "12/28/fpl-gameweek-18-team-news-mondays-live-injury-updates",
  "12/29/fpl-gameweek-18-team-news-tuesdays-live-injury-updates"
 ]
];
export const pressKey=(g:number)=>"press:history:26:v2:"+g;
type Item={url:string;published:number;modified:number;signals:{id:number;status:string;context:string}[]};
export async function collectPast(){
 const db=getRedis()!,b=await getBootstrap();
 const pool=b.elements.map(element=>({element,team:b.teams.find(x=>x.id===element.team)!})) as P[];
 for(const [j,paths] of articles.entries()){
 const key=pressKey(j+1),deadline=Date.parse(b.events[j].deadline_time);
 if(await db.exists(key))continue;
 const evidence=await Promise.all(paths.map(async path=>{
 try{
 const url="https://www.fantasyfootballscout.co.uk/2026/"+path;
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!r.ok||r.url.replace(/\/$/,"")!==url)return null;
 const html=(await r.text()).slice(0,1800000);
 const stamps=[...html.matchAll(/(?:article:(?:modified|published)_time["']\s+content=["']|date(?:Published|Modified)"\s*:\s*")([^"']+)/gi)].map(x=>Date.parse(x[1])).filter(Number.isFinite);
 const modified=Math.max(...stamps),published=Math.min(...stamps);
 if(!stamps.length||!/(article:modified_time|dateModified)/i.test(html)||modified>=deadline||deadline-published>5*86400000||published>modified){
 await db.set(key+":"+path,{stamps,reason:"date"},{ex:3600});return null;
 }
 const body=html.split(/<article\b/i)[1]?.split(/<\/article>/i)[0]??html.split(/<\/article>/i)[0];
 const signals=extractPress(body,{source:"FFScout",title:path,url,publishedAt:new Date(published).toISOString(),subject:"team-news"},pool)
 .filter(s=>s.id).map(s=>({id:s.id!,status:s.status,context:s.context.slice(0,420)}));
 return {url,published,modified,signals};
 }catch{return null}
 }));
 const ready=evidence.filter((e):e is Item=>!!e&&e.signals.length>0);
 if(ready.length)await db.set(key,ready,{ex:86400});
 await db.set("press:history:progress",j+1);
 }
}
export async function historicalPress(g:number,deadline:string){
 const rows=await getRedis()!.get<Item[]>(pressKey(g));
 if(!rows?.length||rows.some(x=>x.modified>=Date.parse(deadline)))throw Error("falta imprensa J"+g);
 return rows;
}
export async function coverage(){
 const db=getRedis()!;
 const groups=await db.mget<(Item[]|null)[]>(...articles.map((_,j)=>pressKey(j+1)));
 return groups.map((r,j)=>({g:j+1,n:r?.length??0,e:r?.reduce((s,x)=>s+x.signals.length,0)??0,last:r?.map(x=>new Date(x.modified).toISOString())}));
}
