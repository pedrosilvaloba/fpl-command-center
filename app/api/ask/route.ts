import {directCookie,directKey,directScope,isQuestionAction,openDirect,verifyDirect} from "@/lib/askDirect";
import {NextRequest,NextResponse} from "next/server";
import {getRedis} from "@/lib/kv";
import {Busy,askProvider} from "@/lib/askProvider";
import {unlockReview} from "@/lib/liveReview";
import {askCookie,authenticated,configured,deviceSession,enroll,hash,lifetime,limit,nonce,stateKey,validCode} from "@/lib/askSession";
import {issueInvite,pairSeconds,transferSeconds,redeemInvite} from "@/lib/askInvite";
import {approve,claim,connectDevice,pendingCookie,cookieSeconds,requests,waiting} from "@/lib/askDevice";
import {carry,lastKey,receive,receiveActive,resume,saveLast,scopeFor} from "@/lib/askResume";
import {freshAsk,readSource,readySource} from "@/lib/askSnapshot";
import {consult} from "@/lib/askCoach";
import type {Turn} from "@/lib/askContext";
import type {AskAnswer} from "@/lib/askTypes";

export const runtime="nodejs";
export const maxDuration=120;
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{
 "Cache-Control":"private, no-store, max-age=0","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"
}});
function access(value:string,activated=false){
 const res=reply(activated?{ok:true,active:true,activated:true}:{ok:true});
 res.cookies.set(pendingCookie,"",{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:0});
 res.cookies.set(askCookie,value,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:value?lifetime:0});
 return res;
}
const fail=(error:string,status=400)=>reply({error},status);
const stale=()=>fail("A informação do plantel expirou. Atualiza a página antes de perguntar.",409);
const missing=()=>fail("A conversa está temporariamente indisponível. O plano semanal continua disponível.",503);
const probeCookie=askCookie+"-probe";

// A link preview must never consume an invitation. No app scripts, analytics
// or external requests run here. The fragment is cleared before any POST.
export function GET(){
 const n=nonce();
 return new Response(`<!doctype html><html lang="pt-PT"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Conversa privada · FPL Command Center</title>
<style nonce="${n}">body{font:1rem/1.5 system-ui;color:#162338;background:#f4f7f8;margin:0}
main{max-width:28rem;margin:10vh auto;padding:1.5rem}h1{font-size:1.6rem;line-height:1.2}
button{font:inherit;font-weight:bold;padding:.8rem 1rem;border:none;border-radius:.75rem;color:white;background:#09634b;cursor:pointer}
a{color:#09634b}</style></head>
<body><main><b>FPL Command Center</b><h1>Pergunta à IA</h1>
<p id="status" role="status">A abrir a tua conversa…</p>
<button id="retry" hidden>Voltar a tentar</button>
<p><a href="/?view=hoje#perguntar">Abrir a app</a></p></main>
<script nonce="${n}">
(() => {
  const fragment = location.hash;
  history.replaceState(null, "", "/api/ask");
  const message = document.getElementById("status");
  const button = document.getElementById("retry");
  const request = async body => {
    const res = await fetch("/api/ask", {method:"POST", headers:{"Content-Type":"application/json"},
      cache:"no-store", credentials:"same-origin", redirect:"error", body:JSON.stringify(body)});
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  };
  let running=false;
  async function enter(){
    if(running || document.visibilityState!=="visible" || document.prerendering)return;
    running=true;
    button.hidden=true;
    message.textContent="A abrir a tua conversa…";
    try {
      if ((await request({session:true})).active) {
        if (/^#ativar=[a-f0-9]{64}$/.test(fragment)) {
          await request({invite:fragment.slice(8),continueHere:true});
        }
      } else {
        if (!/^#ativar=[a-f0-9]{64}$/.test(fragment)) throw new Error("Abre a tua ligação privada neste dispositivo para entrar.");
        await request({probe:true});
        await request({invite:fragment.slice(8),probe:true});
        if (!(await request({session:true})).active) throw new Error("O navegador não guardou a sessão. Permite cookies para esta app.");
      }
      location.replace("/?view=hoje#perguntar");
    } catch (e) {
      message.textContent = e instanceof Error && !(e instanceof TypeError) && e.message || "Não consegui ligar à app. Tenta novamente.";
      running=false;
      button.hidden=false;
    }
  }
  document.addEventListener("visibilitychange",enter);
  document.addEventListener("prerenderingchange",enter);
  button.onclick=enter;
  enter();
})();
</script></body></html>`,{headers:{
   "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0",
   "Content-Security-Policy":`default-src 'none'; script-src 'nonce-${n}'; style-src 'nonce-${n}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
   "Referrer-Policy":"same-origin","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"
 }});
}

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
  const owner=req.cookies.get(askCookie)?.value;
  const reader=req.headers.get("x-fpl-reader")||req.cookies.get(directCookie)?.value;
  const ip=(req.headers.get("x-vercel-forwarded-for")??req.headers.get("x-forwarded-for")??"unknown").split(",")[0].trim();
  if(body.direct===true){
    if(!await limit("entry:"+hash(ip),24,600))return fail("Aguarda um momento antes de voltar a entrar.",429);
    const id=await openDirect(db,req.headers.get("x-fpl-address")??"");
    if(!id)return fail("O endereço privado da app deixou de ser válido.",403);
    const res=reply({reader:id});
    res.cookies.set(directCookie,id,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:lifetime});
    return res;
  }
  if(body.logout===true){
    if(owner&&/^[a-f0-9]{48}$/.test(owner))await db.del(stateKey(owner),lastKey(owner));
    for(const id of new Set([reader,req.cookies.get(directCookie)?.value])){
      if(id&&/^[a-f0-9]{48}$/.test(id))await db.del(directKey(id),lastKey(directScope(id)));
    }
    const res=access("");
    res.cookies.set(directCookie,"",{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:0});
    return res;
  }
  if(body.session===true||body.claim===true||body.connect===true){
    if(await authenticated(owner))return reply({active:true});
    if(await verifyDirect(db,reader))return reply({active:true,direct:true});
    const secret=req.cookies.get(pendingCookie)?.value;
    if(secret){
      // An approved device can be recovered after Safari or the PWA has
      // suspended, reloaded or discarded the page, without a second request.
      const next=await claim(db,secret);
      if(next)return access(next,true);
      const pending=await waiting(db,secret);
      if(pending)return reply({active:false,pending,...pending});
    }
    if(body.connect!==true)return reply({active:false});
  }
  if(body.connect===true){
    if(!await limit("connect:"+hash(ip),5,300)||!await limit("connect-all",20,300))
      return fail("Há vários pedidos de ligação. Tenta novamente dentro de cinco minutos.",429);
    const pending=await connectDevice(db);
    const res=reply({phrase:pending.phrase,until:pending.until});
    res.cookies.set(pendingCookie,pending.secret,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:cookieSeconds});
    return res;
  }
  // Verify cookie storage before consuming a one-use link. This cookie never
  // authenticates the visitor. Older clients still use the original endpoint.
  if(body.probe===true&&typeof body.invite!=="string"&&typeof body.code!=="string"){
    const res=reply({ok:true});
    res.cookies.set(probeCookie,nonce(),{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:120});
    return res;
  }
  if(typeof body.invite==="string"||typeof body.code==="string"){
    if(body.probe===true&&!/^[a-f0-9]{48}$/.test(req.cookies.get(probeCookie)?.value??""))
      return fail("Este navegador não guardou a sessão de teste. Permite cookies ou usa outro navegador. A ligação não foi utilizada.",403);
    if(!await limit("unlock:"+hash(ip),8,600))return fail("Muitas tentativas. Tenta novamente dentro de dez minutos.",429);
    if(typeof body.invite==="string"){
      if(owner&&await authenticated(owner)){
        if(body.continueHere===true)await receiveActive(db,body.invite,owner);
        return reply({ok:true});
      }
      const next=nonce();
      if(!await redeemInvite(db,body.invite,deviceSession(next),lifetime))
        return fail("Ligação inválida, já usada ou expirada. Na janela onde a conversa está ativa, escolhe «Ligar outro dispositivo» e copia a nova ligação para aqui.",403);
      await receive(db,body.invite,next).catch(()=>null);
      return access(next);
    }
    if(!validCode(body.code))return fail("O código não está correto. Confirma os 16 caracteres.",403);
    return access(await enroll());
  }
  const personal=owner&&await authenticated(owner)?owner:undefined;
  const direct=!personal&&isQuestionAction(body)?await verifyDirect(db,reader):undefined;
  const token=personal||(direct&&directScope(direct));
  if(!token)return fail("Esta janela ainda não tem acesso à conversa.",401);
  if(body.devices===true)return reply({devices:await requests(db)});
  if(typeof body.approve==="string")return await approve(db,body.approve,token)?reply({ok:true}):fail("O pedido expirou. Volta a pedir acesso na app.",410);
  if(body.forget===true){await db.del(lastKey(token));return reply({ok:true});}
  if(body.resume===true){
    if(typeof body.snapshot!=="string")return fail("Dados inválidos.");
    const source=await readSource(body.snapshot);
    if(!source)return stale();
    return reply({last:await resume(db,token,source,body.snapshot)});
  }
  if(body.pair===true){
    if(!await limit("pair:"+hash(token),3,600))return fail("Aguarda dez minutos antes de criar outra ligação.",429);
    const transfer=typeof body.continueThread==="string"&&/^[a-f0-9]{48}$/.test(body.continueThread);
    const invite=await issueInvite(db,deviceSession(token),transfer);
    if(!invite)return fail("A sessão já não está ativa.",401);
    if(transfer&&!await carry(db,token,invite,body.continueThread))return fail("Esta resposta já expirou ou foi substituída. Volta a perguntar.",410);
    return reply({invite,expiresIn:transfer?transferSeconds:pairSeconds});
  }
  const {snapshot,question,selected,allowHit,thread}=body;
  if(typeof snapshot!=="string"||typeof question!=="string"||!question.trim()||question.length>600||
     !Array.isArray(selected)||selected.length>4||selected.some(x=>!Number.isSafeInteger(x))||
     typeof allowHit!=="boolean"||thread!==undefined&&(typeof thread!=="string"||!/^[a-f0-9]{48}$/.test(thread)))
    return fail("Confirma a pergunta e seleciona no máximo quatro jogadores.");
  if(/\bsk-[a-zA-Z0-9_-]{18,}|bearer\s+\S{12}|\b[a-f0-9]{64}\b|#ativar=/i.test(question)||validCode(question))
    return fail("Não incluas códigos de acesso ou chaves na pergunta.");
  const replacement=body.refresh===true?await freshAsk(body.event,body.deadline):undefined;
  const current=replacement?.key??snapshot;
  const scope=scopeFor(token,current);
  const requestId=hash(JSON.stringify([thread??"",question.trim(),selected,allowHit]));
  const cached=scope+"reply:"+requestId;
  const source=replacement?.source??await readSource(snapshot);
  if(!source)return fail("Os dados da jornada precisam de ser atualizados.",412);
  if(selected.some(k=>!source.pool.some(p=>p.element.id===k)))return fail("Confirma os jogadores.");
  const previous=await db.get<AskAnswer>(cached);
  if(previous)return reply(previous);
  const lock=scope+"busy",holder=nonce();
  if(!await db.set(lock,holder,{nx:true,ex:118}))return fail("Já há uma pergunta em análise. Tenta novamente daqui a pouco.",429);
  try{
   const already=await db.get<AskAnswer>(cached);if(already)return reply(already);
   if(thread&&replacement)await resume(db,token,source,current);
   const archive=thread?await db.get<Turn[]>(scope+"memory:"+thread):[];
   if(!archive)return fail("A conversa anterior expirou. Podes enviar a pergunta numa nova conversa.",410);
   if(!await limit("device:"+hash(token),10,60))return fail("Demasiadas perguntas seguidas. Tenta daqui a um minuto.",429);
   const call=askProvider(source);
   const nowThread=nonce();
   const {answer,turn}=await consult(source,{thread:nowThread,question:question.trim(),selected,allowHit},archive,call);
   if(!readySource(source,Date.now()))return stale();
   const ttl=Math.min(2700,Math.floor((Date.parse(source.deadline)-Date.now())/1000));
   if(ttl<1)return stale();
   const memory=turn?[...archive,turn].slice(-4):archive;
   await db.set(scope+"memory:"+nowThread,memory,{ex:ttl});
   await db.set(cached,answer,{ex:Math.min(ttl,300)});
   if(!answer.options.length&&answer.plans.length)await saveLast(db,token,{
     team:source.team,event:source.event,deadline:source.deadline,until:Date.now()+ttl*1000,
     request:{question:question.trim(),selected,allowHit},answer,memory
   }).catch(()=>null);
   return reply(answer);
  }finally{await db.eval(unlockReview,[lock],[holder]).catch(()=>null);}
 }catch(e){
   if(e instanceof Busy)return fail("A IA atingiu um limite do serviço. Tenta novamente mais tarde.",429);
   return fail("A IA não conseguiu validar a resposta. A equipa ficou inalterada. Tenta novamente.",503);
 }
}
