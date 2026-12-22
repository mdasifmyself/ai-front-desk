"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Gauge, Database, MessageCircle, PhoneCall, CalendarCheck, AlertTriangle, ListChecks, Wrench, FileText, X,
} from "lucide-react";
import type { Activity, Lead } from "@/lib/types";
import { ago, displayName, initials, tidy } from "@/lib/format";

/* Everything in the demo starts as sample data, so the exception is what gets a tag. */
export const Live = ({ on }: { on: boolean }) => (on ? <span className="tag" title="Sent through this demo, processed live">Live</span> : null);

export const Avatar = ({ name, cls = "" }: { name: string; cls?: string }) => <span className={`avatar ${cls}`} aria-hidden="true">{initials(displayName(name))}</span>;

export function Stage({ stage }: { stage: string }) {
  const s = stage || "New";
  return <span className={`stage st-${s}`}><i className="dot" />{s}</span>;
}

const word = (l: Lead) => (l.temperature ? l.temperature[0].toUpperCase() + l.temperature.slice(1) : "");
export function Score({ lead, brief }: { lead: Lead; brief?: boolean }) {
  if (!lead.temperature) {
    const fresh = lead.source === "Website form" && Date.now() - new Date(lead.created_at).getTime() < 90000;
    return <span className="muted">{fresh ? "Scoring" : "After the call"}</span>;
  }
  return (
    <span className={`score${brief ? " brief" : ""}`} title={`${lead.score} of 100, ${lead.temperature}`}>
      <span className="n">{lead.score}</span>
      <span className="meter"><span style={{ width: `${lead.score}%` }} /></span>
      {!brief && <span>{word(lead)}</span>}
    </span>
  );
}

const ICONS: Record<string, { icon: React.ElementType; cls: string }> = {
  lead: { icon: FileText, cls: "" },
  ai: { icon: Gauge, cls: "" },
  crm: { icon: Database, cls: "" },
  queue: { icon: AlertTriangle, cls: "bad" },
  followup: { icon: MessageCircle, cls: "" },
  call: { icon: PhoneCall, cls: "" },
  appointment: { icon: CalendarCheck, cls: "ok" },
  chat: { icon: MessageCircle, cls: "" },
  task: { icon: ListChecks, cls: "warn" },
  tool: { icon: Wrench, cls: "" },
  error: { icon: AlertTriangle, cls: "bad" },
};

export function Feed({ items, leads, now, showWho = true, fresh }: { items: Activity[]; leads: Lead[]; now: number; showWho?: boolean; fresh?: Set<string> }) {
  if (!items.length) return <p className="muted">Nothing here yet.</p>;
  const nameOf = (id: string) => { const l = leads.find((x) => x.lead_id === id); return l ? displayName(l.name) : id ? "Visitor" : "System"; };
  return (
    <div className="feed">
      {items.map((a, i) => {
        const m = ICONS[a.kind] || ICONS.lead;
        const key = a.at + a.title;
        return (
          <div className={`feed-row${fresh?.has(key) ? " fresh" : ""}`} key={key + i}>
            <span className={`fi ${m.cls}`}><m.icon size={16} strokeWidth={2} /></span>
            <div style={{ minWidth: 0 }}>
              <p className="feed-t">{tidy(a.title)}</p>
              {(showWho || a.detail) && <p className="feed-d">{showWho ? nameOf(a.lead_id) : ""}{showWho && a.detail ? ", " : ""}{tidy(a.detail)}</p>}
            </div>
            <span className="feed-who">{ago(a.at, now)}</span>
          </div>
        );
      })}
    </div>
  );
}

/* One highlight per group that moves to the chosen item. */
export function useGlide<T extends HTMLElement>(dep: unknown) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const g = box?.querySelector<HTMLElement>(":scope > .glide");
    if (!box || !g) return;
    const place = () => {
      const on = box.querySelector<HTMLElement>('[data-on="true"]');
      if (!on || !on.offsetWidth) { g.style.opacity = "0"; return; }
      g.style.opacity = "1";
      g.style.width = `${on.offsetWidth}px`;
      g.style.height = `${on.offsetHeight}px`;
      g.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
      requestAnimationFrame(() => g.classList.add("ready"));
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box);
    return () => ro.disconnect();
  }, [dep]);
  return ref;
}

export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; label: string; options: { id: T; label: string; n?: number; dot?: string }[] }) {
  const ref = useGlide<HTMLDivElement>(value + options.map((o) => o.n ?? "").join());
  return (
    <div className="seg" ref={ref} role="group" aria-label={label}>
      <i className="glide" aria-hidden="true" />
      {options.map((o) => (
        <button key={o.id} type="button" data-on={value === o.id} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.dot && <i className={`dot st-${o.dot}`} />}{o.label}{o.n !== undefined && <span className="n">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

/* Panels and dialogs: focus goes in, stays in, comes back; Escape closes; they leave before they are removed. */
export function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onClose);
  done.current = onClose;
  const close = useCallback(() => {
    setLeaving(true);
    setTimeout(() => done.current(), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 190);
  }, []);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const box = ref.current;
    box?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      if (e.key !== "Tab" || !box) return;
      const f = [...box.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input, select, textarea, [tabindex="0"]')].filter((x) => x.offsetParent);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || at === box)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); before?.focus?.(); };
  }, [close]);
  return { ref, leaving, close };
}

export type DrillRow = { key: string; label: string; sub?: string; value: string; lead?: string };
export type Drill = { title: string; note: string; rows: DrillRow[] };
export function DrillPanel({ drill, onClose, onOpenLead }: { drill: Drill; onClose: () => void; onOpenLead: (id: string) => void }) {
  const { ref, leaving, close } = useDialog(onClose);
  return (
    <>
      <div className="overlay" data-leaving={leaving} onClick={close} />
      <div className="drawer panel drill" data-leaving={leaving} ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={drill.title}>
        <div className="panel-h">
          <div className="t"><h2>{drill.title}</h2></div>
          <button className="round" onClick={close} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="panel-b">
          <p className="note">{drill.note}</p>
          <section className="card">
            <div className="rows">
              {drill.rows.map((r) => (
                <div className="row" key={r.key}>
                  <div><b>{r.label}</b>{r.sub && <small>{r.sub}</small>}</div>
                  <span>{r.value}</span>
                  {r.lead && <button className="hitarea" onClick={() => onOpenLead(r.lead!)} aria-label={`Open ${r.label}`} />}
                </div>
              ))}
            </div>
            {!drill.rows.length && <p className="muted">No records yet.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
