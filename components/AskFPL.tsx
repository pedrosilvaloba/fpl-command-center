"use client";

import { useMemo, useRef, useState } from "react";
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
  const [turns, setTurns] = useState<Turn[]>([]);
  const [clarify, setClarify] = useState<Turn | null>(null);
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<AskPlayer[]>([]);
  const [allowHit, setAllowHit] = useState(false);
  const [search, setSearch] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const [pending, setPending] = useState<Question | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const lock = useRef(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const answerBox = useRef<HTMLDivElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const pin = useRef<HTMLInputElement>(null);
  const last = turns.at(-1);
  const matches = useMemo(() => search ? suggestPlayers(search, config.players).filter(p =>
    !selected.some(s => s.id === p.id)) : [], [search, config.players, selected]);
  function focusEditor() { requestAnimationFrame(() => editor.current?.focus()); }
  function reset() {
    setTurns([]); setClarify(null); setDraft(""); setSelected([]); setAllowHit(false);
    setSearch(null); setPending(null); setCode(""); setError("");
  }
  function requireCode(request: Question) {
    setCode(""); setPending(request); setUnlocked(false);
    requestAnimationFrame(() => pin.current?.focus());
  }
  async function send(request: Question | "logout", unlock = false) {
    if (lock.current) return;
    setError("");
    if (request !== "logout" && !unlocked && !unlock) { requireCode(request); return; }
    lock.current = true;
    async function post(body: object): Promise<AskAnswer | { ok: true }> {
      const response = await fetch("/api/ask", {
        method: "POST", cache: "no-store", credentials: "same-origin", redirect: "error",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.error) {
        if (response.status === 401 && request !== "logout") requireCode(request);
        if (response.status === 409) { setStale(true); setPending(null); }
        throw new Error(data?.error || "Não foi possível concluir o pedido. Tenta novamente.");
      }
      return data;
    }
    try {
      if (request === "logout") {
        reset(); setBusy("A bloquear…");
        const result = await post({ logout: true });
        if (!("ok" in result && result.ok)) throw new Error("Não foi possível bloquear. Tenta novamente.");
        setUnlocked(false); return;
      }
      if (unlock) {
        setBusy("A desbloquear…");
        const value = codeChars(code);
        setCode("");
        const result = await post({ code: value });
        if (!("ok" in result && result.ok)) throw new Error("Não foi possível desbloquear.");
        setUnlocked(true); setPending(null);
      }
      setBusy("A analisar a tua equipa…");
      const answer = await post({ snapshot: config.snapshot, ...request });
      if ("ok" in answer) throw new Error("Não recebi a análise. Tenta novamente.");
      if (answer.options.length) {
        setClarify({ request, answer });
      } else {
        setTurns(history => [...history, { request, answer }]);
        setClarify(null); setSelected([]); setDraft(""); setAllowHit(false); setSearch(null);
      }
      requestAnimationFrame(() => {
        answerBox.current?.focus({ preventScroll: true });
        answerBox.current?.scrollIntoView({ block: "start" });
      });
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "Não foi possível ligar à aplicação. Tenta novamente.");
    } finally { lock.current = false; setBusy(""); }
  }
  function selectPlayer(p: AskPlayer) {
    if (selected.length >= 4) return;
    setSelected([...selected, p]); setSearch(null); focusEditor();
  }
  const name = selected.map(p => p.name).join(" e ");
  const example = selected.length ? (selected.every(p => !p.owned)
    ? "Quero meter " + name + ", o que achas?" : "O que achas de " + name + " para esta jornada?") : last?.answer.follow;
  return <section id="perguntar" aria-label="Perguntar à IA" className="my-4 min-w-0 scroll-mt-24 space-y-3 rounded-xl border border-accent/35 bg-surface-2 p-3 text-sm text-text [overflow-wrap:anywhere] sm:p-4">
    <header className="flex flex-wrap items-center justify-between gap-x-3">
      <h3 className="font-display text-base font-bold">Pergunta à IA · J{config.event}</h3>
      <div className="flex items-center gap-3">
        {(last || clarify) && <button type="button" className={link} disabled={!!busy} onClick={() => { reset(); focusEditor(); }}>Nova conversa</button>}
        {unlocked && <button type="button" className={link} disabled={!!busy} onClick={() => send("logout")}>Bloquear</button>}
      </div>
    </header>
    <p className="text-xs text-text-muted">{freeLabel(config.free)} · {money(config.bank)} disponíveis · Fecho a {date(config.deadline)} em Lisboa</p>
    {turns.length > 1 && <details>
      <summary className="cursor-pointer py-1 text-xs font-semibold">Perguntas anteriores ({turns.length - 1})</summary>
      {turns.slice(0, -1).map((t, i) => <Reply key={i} turn={t} event={config.event} />)}
    </details>}
    <div ref={answerBox} tabIndex={-1} className="scroll-mt-28 focus:outline-none">
      {last && !clarify && !pending && <Reply key={turns.length} turn={last} event={config.event} />}
      {clarify && !pending && <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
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
    {pending ? <form className="space-y-2" onSubmit={e => { e.preventDefault(); if (codeChars(code).length === 16) send(pending, true); }}>
      <label className="block font-semibold" htmlFor="fpl-pin">Desbloquear neste dispositivo</label>
      <p className="text-xs text-text-muted">Introduz o código privado de 16 carateres. A sessão fica ativa neste dispositivo durante 180 dias ou até bloqueares a sessão.</p>
      <p className="text-xs">«{pending.question}»</p>
      <input id="fpl-pin" ref={pin} type="password" autoComplete="off" spellCheck={false} autoCapitalize="none"
        className={input} value={code} disabled={!!busy} placeholder="Código privado" maxLength={40}
        onChange={e => setCode(e.target.value)} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={primary} disabled={!!busy || !/^[a-z0-9]{16}$/i.test(codeChars(code))}>Desbloquear e perguntar</button>
        <button type="button" className={link} disabled={!!busy} onClick={() => { setCode(""); setPending(null); setError(""); focusEditor(); }}>Cancelar</button>
      </div>
    </form> : !clarify && !stale && <form className="space-y-2" onSubmit={e => {
      e.preventDefault();
      if (draft.trim()) send({ question: draft.trim(), selected: selected.map(p => p.id), allowHit, thread: last?.answer.thread });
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
            onClick={() => setSelected(selected.filter(x => x.id !== p.id))}>{p.name} · {p.club} ×</button>)}
        </div>}
        <textarea ref={editor} className={input + " block resize-y"} rows={2} maxLength={600} value={draft}
          aria-label="Pergunta sobre a equipa" placeholder={last ? "Queres comparar com outra opção?" : "Quero meter …, o que achas?"}
          onChange={e => setDraft(e.target.value)} onKeyDown={e => {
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
            <input type="checkbox" className="size-4 accent-accent" checked={allowHit} onChange={e => setAllowHit(e.target.checked)} />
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
    <p className="text-xs leading-relaxed text-text-muted">Plantel permanente da J{config.fromEvent} · Preços de venda estimados. As trocas privadas podem ainda não aparecer. A IA recebe a pergunta e os dados da equipa. Não executa transferências. O servidor mantém o contexto até 45 minutos. Recarregar limpa a conversa do ecrã.</p>
  </section>;
}
