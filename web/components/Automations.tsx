"use client";
import { useState } from "react";
import { AlertTriangle, Database, FileText, MessageCircle, MessagesSquare, NotebookPen, RefreshCw, Save, ShieldCheck, ListFilter, LayoutDashboard, Wrench } from "lucide-react";
import type { Snapshot } from "@/lib/types";
import { Avatar, Feed } from "./ui";
import { displayName } from "@/lib/format";

const FLOWS: { icon: React.ElementType; name: string; what: string; when: string }[] = [
  { icon: FileText, name: "New lead", what: "Saves, scores, adds to the CRM, writes a follow-up", when: "Form sent" },
  { icon: Wrench, name: "Voice agent tools", what: "Free times, booking, CRM and callback", when: "During a call" },
  { icon: NotebookPen, name: "After the call", what: "Call notes, outcome and WhatsApp follow-up", when: "Call ends" },
  { icon: MessagesSquare, name: "Patient chat", what: "Same knowledge and booking rules as the calls", when: "Message in" },
  { icon: ListFilter, name: "Comment filter", what: "Labels comments, answers only the ones that need it", when: "On request" },
  { icon: RefreshCw, name: "CRM retry", what: "Sends leads again if the CRM missed them", when: "Every 2 minutes" },
  { icon: LayoutDashboard, name: "Dashboard data", what: "Feeds the screens you are looking at", when: "On every update" },
  { icon: AlertTriangle, name: "Error alerts", what: "Logs and flags anything that breaks", when: "On an error" },
];

export default function Automations({ snap, now, reload, boost, onOpenLead }: { snap: Snapshot; now: number; reload: () => void; boost: (ms?: number) => void; onOpenLead: (id: string) => void }) {
  const [busy, setBusy] = useState(false);
  const queued = snap.leads.filter((l) => l.crm_status === "queued");
  const system = snap.activity.filter((a) => ["queue", "crm", "error"].includes(a.kind)).slice(0, 7);
  const off = snap.outage;

  const toggle = async () => {
    setBusy(true);
    await fetch("/api/outage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: !snap.outage }) }).catch(() => null);
    await reload();
    boost(180000);
    setBusy(false);
  };

  return (
    <>
      <div className="top"><h1>Automations</h1></div>
      <section className="card flowcard" aria-labelledby="a-flow">
        <div className="card-h"><h2 id="a-flow">What happens to a new lead</h2></div>
        <div className="flow">
          <div className="node"><span className="ic"><FileText size={25} strokeWidth={1.8} /></span><b>Form sent</b><small>Clinic website</small></div>
          <div className="node"><span className="ic"><Save size={25} strokeWidth={1.8} /></span><b>Saved first</b><small>n8n</small></div>
          <div className={`node${off ? " held" : ""}`}><span className="ic"><img src="/openai.svg" alt="" /></span><b>Scored</b><small>OpenAI</small></div>
          <div className={`node${off ? " down" : ""}`}><span className="ic">{off ? <AlertTriangle size={25} strokeWidth={1.8} /> : <Database size={25} strokeWidth={1.8} />}</span><b>In the CRM</b><small>{off ? "Not answering" : snap.crm}</small></div>
          <div className="node"><span className="ic"><MessageCircle size={25} strokeWidth={1.8} /></span><b>Follow-up written</b><small>For WhatsApp</small></div>
        </div>
        <div className={`net${off || queued.length ? " on" : ""}`}>
          <span className="fi">{off || queued.length ? <RefreshCw size={20} /> : <ShieldCheck size={20} />}</span>
          <div aria-live="polite">
            <b>{queued.length ? `${queued.length} ${queued.length === 1 ? "lead" : "leads"} kept safe, waiting for the CRM` : off ? "The CRM is off. Send a test lead now." : "No lead is lost if the CRM goes down"}</b>
            <small>{queued.length || off ? "Sent again every 2 minutes, never twice." : "Switch it off and see for yourself."}</small>
          </div>
          <label className="switchrow"><span>CRM {off ? "off" : "on"}</span><button className="switch" role="switch" aria-checked={!off} aria-label="CRM connection" onClick={toggle} disabled={busy} /></label>
        </div>
        {queued.length > 0 && (
          <div className="rows" style={{ marginTop: 10 }}>
            {queued.map((l) => <div className="row" key={l.lead_id} style={{ gridTemplateColumns: "40px minmax(0,1fr) auto" }}><Avatar name={l.name} /><div className="cut"><b className="cut">{displayName(l.name)}</b><small className="cut">{l.crm_error}</small></div><span className="chip bad">Tried {l.crm_attempts} {l.crm_attempts === 1 ? "time" : "times"}</span><button className="hitarea" onClick={() => onOpenLead(l.lead_id)} aria-label={`Open ${displayName(l.name)}`} /></div>)}
          </div>
        )}
      </section>

      <div className="auto2">
        <section className="card">
          <div className="card-h"><h2>n8n workflows<span className="n">{FLOWS.length}</span></h2></div>
          <div className="rows">
            {FLOWS.map((f) => <div className="row wf" key={f.name} style={{ cursor: "default" }}><span className="ic"><f.icon size={18} strokeWidth={1.9} /></span><div><b>{f.name}</b><small>{f.what}</small></div><small>{f.when}</small></div>)}
          </div>
        </section>
        <section className="card">
          <div className="card-h"><h2>CRM log</h2></div>
          <Feed items={system} leads={snap.leads} now={now} />
        </section>
      </div>
    </>
  );
}
