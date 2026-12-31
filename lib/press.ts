import {getRedis} from "./kv";
import type {EditorialFinding} from "./externalresearch";
import type {ScoredPlayer} from "./recommend";

const clean=(s:string)=>s.replace(/<[^>]*>/g," ").replace(/&#(?:8217|039);|&apos;/g,"'").replace(/&amp;/g,"&").replace(/&[^; ]{1,10};/g," ").replace(/\s+/g," ").trim();
const normal=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ");
type Signal={name:string;status:string;source:string;url:string;at:string;context:string};
export function extractPress(html:string,article:EditorialFinding,players:ScoredPlayer[]){
 const found:Signal[]=[];
 const text=html.split(/<section[^>]*id=["']comments|<div[^>]*id=["']comments/i)[0].replace(/<(script|style|nav)\b[^>]*>[\s\S]*?<\/\1>/gi,"");
 const paras=Array.from(text.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi),m=>clean(m[1])).filter(p=>p.length>28).slice(0,160);
 for(const p of players){
   const names=[p.element.web_name,p.element.second_name].filter(Boolean).map(normal).filter(n=>n.length>=4);
   for(const sentence of paras){
     if(!names.some(n=>(" "+normal(sentence)+" ").includes(" "+n+" ")))continue;
     const status=/ruled out|will miss|will not play|won't play|not available|unavailable|suspended/i.test(sentence)?"Possível baixa"
       :/doubt|assess|late test|wait and see|not sure|struggl|injur|fitness|knock/i.test(sentence)?"Disponibilidade por confirmar"
       :/rotation|rotate|minutes|rested|start|bench/i.test(sentence)?"Atenção aos minutos"
       :/back in training|available|recovered|fit again/i.test(sentence)?"Possível regresso":null;
     if(!status)continue;
     found.push({name:p.element.web_name,status,source:article.source,url:article.url,at:article.publishedAt,context:sentence.slice(0,440)});
     break;
   }
 }
 return found;
}
async function read(article:EditorialFinding){
 const url=new URL(article.url);
 if(url.origin!=="https://www.fantasyfootballscout.co.uk"||!/^\/20\d\d\/\d\d\/\d\d\//.test(url.pathname))return "";
 const r=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(6000),next:{revalidate:1800}});
 if(!r.ok||!r.headers.get("content-type")?.includes("text/html")||Number(r.headers.get("content-length"))>1800000)return "";
 return (await r.text()).slice(0,1800000);
}
export async function press(articles:EditorialFinding[],players:ScoredPlayer[],now:number){
 const db=getRedis();
 if(!db)return [];
 const relevant=articles.filter(a=>now-Date.parse(a.publishedAt)<72*3600000&&now>=Date.parse(a.publishedAt)&&
  /team news|injur|press conference|fitness|fpl notes|live updates|early team/i.test(a.title)&&a.source==="Fantasy Football Scout")
  .sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).slice(0,5);
 const reports=await Promise.all(relevant.map(async a=>{
   const key="fpl:press:v1:"+a.url;
   try{
    const cached=await db.get<Signal[]>(key);
    if(cached)return cached;
    const html=await read(a);
    const results=html?extractPress(html,a,players):[];
    await db.set(key,results,{ex:html?1800:600});
    return results;
   }catch{return []}
 }));
 return reports.flat();
}
