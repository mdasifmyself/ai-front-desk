"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConversationProvider } from "@elevenlabs/react";
import { LayoutDashboard, Users, Phone, CalendarDays, MessageCircle, Workflow, Plus, Search, CircleHelp, Loader2 } from "lucide-react";
import type { CallTarget, Lead, Snapshot, Tab } from "@/lib/types";
import { Avatar, DrillPanel, Stage, useGlide, type Drill } from "./ui";
import { displayName, time } from "@/lib/format";
import clinic from "@/lib/clinic.json";
import Overview from "./Overview";
import Leads, { LeadDrawer } from "./Leads";
import Calls from "./Calls";
import Bookings from "./Bookings";
import InboxView from "./Inbox";
import Automations from "./Automations";
import LeadForm from "./LeadForm";

const TABS: { id: Tab; label: string; short: string; icon: React.ElementType }[] = [
  { id: "overview", label: "Today", short: "Today", icon: LayoutDashboard },
  { id: "leads", label: "Leads", short: "Leads", icon: Users },
  { id: "calls", label: "Calls", short: "Calls", icon: Phone },
  { id: "bookings", label: "Visits", short: "Visits", icon: CalendarDays },
  { id: "inbox", label: "Messages", short: "Chat", icon: MessageCircle },
  { id: "automations", label: "Automations", short: "Flows", icon: Workflow },
];

export default function Console() {
  return (
    <ConversationProvider>
      <Shell />
    </ConversationProvider>
  );
}

function Shell() {
  const [tab, setTab] = useState<Tab>("overview");
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [loadError, setLoadError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [formOpen, setFormOpen] = useState(false);
  const [openLead, setOpenLead] = useState<string | null>(null);
  const [callTarget, setCallTarget] = useState<CallTarget>({ direction: "inbound" });
  const [drill, setDrill] = useState<Drill | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);
  const main = useRef<HTMLElement>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);
  const fastUntil = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/snapshot", { cache: "no-store" });
      const d = await r.json();
      if (d.ok) {
        const keys = new Set<string>(d.activity.map((a: { at: string; title: string }) => a.at + a.title));
        if (seen.current) setFresh(new Set([...keys].filter((k) => !seen.current!.has(k))));
        seen.current = keys;
        setSnap(d);
        setLoadedAt(Date.now());
        setLoadError("");
      } else setLoadError(d.error || "Could not load data.");
    } catch {
      setLoadError("Could not reach the server. Retrying…");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (!document.hidden) await load();
      if (!alive) return;
      timer.current = setTimeout(tick, Date.now() < fastUntil.current ? 1500 : 7000);
    };
    tick();
    const clock = setInterval(() => setNow(Date.now()), 15000);
    return () => { alive = false; if (timer.current) clearTimeout(timer.current); clearInterval(clock); };
  }, [load]);

  // Poll every 1.5 s for a while after something happens (a new lead, a call, a chat message).
  const boost = useCallback((ms = 45000) => {
    fastUntil.current = Date.now() + ms;
    if (timer.current) clearTimeout(timer.current);
    const tick = async () => {
      await load();
      timer.current = setTimeout(tick, Date.now() < fastUntil.current ? 1500 : 7000);
    };
    tick();
  }, [load]);

  const leads = snap?.leads || [];
  const lead = useMemo(() => leads.find((l) => l.lead_id === openLead) || null, [leads, openLead]);
  const go = (t: Tab) => { setTab(t); main.current?.scrollTo({ top: 0 }); window.scrollTo({ top: 0 }); };
  // From a list the call screen opens ready, so the visitor sees who it is before the microphone question.
  const callLead = (l: Lead) => { setOpenLead(null); setDrill(null); setCallTarget({ direction: "outbound", lead: l }); go("calls"); };
  const takeCall = (l: Lead) => { setFormOpen(false); setCallTarget({ direction: "outbound", lead: l, autoStart: true }); go("calls"); };
  const callClinic = () => { setCallTarget({ direction: "inbound" }); go("calls"); };
  const queued = leads.filter((l) => l.crm_status === "queued").length;
  const counts: Partial<Record<Tab, number>> = !snap ? {} : { leads: leads.length, calls: snap?.calls.length, bookings: (snap?.appointments || []).filter((a) => a.status === "booked" && new Date(a.start).getTime() > now).length };

  return (
    <div className="app">
      <header className="topbar">
        <span className="mark"><img src="/a-mark.svg" alt="" /></span>
        <span className="product">AI Front Desk</span>
        <span className="slash" aria-hidden="true">/</span>
        <span className="clinic"><span className="cname">{clinic.name}</span> <span className="tag" title="An invented clinic with sample records. What you send is processed live and tagged Live.">Sample data</span></span>
        <Finder snap={snap} onOpen={setOpenLead} />
        <button className="btn" onClick={() => setFormOpen(true)}><Plus size={17} /> Send a test lead</button>
        <Help onLead={() => setFormOpen(true)} onCall={callClinic} />
      </header>
      <header className="mobile-head">
        <span className="mark"><img src="/a-mark.svg" alt="" /></span>
        <span className="product">AI Front Desk<small>Sample data</small></span>
        <button className="btn sm" onClick={() => setFormOpen(true)}><Plus size={16} /> Test lead</button>
      </header>
      <aside className="navcol">
        <Nav tab={tab} go={go} counts={counts} queued={queued} />
        <p className={`navfoot${loadError && snap ? " stale" : ""}`} role="status">{loadError && snap ? "Not updating. Trying again." : loadedAt ? `Updated ${time(new Date(loadedAt).toISOString())}` : ""}</p>
      </aside>

      <main className="main" ref={main}>
        {!snap && (
          <div className="wait" role="status">
            {loadError ? <><p>{loadError}</p><button className="btn" onClick={() => load()}>Try again</button></> : <><Loader2 size={26} className="spin" /><p>Opening the clinic’s records</p></>}
          </div>
        )}
        {snap && (
          <div className="page" key={tab}>
            {tab === "overview" && <Overview snap={snap} now={now} fresh={fresh} onTestLead={() => setFormOpen(true)} onCall={callClinic} onCallLead={callLead} onOpenLead={setOpenLead} onDrill={setDrill} go={go} />}
            {tab === "leads" && <Leads snap={snap} now={now} onOpen={setOpenLead} onTestLead={() => setFormOpen(true)} />}
            {tab === "calls" && <Calls snap={snap} now={now} target={callTarget} setTarget={setCallTarget} boost={boost} reload={load} onOpenLead={setOpenLead} />}
            {tab === "bookings" && <Bookings snap={snap} now={now} onOpenLead={setOpenLead} onCall={callClinic} />}
            {tab === "inbox" && <InboxView boost={boost} />}
            {tab === "automations" && <Automations snap={snap} now={now} reload={load} boost={boost} onOpenLead={setOpenLead} />}
          </div>
        )}
      </main>
      <div className="tabbar"><Nav tab={tab} go={go} counts={{}} queued={0} short /></div>

      {drill && !lead && <DrillPanel drill={drill} onClose={() => setDrill(null)} onOpenLead={(id) => { setDrill(null); setOpenLead(id); }} />}
      {lead && snap && <LeadDrawer key={lead.lead_id} lead={lead} snap={snap} now={now} onClose={() => setOpenLead(null)} onCall={callLead} />}
      {formOpen && <LeadForm snap={snap} boost={boost} onClose={() => setFormOpen(false)} onCall={takeCall} onOpen={(id) => { setFormOpen(false); setOpenLead(id); }} />}
    </div>
  );
}

function Nav({ tab, go, counts, queued, short }: { tab: Tab; go: (t: Tab) => void; counts: Partial<Record<Tab, number>>; queued: number; short?: boolean }) {
  const ref = useGlide<HTMLElement>(tab);
  return (
    <nav className="nav" ref={ref} aria-label="Sections">
      <i className="glide" aria-hidden="true" />
      {TABS.map((t) => (
        <button key={t.id} className="navi" data-on={tab === t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => go(t.id)} title={t.label} aria-label={t.label}>
          <t.icon size={20} strokeWidth={1.9} />
          <span className="lbl">{short ? t.short : t.label}</span>
          {t.id === "automations" && queued > 0 ? <span className="count alert">{queued}</span> : counts[t.id] !== undefined && <span className="count">{counts[t.id]}</span>}
        </button>
      ))}
    </nav>
  );
}

/* Find a person by name, phone, email or service. "/" jumps here from anywhere. */
function Finder({ snap, onOpen }: { snap: Snapshot | null; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const term = q.trim().toLowerCase();
  const hits = term ? (snap?.leads || []).filter((l) => [l.name, l.phone, l.email, l.service].some((x) => (x || "").toLowerCase().includes(term))).slice(0, 6) : [];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !document.querySelector('[aria-modal="true"]')) { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const pick = (id: string) => { setQ(""); setOpen(false); input.current?.blur(); onOpen(id); };
  return (
    <div className="finder" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <label>
        <Search size={18} />
        <span className="sr">Find a person</span>
        <input ref={input} value={q} placeholder="Find a person" autoComplete="off" role="combobox" aria-expanded={open && !!term} aria-controls="finder-hits"
          onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(hits.length - 1, i + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
            if (e.key === "Enter" && hits[at]) pick(hits[at].lead_id);
            if (e.key === "Escape") { setQ(""); setOpen(false); input.current?.blur(); }
          }} />
        {!q && <kbd>/</kbd>}
      </label>
      {open && term && (
        <div className="menu" id="finder-hits">
          {hits.map((l, i) => <button key={l.lead_id} className="hit" data-on={i === at} onMouseEnter={() => setAt(i)} onClick={() => pick(l.lead_id)}><Avatar name={l.name} /><span className="cut"><b className="cut">{displayName(l.name)}</b><br /><span className="muted">{l.service}</span></span><Stage stage={l.stage} /></button>)}
          {!hits.length && <p className="none">Nobody matches “{q.trim()}”.</p>}
        </div>
      )}
    </div>
  );
}

function Help({ onLead, onCall }: { onLead: () => void; onCall: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="helpwrap" ref={box}>
      <button className="round" aria-label="How to try this demo" aria-expanded={open} onClick={() => setOpen(!open)}><CircleHelp size={20} /></button>
      {open && (
        <div className="menu help">
          <h2>Try it in 2 minutes</h2>
          <ol>
            <li><i>1</i>Send a test lead</li>
            <li><i>2</i>Watch it get scored and saved</li>
            <li><i>3</i>Talk to Ava and book a visit</li>
          </ol>
          <div className="actions"><button className="btn primary sm" onClick={() => { setOpen(false); onLead(); }}>Send a test lead</button><button className="btn soft sm" onClick={() => { setOpen(false); onCall(); }}>Call the clinic</button></div>
        </div>
      )}
    </div>
  );
}
