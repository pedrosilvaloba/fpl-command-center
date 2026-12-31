import {getRedis} from "./kv";
import type {EditorialFinding} from "./externalresearch";
import type {ScoredPlayer} from "./recommend";

const clean=(s:string)=>s.replace(/<[^>]*>/g," ").replace(/&#(?:8217|039);|&apos;/g,"'").replace(/&amp;/g,"&").replace(/&[^; ]{1,10};/g," ").replace(/\s+/g," ").trim();
const normal=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ");
type Signal={id?:number;club?:string;name:string;status:string;source:string;url:string;at:string;context:string};
export function extractPress(html:string,article:EditorialFinding,players:ScoredPlayer[]){
 const found:Signal[]=[];
 const namesSeen=new Map<string,number>();
 for(const p of players)for(const n of new Set([p.element.web_name,p.element.second_name].filter(Boolean).map(normal)))namesSeen.set(n,(namesSeen.get(n)??0)+1);
 const text=html.split(/<section[^>]*id=["']comments|<div[^>]*id=["']comments/i)[0].replace(/<(script|style|nav)\b[^>]*>[\s\S]*?<\/\1>/gi,"");
 const paras=Array.from(text.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi),m=>clean(m[1])).filter(p=>p.length>28).slice(0,260);
 for(const p of players){
   const names=[p.element.web_name,p.element.second_name].filter(Boolean).map(normal).filter(n=>n.length>=4&&namesSeen.get(n)===1);
   const full=normal([p.element.first_name,p.element.second_name].join(" "));if(full.length>7)names.push(full);
   const paragraphs=paras.flatMap(v=>v.split(/[.!?;]|,?\s+(?:but|while|whereas|however|and|although|whilst)\s+|,\s+/i)).map((sentence,index)=>({sentence,index})).sort((a,b)=>
     Number(/rotation|press conference|manager|said|explained/i.test(b.sentence))-Number(/rotation|press conference|manager|said|explained/i.test(a.sentence)));
   for(const {sentence} of paragraphs){
     if(!names.some(n=>(" "+normal(sentence)+" ").includes(" "+n+" ")))continue;
     if(/not ruled out|no injury|no longer suspended|not injured|not expected to miss/i.test(sentence))continue;
     const role=/playing (?:as |at )?(?:a |an )?(?:wing.back|full.back|central striker|right.back|left.back|number (?:ten|10|nine|9)|centre.forward|false nine)|moved (?:into midfield|further forward|to the wing)|taking (?:corners|penalties)|on penalty duty/i.test(sentence);
     const status=/ruled out|will miss|will not play|won't play|not available|unavailable|suspended/i.test(sentence)?"Possível baixa"
       :/doubt|assess|late test|wait and see|not sure|struggl|injur|fitness|knock/i.test(sentence)?"Disponibilidade por confirmar"
       :/rotation|rotate|minutes|rested|start|bench/i.test(sentence)?"Atenção aos minutos"
       :/back in training|available|recovered|fit again/i.test(sentence)?"Possível regresso":role?"Indício de alteração de função · confirmar na fonte":null;
     if(!status&&!/press conference|manager|confirmed|coach|said|explained|training|available|squad|selection/i.test(sentence))continue;
     const para=paras.find(v=>v.includes(sentence));
     const ix=para?paras.indexOf(para):-1;
     const attribution=ix>0&&/said|manager|coach|conference|asked|speaking|confirmed/i.test(paras[ix-1])?paras[ix-1].slice(-180):"";
     const context=[attribution,para?.slice(Math.max(0,para.indexOf(sentence)-100),para.indexOf(sentence)+360),ix>=0&&/said|asked|confirmed|explained/i.test(para??"")?paras[ix+1]?.slice(0,190):""].filter(Boolean).join(" ");
     found.push({id:p.element.id,club:p.team?.short_name,name:p.element.web_name,status:status??"Declaração a interpretar",source:article.source,url:article.url,at:article.publishedAt,context:(context||sentence).trim().slice(0,720)});
     if(found.filter(x=>x.id===p.element.id).length>=2)break;
   }
 }
 return found;
}
async function read(article:EditorialFinding){
 const url=new URL(article.url);
 const origins=["https://www.fantasyfootballscout.co.uk","https://www.bbc.com","https://www.bbc.co.uk","https://www.theguardian.com","https://www.skysports.com","https://www.independent.co.uk"];
 if(!origins.includes(url.origin)||url.username||url.password||!/^\/(20\d\d|sport|football|news)\//.test(url.pathname))return "";
 const request=(u:URL)=>fetch(u,{redirect:"manual",signal:AbortSignal.timeout(5000),cache:"no-store"});
 let r=await request(url);
 if(r.status>=300&&r.status<400&&r.headers.get("location")){
   const dest=new URL(r.headers.get("location")!,url);
   if(dest.origin!==url.origin||dest.pathname.replace(/\/$/,"")!==url.pathname.replace(/\/$/,""))return "";
   r=await request(dest);
 }
 if(!r.ok||!r.headers.get("content-type")?.includes("text/html")||Number(r.headers.get("content-length"))>1800000)return "";
 return (await r.text()).slice(0,1800000);
}
export async function press(articles:EditorialFinding[],players:ScoredPlayer[],now:number){
 const db=getRedis();
 if(!db)return [];
 const relevant=articles.filter(a=>now-Date.parse(a.publishedAt)<72*3600000&&now>=Date.parse(a.publishedAt)&&
  /team news|injur|press conference|fitness|fpl notes|live updates|early team|champions league|europa league|fa cup|carabao|rotation|suspended|team update|predicted|line.up|starting xi|team previews|pressers|manager update/i.test(a.title))
  .sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).slice(0,18);
 const reports=await Promise.all(relevant.map(async a=>{
   const key="fpl:press:v9:"+a.url;
   try{
    const cached=await db.get<Signal[]>(key);
    if(cached)return cached;
    const html=await read(a).catch(()=>"");
    const results=html?extractPress(html,a,players):[];
    for(const p of players){
      const name=p.element.web_name;
      if(name.length<5||results.some(r=>r.name===name)||!(" "+normal(a.title)+" ").includes(" "+normal(name)+" "))continue;
      results.push({id:p.element.id,club:p.team?.short_name,name,status:"Referência no título · verificar contexto",source:a.source,url:a.url,at:a.publishedAt,context:"Só título, sem confirmação individual: "+a.title});
    }
    await db.set(key,results,{ex:html?1800:600});
    return results;
   }catch{return []}
 }));
 return reports.flat();
}
