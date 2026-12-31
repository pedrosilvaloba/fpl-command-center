"use client";
import { useState } from "react";
import type { ScoredPlayer } from "@/lib/recommend";
import {profile} from "@/lib/football";
import ClubKit from "./ClubKit";

/**
 * The starting eleven laid out on a pitch, plus the bench.
 *
 * This replaces two side-by-side tables of eleven and four names. The tables
 * were not wrong, but they made the two things a manager actually checks at
 * a glance — the shape, and whether one club is over-represented — into a
 * reading exercise. On a phone they were worse still: 560px of minimum
 * width inside a 390px screen meant the squad could only ever be seen
 * through a horizontally-scrolling window.
 *
 * Rows are derived from the eleven itself rather than assumed, so any legal
 * formation renders correctly without a lookup table of shapes.
 */

const ROW_ORDER: { type: number; label: string }[] = [
  { type: 1, label: "GR" },
  { type: 2, label: "DEF" },
  { type: 3, label: "MED" },
  { type: 4, label: "AVA" },
];

function PlayerChip({
  player,
  badge,
  metric,
  onSelect,
  selected,
}: {
  player: ScoredPlayer;
  onSelect: () => void;
  selected: boolean;
  badge?: "C" | "V" | null;
  metric: "points" | "price";
}) {
  const value =
    metric === "points"
      ? `${player.expectedPointsNext.toFixed(1)}`
      : `£${player.priceM.toFixed(1)}`;
  const doubt = player.element.status !== "a";

  return (
    <button type="button" onClick={onSelect} aria-expanded={selected}
      aria-label={`Analisar ${player.element.web_name}: ${player.expectedPointsNext.toFixed(1)} pontos esperados`}
      className={`relative flex min-w-0 w-[60px] max-w-full flex-col items-center gap-0.5 rounded-md outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent sm:w-[76px] ${selected ? "ring-2 ring-accent" : ""}`}>
      {badge && (
        <span
          className={`absolute -top-1 right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
            badge === "C"
              ? "bg-[var(--brand-green)] text-[var(--accent-contrast)]"
              : "bg-[var(--brand-cyan)] text-[var(--accent-contrast)]"
          }`}
          title={badge === "C" ? "Capitão" : "Vice-capitão"}
        >
          {badge}
        </span>
      )}
      {doubt && (
        <span
          className="absolute -top-1 left-0 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--brand-pink)] text-[9px] font-bold text-white"
          title={player.element.news || "Dúvida / indisponibilidade sinalizada pela FPL"}
        >
          !
        </span>
      )}
      <ClubKit
        shortName={player.team.short_name} teamCode={player.team.code}
        isKeeper={player.element.element_type === 1}
        size={34}
      />
      <span className="w-full truncate rounded-[3px] bg-white px-1 py-px text-center text-[11px] font-semibold leading-tight text-[#14101a]">
        {player.element.web_name}
      </span>
      {/* Near-opaque backing, not a wash. At 78% opacity over a mid-green
          pitch the brand green came out muddy and the number — the whole
          point of the chip — was the least legible thing on it. */}
      <span className="w-full truncate rounded-[3px] bg-[#12071a]/92 px-1 py-px text-center font-mono text-[11px] font-medium leading-tight text-[var(--brand-green)]">
        {value}
      </span>
    </button>
  );
}

export default function PitchView({
  starters,
  bench,
  showBenchOrder = true,
  captainId,
  viceCaptainId,
  metric = "points",
}: {
  starters: ScoredPlayer[];
  /** Already in FPL substitution order — see orderBench in lib/recommend.ts. */
  bench: ScoredPlayer[];
  /** Numbers the bench 1/2/3. An unnumbered row communicates nothing about
   * the order automatic substitutions will actually follow. */
  showBenchOrder?: boolean;
  captainId?: number;
  viceCaptainId?: number;
  /** Which number to print under each shirt. */
  metric?: "points" | "price";
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectedPlayer = [...starters, ...bench].find((p) => p.element.id === selectedId) ?? null;
  const toggle = (id: number) => setSelectedId((old) => old === id ? null : id);
  const rows = ROW_ORDER.map((row) => ({
    ...row,
    players: starters.filter((p) => p.element.element_type === row.type),
  })).filter((row) => row.players.length > 0);

  const badgeFor = (p: ScoredPlayer): "C" | "V" | null =>
    p.element.id === captainId ? "C" : p.element.id === viceCaptainId ? "V" : null;

  return (
    // Constrained and centred rather than stretched. A 3-4-3 spread across a
    // 1200px card reads as an empty field with a huddle in the middle; at
    // roughly 600px it reads as a pitch, which is the whole point of drawing
    // one instead of listing names.
    <div className="mx-auto flex w-full max-w-[620px] flex-col gap-3">
      <div
        className="relative overflow-hidden rounded-xl px-2 py-3 sm:px-4 sm:py-4"
        style={{
          background:
            "repeating-linear-gradient(to bottom, var(--pitch-1) 0 30px, var(--pitch-2) 30px 60px)",
        }}
      >
        {/* Pitch markings — decorative only, hidden from assistive tech. */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div
            className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border"
            style={{ borderColor: "var(--pitch-line)" }}
          />
          <div
            className="absolute left-0 right-0 top-1/2 border-t"
            style={{ borderColor: "var(--pitch-line)" }}
          />
          <div
            className="absolute left-1/2 top-0 h-12 w-2/5 -translate-x-1/2 border-x border-b"
            style={{ borderColor: "var(--pitch-line)" }}
          />
          <div
            className="absolute bottom-0 left-1/2 h-12 w-2/5 -translate-x-1/2 border-x border-t"
            style={{ borderColor: "var(--pitch-line)" }}
          />
        </div>

        <div className="relative flex flex-col gap-3 sm:gap-4">
          {rows.map((row) => (
            <div
              key={row.type}
              className="flex flex-nowrap items-start justify-center gap-x-1 sm:gap-x-3"
            >
              {row.players.map((p) => (
                <PlayerChip
                  key={p.element.id}
                  player={p}
                  badge={badgeFor(p)}
                  metric={metric}
                  selected={selectedId === p.element.id}
                  onSelect={() => toggle(p.element.id)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {bench.length > 0 && (
        <div className="rounded-xl border border-border bg-surface-2 px-2 py-2.5 sm:px-4">
          <p className="mb-2 text-center eyebrow text-text-muted">
            Banco
          </p>
          <div className="flex flex-nowrap items-start justify-center gap-x-1 sm:gap-x-3">
            {bench.map((p, i) => (
              <div key={p.element.id} className="flex flex-col items-center gap-1">
                <PlayerChip player={p} metric={metric}
                  selected={selectedId === p.element.id}
                  onSelect={() => toggle(p.element.id)} />
                {showBenchOrder && (
                  <span className="font-mono text-[10px] leading-none text-text-muted">
                    {p.element.element_type === 1 ? "GR" : String(i)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedPlayer && (
        <div className="rounded-lg border border-accent/50 bg-surface-2 p-4" aria-live="polite">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-base font-semibold">{selectedPlayer.element.web_name}</p>
              <p className="text-xs text-text-muted">{selectedPlayer.team.short_name} · {selectedPlayer.positionShort}</p>
            </div>
            <button type="button" onClick={() => setSelectedId(null)}
              className="rounded-md border border-border px-2 py-1 text-sm" aria-label="Fechar análise do jogador">Fechar</button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div><p className="text-xs text-text-muted">Pontos próx. GW</p>
              <p className="font-mono font-semibold">{selectedPlayer.expectedPointsNext.toFixed(1)}</p></div>
            <div><p className="text-xs text-text-muted">Minutos previstos</p>
              <p className="font-mono font-semibold">{selectedPlayer.expectedMinutesNext?.toFixed(0) ?? "—"}</p></div>
            <div><p className="text-xs text-text-muted">Prob. participar</p>
              <p className="font-mono font-semibold">{Math.round(selectedPlayer.pPlay * 100)}%</p></div>
          </div>
          <div className="my-3 text-xs leading-relaxed">
            <strong>{profile(selectedPlayer).role} · estimativa estatística</strong>
            <p>{selectedPlayer.element.minutes} min · {selectedPlayer.element.goals_scored} golos · {selectedPlayer.element.assists} assistências</p>
            <p>Por 90 min · xG {profile(selectedPlayer).xG90??"—"} · xA {profile(selectedPlayer).xA90??"—"}</p>
            {selectedPlayer.contextForm?.role&&<div className="my-2 rounded-lg border border-border p-2">
              <strong>{selectedPlayer.contextForm.role.trend}</strong>
              <p>Por 90 min · até seis jornadas fechadas com participação</p>
              {[selectedPlayer.contextForm.role.last,selectedPlayer.contextForm.role.before].map((s,i)=><p key={i}>{i?"Anteriores":"Últimas três"} · {s.minutes} min · {selectedPlayer.element.element_type===1?"defesas "+(s.saves??"—"):"xG "+(s.xG??"—")+" · xA "+(s.xA??"—")+" · ações defensivas "+(s.defensive??"—")}</p>)}
              <p>Indicadores de produção, sem localização em campo. Mínimo de 135 minutos por período.</p>
            </div>}
            <p>Minutos recentes · {selectedPlayer.contextForm?.minutes.join(" → ")||"sem sequência validada"}</p>
            {selectedPlayer.contextForm?.previous!=null&&<p>Época passada · {selectedPlayer.contextForm.previous.toFixed(2)} xG por 90 min</p>}
            {!!selectedPlayer.contextForm?.absent.length&&<p>Baixas no clube · {selectedPlayer.contextForm.absent.join(", ")}. Rever distribuição de minutos e bolas paradas.</p>}
            <p>Principais fontes de pontos · {Object.entries({golos:selectedPlayer.breakdown.goals,assistências:selectedPlayer.breakdown.assists,"baliza inviolada":selectedPlayer.breakdown.cleanSheet,"ações defensivas":selectedPlayer.breakdown.defensiveContribution,defesas:selectedPlayer.breakdown.saves,bónus:selectedPlayer.breakdown.bonus}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k])=>k).join(" e ")||"sem dados"}</p>
            <p>{selectedPlayer.element.penalties_order===1?"Primeira opção em penáltis · ":""}{selectedPlayer.element.corners_and_indirect_freekicks_order===1?"Cantos e livres indiretos · ":""}Titularidade prevista {Math.round(100*(selectedPlayer.pStart??0))}%</p>
          </div>
          {selectedPlayer.element.news && <p className="mt-3 text-xs text-warn">{selectedPlayer.element.news}</p>}
          {(selectedPlayer.reasons ?? []).length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-4 text-xs leading-relaxed text-text-muted">
              {selectedPlayer.reasons.slice(0, 4).map((reason, i) => <li key={i}>{reason}</li>)}
            </ul>
          )}
          <p className="mt-3 text-xs text-text-muted">Estimativas do modelo, não garantias. Para testar alterações, usa Simular.</p>
        </div>
      )}

      <p className="text-center text-[11px] text-text-muted">
        {metric === "points"
          ? "Número sob cada camisola: pontos esperados na próxima jornada."
          : "Número sob cada camisola: preço atual."}{" "}
        <span className="text-[var(--brand-green)]">C</span> capitão ·{" "}
        <span className="text-[var(--brand-cyan)]">V</span> vice ·{" "}
        <span className="text-[var(--brand-pink)]">!</span> dúvida sinalizada
        pela FPL. O banco está pela ordem em que a FPL fará as substituições
        automáticas — 1 entra primeiro.
      </p>
    </div>
  );
}
