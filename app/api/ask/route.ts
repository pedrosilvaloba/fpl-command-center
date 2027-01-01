import {NextRequest,NextResponse} from "next/server";
import {getRedis} from "@/lib/kv";
import {Busy,askProvider} from "@/lib/askProvider";
import {unlockReview} from "@/lib/liveReview";
import {askCookie,authenticated,configured,deviceSession,enroll,hash,lifetime,limit,nonce,stateKey,validCode} from "@/lib/askSession";
import {issueInvite,pairSeconds,redeemInvite} from "@/lib/askInvite";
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
const probeCookie=askCookie+"-probe";

// A link preview must never consume an invitation. No app scripts, analytics
// or external requests run here. The fragment is cleared before any POST.
export function GET(){
 const n=nonce();
 return new Response(`<!doctype html><html lang="pt-PT"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ativar conversa · FPL Command Center</title>
<style nonce="${n}">body{font:1rem/1.5 system-ui;color:#162338;background:#f4f7f8;margin:0}
main{max-width:28rem;margin:10vh auto;padding:1.5rem}h1{font-size:1.6rem;line-height:1.2}
button{font:inherit;font-weight:bold;padding:.8rem 1rem;border:none;border-radius:.75rem;color:white;background:#09634b;cursor:pointer}
button:disabled{opacity:.6}a{color:#09634b}
#copy{background:#ddece8;color:#104736}input{width:100%;font-size:1rem}h2{font-size:1.05rem;margin-bottom:0}
section{padding:1.15rem;border-radius:1rem;background:white;margin-top:1rem}section p{margin:.5rem 0 1rem}</style></head>
<body><main><b>FPL Command Center</b><h1>Pergunta à IA</h1>
<p id="status" role="status">Abre a tua ligação privada neste navegador com JavaScript ativo.</p>
<div id="actions" hidden>
  <section><h2>Já tens a app aberta?</h2>
    <p>Copia a ligação. Volta à janela onde escreveste a pergunta e cola-a em «Ativar conversa». A ligação só pode ser usada uma vez.</p>
    <button id="copy">Copiar ligação para a app</button>
    <input id="manual" hidden readonly aria-label="Ligação de uso único">
  </section>
  <section><h2>Queres conversar aqui?</h2>
    <p>A sessão fica apenas neste navegador, até 180 dias ou até a bloqueares. Se abrires a app pelo ícone do iPhone, escolhe a opção de copiar acima.</p>
    <button id="activate">Ativar e abrir aqui</button>
  </section>
</div>
<p><a href="/?view=simular#perguntar">Voltar à conversa</a></p></main>
<script nonce="${n}">
(() => {
  const fragment = location.hash;
  history.replaceState(null, "", "/api/ask");
  const message = document.getElementById("status");
  const button = document.getElementById("activate");
  const copy = document.getElementById("copy");
  if (!/^#ativar=[a-f0-9]{64}$/.test(fragment)) {
    message.textContent = "Abre a ligação privada completa ou cria outra num dispositivo com acesso.";
    return;
  }
  message.textContent = "Escolhe onde queres usar a conversa. Não partilhes esta ligação.";
  document.getElementById("actions").hidden = false;
  copy.onclick = async () => {
    const url = location.origin + "/api/ask" + fragment;
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = "Copiada. Cola na janela da app.";
    } catch {
      const manual = document.getElementById("manual");
      manual.hidden = false;
      manual.value = url;
      manual.focus();
      manual.select();
      manual.setSelectionRange(0, url.length);
      copy.textContent = "Copia o texto selecionado";
    }
    message.textContent = "Volta à app para concluir a ativação. Não precisas de ativar aqui.";
    button.disabled = true;
  };
  button.onclick = async () => {
    button.disabled = copy.disabled = true;
    message.textContent = "A ativar…";
    try {
      const request = async body => {
        const res = await fetch("/api/ask", {method:"POST", headers:{"Content-Type":"application/json"},
          cache:"no-store", credentials:"same-origin", redirect:"error", body:JSON.stringify(body)});
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        return data;
      };
      await request({probe:true});
      await request({invite:fragment.slice(8),probe:true});
      if (!(await request({session:true})).active) throw new Error("Permite cookies neste navegador e cria outra ligação.");
      location.replace("/?view=simular#perguntar");
    } catch (e) {
      message.textContent = e instanceof Error && !(e instanceof TypeError) && e.message || "Não consegui ativar. Tenta novamente.";
      button.disabled = copy.disabled = false;
    }
  };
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
  const token=req.cookies.get(askCookie)?.value;
  if(body.logout===true){
    if(token&&/^[a-f0-9]{48}$/.test(token))await db.del(stateKey(token));
    return access("");
  }
  if(body.session===true)return reply({active:await authenticated(token)});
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
    const ip=(req.headers.get("x-vercel-forwarded-for")??req.headers.get("x-forwarded-for")??"unknown").split(",")[0].trim();
    if(!await limit("unlock:"+hash(ip),8,600))return fail("Muitas tentativas. Tenta novamente dentro de dez minutos.",429);
    if(typeof body.invite==="string"){
      if(await authenticated(token))return reply({ok:true});
      const next=nonce();
      if(!await redeemInvite(db,body.invite,deviceSession(next),lifetime))
        return fail("Ligação inválida, já usada ou expirada. Na janela onde a conversa está ativa, escolhe «Ligar outro dispositivo» e copia a nova ligação para aqui.",403);
      return access(next);
    }
    if(!validCode(body.code))return fail("O código não está correto. Confirma os 16 caracteres.",403);
    return access(await enroll());
  }
  if(!token||!await authenticated(token))return fail("Abre a ligação privada para ativar a conversa neste dispositivo.",401);
  if(body.pair===true){
    if(!await limit("pair:"+hash(token),3,600))return fail("Aguarda dez minutos antes de criar outra ligação.",429);
    const invite=await issueInvite(db,deviceSession(token));
    if(!invite)return fail("A sessão já não está ativa.",401);
    return reply({invite,expiresIn:pairSeconds});
  }
  const {snapshot,question,selected,allowHit,thread}=body;
  if(typeof snapshot!=="string"||typeof question!=="string"||!question.trim()||question.length>600||
     !Array.isArray(selected)||selected.length>4||selected.some(x=>!Number.isSafeInteger(x))||
     typeof allowHit!=="boolean"||thread!==undefined&&(typeof thread!=="string"||!/^[a-f0-9]{48}$/.test(thread)))
    return fail("Confirma a pergunta e seleciona no máximo quatro jogadores.");
  if(/\bsk-[a-zA-Z0-9_-]{18,}|bearer\s+\S{12}|\b[a-f0-9]{64}\b|#ativar=/i.test(question)||validCode(question))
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
