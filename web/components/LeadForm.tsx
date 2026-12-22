"use client";
import { useState } from "react";
import { X, Check, Loader2, PhoneCall, AlertTriangle } from "lucide-react";
import type { Lead, Snapshot } from "@/lib/types";
import clinic from "@/lib/clinic.json";
import { displayName } from "@/lib/format";
import { useDialog } from "./ui";

const EXAMPLE = { name: "Alex Morgan", phone: "+1 415 555 0142", email: "alex.morgan@example.com", service: "Teeth whitening", message: "My wedding is in 3 weeks and I want whiter teeth. Do you have anything this week?", preferred_time: "This week, after 4 PM" };

export default function LeadForm({ snap, boost, onClose, onCall, onOpen }: {
  snap: Snapshot | null; boost: (ms?: number) => void; onClose: () => void; onCall: (l: Lead) => void; onOpen: (id: string) => void;
}) {
  const [f, setF] = useState({ name: "", phone: "", email: "", service: clinic.services[0].name, message: "", preferred_time: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [leadId, setLeadId] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const { ref, leaving, close } = useDialog(onClose);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const t0 = Date.now();
    const d = await fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) })
      .then((r) => r.json()).catch(() => ({ ok: false, error: "Could not send. Please try again." }));
    setBusy(false);
    if (!d.ok) { setErr(d.error || "Please check the form."); return; }
    setSentAt(t0); setLeadId(d.lead_id); boost(60000);
  };

  const lead = snap?.leads.find((l) => l.lead_id === leadId);
  const acts = snap?.activity.filter((a) => a.lead_id === leadId) || [];
  const secs = (kind: string) => { const a = acts.find((x) => x.kind === kind); return a && sentAt ? `${Math.max(1, Math.round((new Date(a.at).getTime() - sentAt) / 1000))} s` : ""; };
  const steps = [
    { done: !!lead, title: "Saved first", sub: "", time: "" },
    { done: !!lead?.temperature, title: "Scored by AI", sub: lead?.temperature ? `${lead.score} of 100, ${lead.temperature}. ${lead.intent}` : "", time: secs("ai") },
    { done: lead?.crm_status === "synced", warn: lead?.crm_status === "queued", title: lead?.crm_status === "queued" ? "CRM is down. Kept safe, sent again soon." : "Added to the CRM", sub: lead?.crm_id ? `Record ${lead.crm_id}` : "", time: secs("crm") },
    { done: !!lead?.followup, title: "WhatsApp follow-up written", sub: lead?.followup || "", time: secs("followup") },
  ];
  const finished = steps.every((s) => s.done || s.warn);

  return (
    <>
      <div className="overlay" data-leaving={leaving} onClick={close} />
      <div className="modal" data-leaving={leaving} ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Send a test lead">
        <div className="modal-head">
          <div>
            <h2>{leadId ? (finished ? "Done automatically" : "Your lead is on its way") : "Book a visit at Lakeview Dental"}</h2>
            <p>{leadId ? `${displayName(f.name)}, ${f.service}` : "Use made-up details. Other visitors can see them."}</p>
          </div>
          <button className="round plain" onClick={close} aria-label="Close"><X size={18} /></button>
        </div>

        {!leadId && (
          <form onSubmit={submit}>
            <div className="form">
              <label>Full name<input className="field" required value={f.name} onChange={set("name")} autoComplete="off" maxLength={80} /></label>
              <label>Phone<input className="field" required value={f.phone} onChange={set("phone")} inputMode="tel" autoComplete="off" maxLength={30} /></label>
              <label><span>Email <span className="opt">(optional)</span></span><input className="field" type="email" value={f.email} onChange={set("email")} autoComplete="off" maxLength={120} /></label>
              <label>What do you need?<select className="field" value={f.service} onChange={set("service")}>{clinic.services.map((s) => <option key={s.name}>{s.name}</option>)}</select></label>
              <label className="full"><span>Message <span className="opt">(optional)</span></span><textarea className="field" value={f.message} onChange={set("message")} maxLength={500} /></label>
              <label className="full"><span>Best time for you <span className="opt">(optional)</span></span><input className="field" value={f.preferred_time} onChange={set("preferred_time")} maxLength={80} placeholder="Thursday afternoon" /></label>
            </div>
            {err && <p className="err" role="alert">{err}</p>}
            <div className="formfoot">
              <button type="button" className="btn soft lg" onClick={() => setF({ ...EXAMPLE })}>Fill in an example</button>
              <button type="submit" className="btn primary lg" disabled={busy}>{busy && <Loader2 size={18} className="spin" />} {busy ? "Sending" : "Send request"}</button>
            </div>
          </form>
        )}

        {leadId && (
          <>
            <div className="progress" aria-live="polite">
              {steps.map((s, i) => {
                const running = !s.done && !s.warn && steps.slice(0, i).every((p) => p.done || p.warn);
                return (
                  <div key={i} className={`pstep${s.done ? " done" : s.warn ? " warn" : running ? " run" : ""}`}>
                    <span className="pd">{s.done ? <Check size={18} strokeWidth={2.4} /> : s.warn ? <AlertTriangle size={17} /> : running ? <Loader2 size={17} className="spin" /> : i + 1}</span>
                    <div className="pt" style={{ minWidth: 0 }}><b>{s.title}</b>{s.sub && <small>{s.sub}</small>}</div>
                    <span className="ps">{(s.done || s.warn) && s.time}</span>
                  </div>
                );
              })}
            </div>
            {finished && lead && (
              <div className="formfoot">
                <button className="btn soft lg" onClick={() => onOpen(lead.lead_id)}>Open the lead</button>
                <button className="btn primary lg" onClick={() => onCall(lead)}><PhoneCall size={18} /> Take Ava’s call</button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
