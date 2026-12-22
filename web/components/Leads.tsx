"use client";
import { useState } from "react";
import { X, PhoneCall, ArrowDown } from "lucide-react";
import type { Lead, Snapshot } from "@/lib/types";
import { Avatar, Feed, Live, Score, Seg, Stage, useDialog } from "./ui";
import { ago, cap, dayTime, displayName, mmss } from "@/lib/format";

type Filter = "all" | "New" | "Contacted" | "Booked" | "Lost";
type Sort = "newest" | "score";

export default function Leads({ snap, now, onOpen, onTestLead }: { snap: Snapshot; now: number; onOpen: (id: string) => void; onTestLead: () => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const count = (s: string) => snap.leads.filter((l) => (l.stage || "New") === s).length;
  const leads = snap.leads
    .filter((l) => filter === "all" || (l.stage || "New") === filter)
    .sort((a, b) => (sort === "score" ? (b.score || 0) - (a.score || 0) : b.created_at.localeCompare(a.created_at)));
  const th = (id: Sort, label: string) => (
    <th aria-sort={sort === id ? "descending" : "none"}><button onClick={() => setSort(id)}>{label}{sort === id && <ArrowDown size={14} />}</button></th>
  );

  return (
    <>
      <div className="top leadbar">
        <h1>Leads</h1>
        <Seg label="Show" value={filter} onChange={setFilter} options={[
          { id: "all", label: "All", n: snap.leads.length },
          { id: "New", label: "New", n: count("New"), dot: "New" },
          { id: "Contacted", label: "Contacted", n: count("Contacted"), dot: "Contacted" },
          { id: "Booked", label: "Booked", n: count("Booked"), dot: "Booked" },
          { id: "Lost", label: "Lost", n: count("Lost"), dot: "Lost" },
        ]} />
      </div>
      <section className="card tablecard">
        {leads.length > 0 && (
          <table className="tbl">
            <thead><tr><th>Person</th>{th("score", "AI score")}<th>Stage</th><th className="c-next">Next step</th><th>Came from</th>{th("newest", "Arrived")}</tr></thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.lead_id} onClick={() => onOpen(l.lead_id)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onOpen(l.lead_id); }} aria-label={`Open ${displayName(l.name)}`}>
                  <td><div className="who"><Avatar name={l.name} /><div><b>{displayName(l.name)} <Live on={!l.sample} /></b><small>{l.service}</small></div></div></td>
                  <td><Score lead={l} /></td>
                  <td><Stage stage={l.stage} />{l.crm_status === "queued" && <> <span className="chip bad">Waiting for CRM</span></>}</td>
                  <td className="c-next">{l.next_action || "–"}</td>
                  <td>{l.source}</td>
                  <td className="muted num">{ago(l.created_at, now)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="lead-cards">
          {leads.map((l) => (
            <div className="row" key={l.lead_id}>
              <Avatar name={l.name} />
              <div className="cut"><b className="cut">{displayName(l.name)} <Live on={!l.sample} /></b><small className="cut">{l.service}</small></div>
              <div className="rt"><Stage stage={l.stage} />{l.temperature && <small>Score {l.score}</small>}</div>
              <button className="hitarea" onClick={() => onOpen(l.lead_id)} aria-label={`Open ${displayName(l.name)}`} />
            </div>
          ))}
        </div>
        {!leads.length && <div className="empty" style={{ padding: 20 }}><p>{snap.leads.length ? `No leads are at “${filter}” right now.` : "No leads yet."}</p>{snap.leads.length ? <button className="btn sm soft" onClick={() => setFilter("all")}>Show all leads</button> : <button className="btn sm soft" onClick={onTestLead}>Send a test lead</button>}</div>}
      </section>
    </>
  );
}

export function LeadDrawer({ lead, snap, now, onClose, onCall }: { lead: Lead; snap: Snapshot; now: number; onClose: () => void; onCall: (l: Lead) => void }) {
  const { ref, leaving, close } = useDialog(onClose);
  const acts = snap.activity.filter((a) => a.lead_id === lead.lead_id);
  const calls = snap.calls.filter((c) => c.lead_id === lead.lead_id);
  const appts = snap.appointments.filter((a) => a.lead_id === lead.lead_id);
  return (
    <>
      <div className="overlay" data-leaving={leaving} onClick={close} />
      <div className="drawer panel" data-leaving={leaving} ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Lead ${displayName(lead.name)}`}>
        <div className="panel-h">
          <Avatar name={lead.name} cls="lg" />
          <div className="t"><h2 className="cut">{displayName(lead.name)}</h2><p className="muted cut">{lead.service}, {ago(lead.created_at, now)}</p></div>
          <button className="round" onClick={close} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="panel-b">
          <section className="card">
            {lead.temperature ? (
              <>
                <div className="scorebig">
                  <span className="n">{lead.score}</span>
                  <p><b>{cap(lead.temperature)} lead</b>{lead.urgency ? `, ${lead.urgency.replace(/_/g, " ")}` : ""}</p>
                  <span className="meter"><span style={{ width: `${lead.score}%` }} /></span>
                </div>
                <p>{lead.summary || lead.intent}</p>
              </>
            ) : <p className="muted">{calls.length ? "Not scored." : "The AI is scoring this lead."}</p>}
          </section>

          {appts.map((a) => (
            <section className="card" key={a.appt_id}>
              <div className="card-h" style={{ margin: 0 }}><div><b>{dayTime(a.start)}</b><p className="muted">{a.service}</p></div><span className={`chip ${a.status === "booked" ? "ok" : ""}`}>{a.status === "booked" ? "Visit booked" : "Cancelled"}</span></div>
            </section>
          ))}

          <section className="card">
            <div className="card-h"><h2>Details</h2><Stage stage={lead.stage} /></div>
            <dl className="kv">
              <dt>Next step</dt><dd><b>{lead.next_action || "–"}</b></dd>
              <dt>Phone</dt><dd>{lead.phone ? <a href={`tel:${lead.phone.replace(/[^+\d]/g, "")}`}>{lead.phone}</a> : "–"}</dd>
              <dt>Email</dt><dd>{lead.email ? <a href={`mailto:${lead.email}`}>{lead.email}</a> : "–"}</dd>
              <dt>Came from</dt><dd>{lead.source}{lead.sample ? ", sample record" : ""}</dd>
              <dt>CRM</dt><dd>{lead.crm_status === "queued" ? <span className="chip bad">Waiting, tried {lead.crm_attempts} times</span> : lead.crm_id || "Saving"}</dd>
            </dl>
          </section>

          {(lead.message || lead.followup) && (
            <section className="card stack" style={{ gap: 10 }}>
              <h2>Messages</h2>
              {lead.message && <p className="quote">{lead.message}</p>}
              {lead.followup && <><p className="muted">WhatsApp reply written by the AI</p><p className="wa">{lead.followup}</p></>}
            </section>
          )}

          {calls.map((c) => (
            <section className="card" key={c.call_id}>
              <div className="card-h"><h2>Call with Ava</h2><span className="chip info">{mmss(c.duration_secs)} min</span></div>
              <p>{c.summary}</p>
            </section>
          ))}

          <section className="card">
            <div className="card-h"><h2>What happened</h2></div>
            <Feed items={acts} leads={snap.leads} now={now} showWho={false} />
          </section>
        </div>
        <div className="panel-f"><button className="btn primary lg" onClick={() => onCall(lead)} disabled={!lead.name}><PhoneCall size={18} /> Call with Ava</button></div>
      </div>
    </>
  );
}
