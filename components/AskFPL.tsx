"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { AskConfig, AskAnswer } from "@/lib/askTypes";
import { suggestPlayers, type AskPlayer } from "@/lib/askPlayers";

type Question = { question: string; selected: number[]; allowHit: boolean; thread?: string };
type Turn = { request: Question; answer: AskAnswer };
type Plan = AskAnswer["plans"][number];
const number = (n: number) => n.toFixed(1).replace(".", ",");
const money = (n: number) => "£" + number(n) + " M";
const points = (n: number) => (n > 0 ? "+" : "") + number(n) + " pts";
const freeLabel = (n: number) => n + (n === 1 ? " livre" : " livres");
const lisbon = new Intl.DateTimeFormat("pt-PT", {
  day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon"
});
const date = (value: string | number) => lisbon.format(new Date(value));
const codeChars = (s: string) => s.replace(/[\s-]/g, "");
const activationPath = "/api/ask#ativar=";
type Pair = { url: string; until: number };
type Action = Question | "logout" | "activate" | "pair" | "continue" | "connect";
type Pending = {phrase:string;until:number};
type Device = {id:string;phrase:string};
// A personal app address opens directly on the conversation. The private
// part never goes to the page server, the URL history or the model.
let opening:Promise<void>|undefined;
let transient="";
const fallbackKey="fpl-questions-tab-v1";
function clearReader(){
  transient="";
  try{sessionStorage.removeItem(fallbackKey);}catch{}
}
async function requestJSON(body:object,extra:Record<string,string>={}){
  const response=await fetch("/api/ask",{
    method:"POST",cache:"no-store",credentials:"same-origin",redirect:"error",
    headers:{"Content-Type":"application/json",...extra},body:JSON.stringify(body)
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data||data.error){
    throw Object.assign(new Error(data?.error||"Não foi possível concluir o pedido. Tenta novamente."),{status:response.status});
  }
  return data;
}
const addressFragment=()=>/^#perguntar[.]([a-f0-9]{64})$/.exec(location.hash)?.[1];
function enter(){
  if(opening)return opening;
  const key=addressFragment();
  if(!key){
    if(!transient)try{transient=sessionStorage.getItem(fallbackKey)||"";}catch{}
    return;
  }
  opening=(async()=>{
    const landing=()=>document.getElementById("perguntar")?.scrollIntoView({block:"start"});
    landing();
    const session=await requestJSON({session:true}).catch(()=>null);
    if(!session?.active){
      const token=await requestJSON({direct:true},{"x-fpl-address":key});
      if(!/^[a-f0-9]{48}$/.test(token.reader))throw Error("Não foi possível abrir a conversa.");
      clearReader();
      const saved=await requestJSON({session:true}).catch(()=>null);
      // Private in-app browsers can refuse even a first-party cookie. Use
      // the isolated, question-only device instead, never the address key.
      if(!saved?.active){
        transient=token.reader;
        try{sessionStorage.setItem(fallbackKey,transient);}catch{}
      }
    }else clearReader();
    history.replaceState(history.state,"",location.pathname+location.search+"#perguntar");
    requestAnimationFrame(landing);
  })().finally(()=>{opening=undefined;});
  return opening;
}
async function post(body:object){
  await enter();
  const data=await requestJSON(body,transient?{"x-fpl-reader":transient}:{});
  if("logout" in body)clearReader();
  return data;
}
const input = "w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3 py-2 text-base text-text placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25";
const button = "min-h-10 cursor-pointer rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-semibold hover:border-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = "min-h-11 cursor-pointer rounded-lg bg-accent-vivid px-4 py-2 text-sm font-bold text-accent-contrast disabled:cursor-not-allowed disabled:opacity-50";
const link = "min-h-9 cursor-pointer text-xs font-semibold text-accent underline-offset-4 hover:underline disabled:opacity-50";

function Scenario({ plan, event }: { plan: Plan; event: number }) {
  const horizon = Math.min(5, 39 - event);
  return <div className="space-y-1.5 text-xs leading-relaxed">
    <p className="text-sm font-bold">{plan.moves.join(" · ") || "Manter o plantel"}</p>
    <p>{plan.chip || "Sem chip"} · {plan.hit ? "−" + Math.abs(plan.hit) + " pts" : "Sem penalização"} · Sobram {money(plan.bank)}
      {event < 38 && <> · {freeLabel(plan.nextFT)} na J{event + 1}</>}</p>
    <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
      <span>J{event} <b className={plan.delta < 0 ? "text-danger" : "text-accent"}>{points(plan.delta)}</b></span>
      {plan.five != null && horizon > 1 && <span>{horizon} jornadas <b>{points(plan.five)}</b></span>}
      {plan.worst != null && <span>Cenário adverso ({horizon} J) <b>{points(plan.worst)}</b></span>}
    </div>
    <p>Capitão <b>{plan.captain}</b> · Vice <b>{plan.vice}</b></p>
    {plan.estrategia&&<details>
      <summary className="cursor-pointer py-1 font-semibold">Calendário e liga privada</summary>
      <p>Face a manter, com capitão e sem chip, escolhendo de novo o onze nas jornadas seguintes.</p>
      <p>{plan.estrategia.horizontes.map(h=>h.jornadas+" J "+points(h.ganho)).join(" · ")}</p>
      {plan.estrategia.liga.sharedXI===null?<p>Sem amostra suficiente dos rivais próximos.</p>:<p>
        Em média, {plan.estrategia.liga.sharedXI.toLocaleString("pt-PT",{maximumFractionDigits:1})} titulares em comum com os rivais próximos.
        {plan.estrategia.liga.captainPct!==null&&<> {plan.estrategia.liga.captainPct.toLocaleString("pt-PT")}% escolheram {plan.captain} como capitão na jornada anterior.</>}
      </p>}
    </details>}
    <details>
      <summary className="cursor-pointer py-1 font-semibold">Onze e ordem do banco</summary>
      <p className="my-1">{plan.xi.join(" · ")}</p>
      <p><b>Banco</b> · {plan.bench.join(" · ")}</p>
    </details>
  </div>;
}

function Reply({ turn, event }: { turn: Turn; event: number }) {
  const { answer: a, request } = turn;
  const chosen = a.pick >= 0 ? a.plans[a.pick] : undefined;
  const rest = a.plans.filter(p => p !== chosen);
  const sources = a.sources.filter(s => /^https:\/\//i.test(s.url));
  return <article className="space-y-2 border-t border-border py-3 leading-relaxed">
    <p className="ml-auto w-fit max-w-[95%] whitespace-pre-line rounded-xl rounded-br-sm bg-surface-3 px-3 py-2">{request.question}</p>
    <div className="flex flex-wrap justify-between gap-1 text-xs text-text-muted">
      <span>{a.reviewed ? "IA · Análise revista" : a.plans.length ? "IA · Sem segunda revisão" : "Pedido de esclarecimento"}</span>
      <span>{date(a.at)} · Lisboa</span>
    </div>
    <p className="font-display text-base font-bold">{a.headline}</p>
    {a.text && <p className="whitespace-pre-line">{a.text}</p>}
    {chosen && <div className="rounded-lg border border-accent/40 bg-surface p-3">
      <p className="mb-1 text-xs font-semibold text-accent">{chosen.label}</p>
      <Scenario plan={chosen} event={event} />
    </div>}
    {a.counter && <p><b>Contra-argumento</b> · {a.counter}</p>}
    {a.watch && <p><b>Antes do fecho</b> · {a.watch}</p>}
    {!!rest.length && <details>
      <summary className="cursor-pointer py-1 text-xs font-semibold text-accent">
        {chosen ? "Outros cenários" : "Cenários calculados"} ({rest.length})
      </summary>
      {rest.map((plan, index) => <details key={index} className="border-t border-border py-1.5">
        <summary className="cursor-pointer py-1 text-xs font-medium">{plan.label} · J{event} {points(plan.delta)}</summary>
        <Scenario plan={plan} event={event} />
      </details>)}
    </details>}
    {!!a.plans.length && <p className="text-xs text-text-muted">Diferenças previstas face a manter, já com penalizações e sem o bónus de capitão ou de chips. As projeções a várias jornadas mantêm o mesmo onze.</p>}
    {!!a.players.length && <details>
      <summary className="cursor-pointer py-1 text-xs font-semibold text-accent">Minutos e titularidade ({a.players.length})</summary>
      {a.players.map((p, index) => <div key={index} className="space-y-1 border-t border-border py-2 text-xs">
        <p><b>{p.name}</b> · {p.club} · {number(p.xp)} pts previstos · {Math.round(p.minutes)} min</p>
        <p>{p.start == null ? "Titularidade por estimar" : Math.round(p.start * 100) + "% de probabilidade estimada de ser titular"}
          {p.conflict && <span className="text-warn"> · Previsões contraditórias</span>}</p>
        {!!p.recent.length && <p>Minutos do jogo mais antigo ao mais recente · {p.recent.map(v => v ?? "—").join(" / ")}</p>}
        {p.notes.map((note, i) => <p key={i}>{note}</p>)}
      </div>)}
    </details>}
    {!!sources.length && <details>
      <summary className="cursor-pointer py-1 text-xs font-semibold text-accent">Fontes ({sources.length})</summary>
      {sources.map((s, i) => <a key={i} href={s.url} target="_blank" rel="noopener noreferrer"
        className="block py-1.5 text-xs text-accent underline">{s.title}</a>)}
    </details>}
  </article>;
}

function PlayerLabel({ player: p }: { player: AskPlayer }) {
  return <><b>{p.full || p.name}</b> · {p.club} · {["", "GR", "DEF", "MED", "AVA"][p.pos]} · {money(p.price)}
    {p.owned && <span className="text-accent"> · No plantel</span>}</>;
}

export default function AskFPL({ config }: { config: AskConfig }) {
  return <Conversation key={config.snapshot} config={config} />;
}

function Conversation({ config }: { config: AskConfig }) {
  const [unlocked, setUnlocked] = useState(config.unlocked);
  const [direct,setDirect]=useState(false);
  const [checked,setChecked]=useState(config.unlocked);
  const refreshed=useRef(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [clarify, setClarify] = useState<Turn | null>(null);
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<AskPlayer[]>([]);
  const [allowHit, setAllowHit] = useState(false);
  const [search, setSearch] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const [code, setCode] = useState("");
  const [pair, setPair] = useState<Pair | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [notice, setNotice] = useState("");
  const draftKey = "fpl-draft-" + config.event;
  const queuedKey = draftKey + "-send";
  const restored = useRef(false);
  const [queued,setQueued] = useState(false);
  function cancelQueued() {
    try { sessionStorage.removeItem(queuedKey); } catch {}
    setQueued(false);
  }
  function queueQuestion(q:Question) {
    if(q.thread || /#ativar=|[a-f0-9]{48}|sk-[a-zA-Z0-9_-]{18}/i.test(q.question)||/^[a-z0-9]{16}$/i.test(codeChars(q.question)))return;
    try {
      sessionStorage.setItem(queuedKey,JSON.stringify({question:q.question,ids:q.selected,hit:q.allowHit,
        until:Math.min(Date.now()+2700000, Date.parse(config.deadline))}));
      setQueued(true);
    } catch {}
  }
  const lock = useRef(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const answerBox = useRef<HTMLDivElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const last = turns.at(-1);
  const matches = useMemo(() => search ? suggestPlayers(search, config.players).filter(p =>
    !selected.some(s => s.id === p.id)) : [], [search, config.players, selected]);
  function focusEditor() { requestAnimationFrame(() => editor.current?.focus()); }
  function forgetDraft() {
    try { sessionStorage.removeItem(draftKey); } catch {}
    cancelQueued();
  }
  useEffect(() => {
    try {
      const item = JSON.parse(sessionStorage.getItem(draftKey) || "null");
      if (item && Date.now() < item.until && typeof item.question === "string" && Array.isArray(item.ids)) {
        const timer = window.setTimeout(()=>{
          setDraft(item.question.slice(0,600)); setAllowHit(item.hit === true);
          try {
            const saved=JSON.parse(sessionStorage.getItem(queuedKey)||"null");
            setQueued(!!saved&&saved.until>Date.now()&&saved.question===item.question.trim());
          } catch {}
          setSelected(config.players.filter(p=>item.ids.includes(p.id)).slice(0,4));
        },0);
        return ()=>window.clearTimeout(timer);
      }
    } catch {}
  }, [config.players,draftKey,queuedKey]);
  useEffect(() => {
    if (!draft.trim() || /#ativar=|[a-f0-9]{48}|sk-[a-zA-Z0-9_-]{18}/i.test(draft) || /^[a-z0-9]{16}$/i.test(codeChars(draft))) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({question:draft,ids:selected.map(p=>p.id),hit:allowHit,until:Date.now()+2700000}));
    } catch {}
  }, [draftKey,draft,selected,allowHit]);
  function reset() {
    forgetDraft(); setNotice(""); setDevices([]); setPending(null);
    setTurns([]); setClarify(null); setDraft(""); setSelected([]); setAllowHit(false);
    setSearch(null); setPair(null); setCode(""); setError("");
  }
  function expired() {
    // Keep the draft and player selection, but never reuse a previous
    // device's conversation thread after activation.
    setUnlocked(false); setPair(null); setTurns([]); setClarify(null);
    restored.current = false; setDevices([]);
  }
  useEffect(() => {
    if (!pair) return;
    const timer = window.setTimeout(() => setPair(null), Math.max(0, pair.until - Date.now()));
    return () => window.clearTimeout(timer);
  }, [pair]);
  // Only resume a submission rejected before inference, never an edited
  // draft, an unanswered timeout or a follow-up from a different session.
  const resumeSubmission=useEffectEvent(()=>{
    if(!queued||!unlocked||lock.current||!draft.trim()||document.visibilityState==="hidden")return;
    try {
      const q=JSON.parse(sessionStorage.getItem(queuedKey)||"null");
      cancelQueued();
      if(!q||Date.now()>=q.until||q.question!==draft.trim()||q.hit!==allowHit||
        !Array.isArray(q.ids)||q.ids.length!==selected.length||selected.some(p=>!q.ids.includes(p.id)))return;
      void send({question:q.question,selected:q.ids,allowHit:q.hit});
    } catch {cancelQueued();}
  });
  useEffect(()=>{
    const resume=()=>resumeSubmission();
    const timer=window.setTimeout(resume,0);
    document.addEventListener("visibilitychange",resume);
    return ()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",resume);};
  },[queued,unlocked,draft,selected,allowHit,busy]);
  const pendingUntil=pending?.until;
  useEffect(() => {
    let ignore = false,checking=false;
    async function check() {
      if (ignore||checking||lock.current || document.visibilityState === "hidden") return;
      checking=true;
      const startedWithAddress=!!addressFragment();
      const current = ++generation.current;
      try{
        const session = await post({session:true}).catch(e=>{
          if(!ignore&&e?.status===403)setError(e.message);
          return null;
        });
        if (ignore || current !== generation.current || !session) return;
        if(session.activated){
          const confirmed=await post({session:true}).catch(()=>null);
          if(ignore||current!==generation.current)return;
          if(!confirmed?.active){setError("Não foi possível guardar a sessão neste navegador.");return;}
          setError("");setNotice("Dispositivo ligado.");
        }
        setChecked(true);
        setDirect(session.direct===true);
        setUnlocked(session.active === true);
        if (!session.active) {
          setPending(session.pending??null);
          setPair(null); setTurns([]); setClarify(null); setDevices([]); restored.current = false;
          return;
        }
        setPending(null); setCode("");
        const [list,saved] = await Promise.all([
          session.direct?null:post({devices:true}).catch(()=>null),
          restored.current ? null : post({resume:true,snapshot:config.snapshot}).catch(()=>null)
        ]);
        if(ignore || current !== generation.current)return;
        if(Array.isArray(list?.devices))setDevices(list.devices);
        if(saved) {
          restored.current = true;
          if(saved.last?.answer?.thread)setTurns(old=>old.length?old:[saved.last]);
        }
      }finally{
        checking=false;
        // A same-page navigation can arrive during the anonymous session
        // probe. Recheck that new address once without retrying failures.
        if(!ignore&&!startedWithAddress&&addressFragment())void check();
      }
    }
    void check();
    const timer=pendingUntil&&!unlocked?window.setInterval(check,5000):null;
    window.addEventListener("hashchange",check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      ignore = true;
      if(timer!==null)window.clearInterval(timer);
      window.removeEventListener("hashchange",check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [config.snapshot,unlocked,pendingUntil]);
  async function connect(){
    const result=await post({connect:true});
    if(result.active){
      if(result.activated&&!(await post({session:true})).active)throw new Error("Não foi possível guardar a sessão neste navegador.");
      setUnlocked(true);setPending(null);return;
    }
    setPending({phrase:result.phrase,until:result.until});
  }
  async function approveDevice(device:Device){
    if(lock.current||!window.confirm("Autorizar apenas se o teu outro dispositivo mostra “"+device.phrase+"”. Confirmas?"))return;
    lock.current=true;generation.current++;setBusy("A ligar o dispositivo…");setError("");
    try{
      await post({approve:device.id});
      setDevices(old=>old.filter(x=>x.id!==device.id));
      setNotice("Dispositivo autorizado. Volta à app onde escreveste a pergunta.");
    }catch{setError("Não foi possível aprovar o pedido. Verifica se ainda está válido.");}
    finally{lock.current=false;setBusy("");}
  }
  async function send(request: Action, activationValue?: string) {
    if (lock.current) return;
    lock.current = true; generation.current++; setError("");
    try {
      if (request === "logout") {
        reset(); setBusy("A bloquear…");
        const result = await post({ logout: true });
        if (!("ok" in result && result.ok)) throw new Error("Não foi possível bloquear. Tenta novamente.");
        setUnlocked(false);setDirect(false);return;
      }
      if (request === "connect") {
        setBusy("A pedir acesso…");await connect();return;
      }
      if (request === "pair" || request === "continue") {
        setBusy("A criar ligação…");
        const {invite, expiresIn} = await post({ pair: true, continueThread:request==="continue"?last?.answer.thread:undefined });
        if (!/^[a-f0-9]{64}$/.test(invite) || !Number.isInteger(expiresIn)) throw new Error("Não foi possível criar a ligação.");
        setCopied(false);
        setPair({ url: window.location.origin + activationPath + invite, until: Date.now() + expiresIn * 1000 });
        return;
      }
      if (request === "activate") {
        setBusy("A ativar…");
        const start = window.location.origin + activationPath;
        const value = (activationValue ?? code).trim();
        let payload: { invite: string } | { code: string };
        if (value.startsWith(start) && /^[a-f0-9]{64}$/.test(value.slice(start.length))) {
          payload = { invite: value.slice(start.length) };
        } else if (/^[a-z0-9]{16}$/i.test(codeChars(value))) {
          payload = { code: codeChars(value) };
        } else throw new Error("Copia a ligação privada completa a partir da mensagem ou do botão «Copiar ligação para a app».");
        await post({ probe: true });
        await post({ ...payload, probe: true });
        setCode("");
      }
      if (request === "activate") {
        if(!(await post({session:true})).active)throw new Error("Verifica se o navegador permite cookies.");
        setUnlocked(true); setCode(""); focusEditor(); return;
      }
      cancelQueued();
      // Only the server can decide whether this window has an active session.
      setBusy("A analisar a tua equipa…");
      const payload={snapshot:config.snapshot,event:config.event,deadline:config.deadline,...request};
      const answer:AskAnswer=await post({...payload,refresh:refreshed.current}).catch(async e=>{
        // 412 is returned only BEFORE inference. Never replay a timeout.
        if(e?.status!==412||Date.parse(config.deadline)<=Date.now())throw e;
        setBusy("A atualizar os dados da jornada…");
        const page=await fetch("/?view=hoje",{cache:"no-store",credentials:"same-origin"});
        if(!page.ok)throw e;
        await page.text();
        refreshed.current=true;
        setBusy("A analisar a tua equipa…");
        return post({...payload,refresh:true});
      });
      if (!Array.isArray(answer.options)) throw new Error("Não recebi a análise. Tenta novamente.");
      setUnlocked(true);setPending(null);setNotice("");restored.current=true;
      if (answer.options.length) {
        setClarify({ request, answer });
      } else {
        forgetDraft(); setPair(null);
        setTurns(history => [...history, { request, answer }]);
        setClarify(null); setSelected([]); setDraft(""); setAllowHit(false); setSearch(null);
      }
      requestAnimationFrame(() => {
        answerBox.current?.focus({ preventScroll: true });
        answerBox.current?.scrollIntoView({ block: "start" });
      });
    } catch (e) {
      if (e instanceof Error && "status" in e) {
        if (e.status === 401) {
          expired();
          if(typeof request!=="string"){
            queueQuestion(request);
            await connect().catch(()=>{cancelQueued();setError("Não foi possível ligar o dispositivo. O rascunho fica aqui.");});
            return;
          }
        }
        if (e.status === 410 && typeof request!=="string") {setTurns([]);setClarify(null);}
        if (e.status === 409||e.status===412) setStale(true);
      }
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "Não foi possível ligar à aplicação. Tenta novamente.");
    } finally { lock.current = false; setBusy(""); }
  }
  function selectPlayer(p: AskPlayer) {
    if (selected.length >= 4) return;
    cancelQueued(); setSelected([...selected, p]); setSearch(null); focusEditor();
  }
  const name = selected.map(p => p.name).join(" e ");
  const example = selected.length ? (selected.every(p => !p.owned)
    ? "Quero meter " + name + ", o que achas?" : "O que achas de " + name + " para esta jornada?") : last?.answer.follow;
  return <section id="perguntar" aria-label="Perguntar à IA" className="my-4 min-w-0 scroll-mt-24 space-y-3 rounded-xl border border-accent/35 bg-surface-2 p-3 text-sm text-text [overflow-wrap:anywhere] sm:p-4">
    <header className="flex flex-wrap items-center justify-between gap-x-3">
      <h3 className="font-display text-base font-bold">Pergunta à IA · J{config.event}</h3>
      <div className="flex items-center gap-3">
        {(last || clarify) && <button type="button" className={link} disabled={!!busy} onClick={() => { reset(); void post({forget:true}).catch(()=>null); focusEditor(); }}>Nova conversa</button>}
        {unlocked && <button type="button" className={link} disabled={!!busy} onClick={() => send("logout")}>Bloquear</button>}
      </div>
    </header>
    <p className="text-xs text-text-muted">{freeLabel(config.free)} · {money(config.bank)} disponíveis · Fecho a {date(config.deadline)} em Lisboa</p>
    {notice&&<p role="status" className="text-sm font-semibold text-accent">{notice}</p>}
    {unlocked&&!direct&&devices.length>0&&<div className="rounded-lg border border-border p-3 text-xs">
      <b>Pedidos de acesso à tua IA</b>
      <p>Autoriza apenas o pedido que vês no teu outro dispositivo. Ignora os restantes.</p>
      {devices.map(d=><button type="button" className={button+" my-1 block"} key={d.id} disabled={!!busy}
        onClick={()=>approveDevice(d)}>Autorizar {d.phrase}</button>)}
    </div>}
    {checked&&!unlocked&&<div className="text-xs leading-relaxed">
      {pending?<div className="space-y-1 rounded-lg border border-border p-3" role="status">
        <p>Autoriza este dispositivo uma vez numa janela com acesso à conversa.</p>
        <strong className="block text-base">{pending.phrase}</strong>
        <p>Aprova até {date(pending.until)}. Depois tens 24 horas para voltar, mesmo que feches a app.</p>
        {queued&&<p>A pergunta segue automaticamente se voltares dentro de 45 minutos e antes do fecho. <button type="button" className={link} onClick={cancelQueued}>Cancelar envio</button></p>}
      </div>:<p>Abre a ligação privada para entrar diretamente. Se usas o ícone no iPhone, podes <button type="button" className={link} disabled={!!busy} onClick={()=>send("connect")}>ligar este dispositivo</button>.</p>}
      <details>
        <summary className="cursor-pointer py-1 font-semibold">Recuperar acesso</summary>
        <form className="space-y-2" onSubmit={e=>{e.preventDefault();if(code.trim())void send("activate");}}>
          <input type="password" autoComplete="off" spellCheck={false} autoCapitalize="none" aria-label="Ligação privada ou código de recuperação"
            placeholder="Ligação privada ou código de recuperação" className={input} value={code} disabled={!!busy} maxLength={300} onChange={e=>setCode(e.target.value)}/>
          <button type="submit" className={button} disabled={!!busy||!code.trim()}>Entrar</button>
        </form>
      </details>
    </div>}
    {unlocked && !direct && <details className="text-xs leading-relaxed">
      <summary className="cursor-pointer py-1 font-semibold text-accent">Ligar outro dispositivo</summary>
      <p className="my-1">No outro dispositivo, escolhe «ligar este dispositivo». Volta aqui para confirmar o pedido. Também podes criar uma ligação privada de uso único. Quem a abrir pode usar a tua IA.</p>
      <button type="button" className={link} onClick={()=>void post({devices:true}).then(r=>{setDevices(r.devices);setNotice(r.devices.length?"":"Sem pedidos pendentes.");}).catch(()=>setError("Não foi possível verificar os pedidos."))}>Ver pedidos de acesso</button>
      {!pair ? <div className="space-y-2"><button type="button" disabled={!!busy} className={button} onClick={() => send("pair")}>Criar ligação privada</button>
        {last?.answer.plans.length?<button type="button" className={button} disabled={!!busy} onClick={()=>send("continue")}>Continuar esta conversa noutro dispositivo</button>:null}
        <p>A ligação normal dura 10 minutos. Se escolheres continuar, a ligação dura 24 horas e inclui a última resposta até expirar o contexto da conversa.</p>
      </div> :
        <div className="space-y-2">
          <input className={input} aria-label="Ligação privada de utilização única" readOnly value={pair.url} onFocus={e => e.currentTarget.select()} />
          <button type="button" disabled={!!busy} className={button} onClick={async () => {
            try { await navigator.clipboard.writeText(pair.url); setCopied(true); setError(""); }
            catch { setError("Seleciona a ligação e copia-a manualmente."); }
          }}>{copied ? "Ligação copiada" : "Copiar ligação"}</button>
          <p>Válida até {date(pair.until)} em Lisboa. Bloquear esta sessão invalida as ligações por usar.</p>
        </div>}
    </details>}
    {turns.length > 1 && <details>
      <summary className="cursor-pointer py-1 text-xs font-semibold">Perguntas anteriores ({turns.length - 1})</summary>
      {turns.slice(0, -1).map((t, i) => <Reply key={i} turn={t} event={config.event} />)}
    </details>}
    <div ref={answerBox} tabIndex={-1} className="scroll-mt-28 focus:outline-none">
      {last && !clarify && <Reply key={turns.length} turn={last} event={config.event} />}
      {clarify && <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
        <p className="font-bold">{clarify.answer.headline || "Qual destes jogadores queres analisar?"}</p>
        <p className="text-xs">{clarify.answer.text}</p>
        <p className="text-xs text-text-muted">Escolhe um jogador para reenviar a pergunta.</p>
        {clarify.answer.options.map(p => <button key={p.id} type="button" disabled={!!busy} className={button + " block w-full text-left"}
          onClick={() => {
            const ids = [...new Set([...clarify.request.selected, p.id])];
            if (ids.length > 4) { setError("Seleciona até quatro jogadores. Remove um para continuar."); return; }
            send({ ...clarify.request, selected: ids });
          }}><PlayerLabel player={p} /></button>)}
        <button type="button" className={link} disabled={!!busy} onClick={() => { setClarify(null); setError(""); focusEditor(); }}>Reformular pergunta</button>
      </div>}
    </div>
    {!clarify && !stale && <form className="space-y-2" onSubmit={e => {
      e.preventDefault();
      const ids=selected.map(p=>p.id);
      if(!ids.length&&config.prompt&&draft.trim()===config.prompt.text)ids.push(config.prompt.id);
      if (draft.trim()) send({ question: draft.trim(), selected:ids, allowHit, thread: last?.answer.thread });
    }}>
      <fieldset className="min-w-0 space-y-2" disabled={!!busy}>
        {!draft && !last && !selected.length && <div className="flex flex-wrap gap-1.5">
          {config.prompt && <button type="button" className={button} onClick={()=>{
            const player=config.players.find(p=>p.id===config.prompt?.id);
            if(player)setSelected([player]);
            setDraft(config.prompt!.text);focusEditor();
          }}>{config.prompt.text}</button>}
          {["Quem pode perder a titularidade?","Como ganho terreno na liga?"].map(q=>
            <button type="button" key={q} className={button} onClick={()=>{setDraft(q);focusEditor();}}>{q}</button>)}
        </div>}
        {example && !draft && <button type="button" className={button + " text-left"} onClick={() => { setDraft(example.slice(0, 600)); focusEditor(); }}>{example}</button>}
        {!!selected.length && <div className="flex flex-wrap gap-1.5">
          {selected.map(p => <button key={p.id} type="button" className={button + " text-accent"} aria-label={"Remover " + p.full}
            onClick={() => {cancelQueued();setSelected(selected.filter(x => x.id !== p.id));}}>{p.name} · {p.club} ×</button>)}
        </div>}
        <textarea ref={editor} className={input + " block resize-y"} rows={2} maxLength={600} value={draft}
          aria-label="Pergunta sobre a equipa" placeholder={last ? "Queres comparar com outra opção?" : "Quero meter …, o que achas?"}
          onChange={e => { cancelQueued(); if (!e.target.value.trim()) forgetDraft(); setDraft(e.target.value); }} onKeyDown={e => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
              e.preventDefault(); e.currentTarget.form?.requestSubmit();
            }
          }} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" className={link} aria-expanded={search !== null} disabled={selected.length >= 4}
            onClick={() => {
              if (search !== null) { setSearch(null); return; }
              setSearch(""); setCursor(0); requestAnimationFrame(() => searchBox.current?.focus());
            }}>{search === null ? "+ Jogador" : "Fechar pesquisa"}</button>
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs">
            <input type="checkbox" className="size-4 accent-accent" checked={allowHit} onChange={e => {cancelQueued();setAllowHit(e.target.checked);}} />
            Simular também −4 pts
          </label>
          <button type="submit" className={primary + " ml-auto"} disabled={!draft.trim() || !!busy}>Perguntar</button>
        </div>
        {search !== null && <div className="space-y-1">
          <input type="search" ref={searchBox} className={input} placeholder="Nome do jogador ou nome e clube"
            autoComplete="off" role="combobox" aria-label="Pesquisar jogadores" aria-controls="fpl-sugestoes"
            aria-expanded={!!matches.length} aria-activedescendant={matches[cursor] ? "fpl-opcao-" + matches[cursor].id : undefined}
            value={search} onChange={e => { setSearch(e.target.value); setCursor(0); }}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") { e.preventDefault(); setSearch(null); focusEditor(); }
              if (e.key === "Enter") { e.preventDefault(); if (matches[cursor]) selectPlayer(matches[cursor]); }
              if (matches.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                e.preventDefault();
                const next = (cursor + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
                setCursor(next);
                document.getElementById("fpl-opcao-" + matches[next].id)?.scrollIntoView({ block: "nearest" });
              }
            }} />
          <div id="fpl-sugestoes" role="listbox" aria-label="Jogadores" className="max-h-56 overflow-y-auto">
            {matches.map((p, index) => <button key={p.id} type="button" tabIndex={-1} id={"fpl-opcao-" + p.id}
              role="option" aria-selected={cursor === index} onClick={() => selectPlayer(p)}
              className={"block min-h-11 w-full cursor-pointer rounded-lg px-2 py-2 text-left text-xs hover:bg-surface-3 " + (index === cursor ? "bg-surface-3" : "")}>
              <PlayerLabel player={p} />
            </button>)}
          </div>
          {search.trim().length >= 2 && !matches.length && <p className="text-xs text-text-muted">Sem resultados. Experimenta outro nome.</p>}
        </div>}
      </fieldset>
    </form>}
    <p role="status" className="text-xs font-medium text-accent empty:hidden">{busy}</p>
    {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    {stale && <button type="button" className={button} onClick={() => window.location.reload()}>Atualizar dados da jornada</button>}
    <p className="text-xs leading-relaxed text-text-muted">Plantel permanente da J{config.fromEvent} · Preços de venda estimados. As trocas privadas podem ainda não aparecer. A IA recebe a pergunta e os dados da equipa. Não executa transferências. A última resposta e o contexto ficam disponíveis neste dispositivo até 45 minutos ou até ao fecho. «Nova conversa» limpa o ecrã.</p>
  </section>;
}
