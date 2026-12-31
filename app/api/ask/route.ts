import {NextRequest,NextResponse} from "next/server";
import {getRedis} from "@/lib/kv";
import {Busy,askProvider} from "@/lib/askProvider";
import {unlockReview} from "@/lib/liveReview";
import {askCookie,authenticated,configured,enroll,hash,lifetime,limit,nonce,stateKey,validCode} from "@/lib/askSession";
import {readSource,readySource} from "@/lib/askSnapshot";
import {consult} from "@/lib/askCoach";
import type {Turn} from "@/lib/askContext";
import type {AskAnswer} from "@/lib/askTypes";

export const runtime="nodejs";
export const maxDuration=120;
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{
 "Cache-Control":"private, no-store, max-age=0","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"
}});
function access(value:string){
 const res=reply({ok:true});
 res.cookies.set(askCookie,value,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:value?lifetime:0});
 return res;
}
const fail=(error:string,status=400)=>reply({error},status);
const stale=()=>fail("A informação do plantel expirou. Atualiza a página antes de perguntar.",409);
const missing=()=>fail("A conversa está temporariamente indisponível. O plano semanal continua disponível.",503);
async function readBody(req:NextRequest){
 const reader=req.body?.getReader();
 if(!reader||Number(req.headers.get("content-length"))>5000)return;
 const pieces:Uint8Array[]=[];let size=0;
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  size+=value.length;
  if(size>5000){await reader.cancel();return;}
  pieces.push(value);
 }
 const parsed=JSON.parse(Buffer.concat(pieces).toString("utf8"));
 return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:undefined;
}

export async function POST(req:NextRequest){
 try{
  if(process.env.VERCEL_ENV!=="production")return missing();
  const origin=req.headers.get("origin"),site=req.headers.get("sec-fetch-site");
  if(!origin||origin!=="https://"+req.headers.get("host")||(site&&site!=="same-origin"))return fail("Abre a aplicação para fazeres perguntas.",403);
  if(req.headers.get("content-type")?.split(";")[0].trim()!=="application/json")return fail("Formato inválido.",415);
  const body=await readBody(req).catch(()=>null);
  if(!body)return fail("Pedido inválido.");
  const db=getRedis();
  if(!db||!configured()||!process.env.OPENAI_API_KEY)return missing();
  const token=req.cookies.get(askCookie)?.value;
  if(body.logout===true){
    if(token&&/^[a-f0-9]{48}$/.test(token))await db.del(stateKey(token));
    return access("");
  }
  if(typeof body.code==="string"){
    const ip=(req.headers.get("x-vercel-forwarded-for")??req.headers.get("x-forwarded-for")??"unknown").split(",")[0].trim();
    if(!await limit("unlock:"+hash(ip),8,600))return fail("Muitas tentativas. Tenta novamente dentro de dez minutos.",429);
    if(!validCode(body.code))return fail("O código não está correto. Confirma os 16 caracteres.",403);
    return access(await enroll());
  }
  if(!token||!await authenticated(token))return fail("Desbloqueia a conversa neste dispositivo.",401);
  const {snapshot,question,selected,allowHit,thread}=body;
  if(typeof snapshot!=="string"||typeof question!=="string"||!question.trim()||question.length>600||
     !Array.isArray(selected)||selected.length>4||selected.some(x=>!Number.isSafeInteger(x))||
     typeof allowHit!=="boolean"||thread!==undefined&&(typeof thread!=="string"||!/^[a-f0-9]{48}$/.test(thread)))
    return fail("Confirma a pergunta e seleciona no máximo quatro jogadores.");
  if(/\bsk-[a-zA-Z0-9_-]{18,}|bearer\s+\S{12}/i.test(question)||validCode(question))
    return fail("Não incluas códigos de acesso ou chaves na pergunta.");
  const scope="fpl:ask:v1:"+hash(token)+":"+snapshot+":";
  const requestId=hash(JSON.stringify([thread??"",question.trim(),selected,allowHit]));
  const cached=scope+"reply:"+requestId;
  const source=await readSource(snapshot);
  if(!source)return stale();
  if(selected.some(k=>!source.pool.some(p=>p.element.id===k)))return fail("Confirma os jogadores.");
  const previous=await db.get<AskAnswer>(cached);
  if(previous)return reply(previous);
  const lock=scope+"busy",owner=nonce();
  if(!await db.set(lock,owner,{nx:true,ex:118}))return fail("Já há uma pergunta em análise. Tenta novamente daqui a pouco.",429);
  try{
   const already=await db.get<AskAnswer>(cached);if(already)return reply(already);
   const archive=thread?await db.get<Turn[]>(scope+"memory:"+thread):[];
   if(!archive)return stale();
   if(!await limit("device:"+hash(token),10,60))return fail("Demasiadas perguntas seguidas. Tenta daqui a um minuto.",429);
   const call=askProvider(source);
   const nowThread=nonce();
   const {answer,turn}=await consult(source,{thread:nowThread,question:question.trim(),selected,allowHit},archive,call);
   if(!readySource(source,Date.now()))return stale();
   const ttl=Math.min(2700,Math.floor((Date.parse(source.deadline)-Date.now())/1000));
   if(ttl<1)return stale();
   await db.set(scope+"memory:"+nowThread,turn?[...archive,turn].slice(-4):archive,{ex:ttl});
   await db.set(cached,answer,{ex:Math.min(ttl,300)});
   return reply(answer);
  }finally{await db.eval(unlockReview,[lock],[owner]).catch(()=>null);}
 }catch(e){
   if(e instanceof Busy)return fail("A IA atingiu um limite do serviço. Tenta novamente mais tarde.",429);
   return fail("A IA não conseguiu validar a resposta. A equipa ficou inalterada. Tenta novamente.",503);
 }
}
