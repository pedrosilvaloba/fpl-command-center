"use client";

import { Suspense } from "react";
import Link, { useLinkStatus } from "next/link";
import { useSearchParams } from "next/navigation";
import { parseAppView, type AppView } from "@/lib/appcontext";

const links = [
  { id: "hoje", label: "Hoje" },
  { id: "simular", label: "Simular" },
  { id: "analisar", label: "Resultados" },
  { id: "sistema", label: "Definições e sistema" },
] as const;

function Feedback({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <span className="dock-progress" aria-busy="true">
      <span className="sr-only" role="status">A abrir {label}…</span>
    </span>
  ) : null;
}

function NavigationLinks() {
  const params = useSearchParams();
  const href = (view: AppView) => {
    const query = new URLSearchParams();
    const team = params.get("team");
    if (team) query.set("team", team);
    query.set("view", view);
    return "/?" + query.toString();
  };
  const current = parseAppView(params.get("view") ?? undefined);
  return (
    <nav aria-label="Navegação principal" className="decision-dock">
      <div className="decision-dock-inner">
        {links.map(({id, label}) => (
          <Link key={id} href={href(id)} prefetch={false}
            aria-label={label} aria-current={current === id ? "page" : undefined}
            className={["decision-dock-link", id === "sistema" && "decision-dock-settings",
              current === id && "decision-dock-current"].filter(Boolean).join(" ")}>
            {id === "sistema" ? "⚙" : label}
            <Feedback label={label} />
          </Link>
        ))}
      </div>
    </nav>
  );
}

export default function DecisionNavigation() {
  return <Suspense fallback={null}><NavigationLinks /></Suspense>;
}
