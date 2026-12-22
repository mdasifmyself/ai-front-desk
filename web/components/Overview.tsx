"use client";
import { AlertTriangle, AudioLines, Database, FileText, Gauge, Loader2, MessageCircle, Phone, PhoneCall } from "lucide-react";
import type { Lead, Snapshot, Tab } from "@/lib/types";
import { Avatar, Live, Score, type Drill } from "./ui";
import { CallBars, DotNumber, Funnel } from "./charts";
import { ago, dayKey, dayLabel, displayName, mmss, time } from "@/lib/format";

const secsBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 1000;

export default function Overview({ snap, now, fresh, onTestLead, onCall, onCallLead, onOpenLead, onDrill, go }: {
  snap: Snapshot; now: number; fresh: Set<string>; onTestLead: () => void; onCall: () => void; onCallLead: (l: Lead) => void; onOpenLead: (id: string) => void; onDrill: (d: Drill) => void; go: (t: Tab) => void;
}) {
  const { leads, activity, appointments, calls } = snap;
  const byId = (id: string) => leads.find((l) => l.lead_id === id);
  const week = leads.filter((l) => now - new Date(l.created_at).getTime() < 7 * 86400000);
  const first = (l: Lead, kinds: string[]) => activity.filter((a) => a.lead_id === l.lead_id && kinds.includes(a.kind) && a.at >= l.created_at).sort((a, b) => a.at.localeCompare(b.at))[0];

  // Seconds from the form to the AI's score.
  const speeds = leads.map((l) => { const q = first(l, ["ai"]); return { l, s: q ? secsBetween(l.created_at, q.at) : -1 }; }).filter((x) => x.s >= 0 && x.s < 600);
  const avg = speeds.length ? Math.round(speeds.reduce((a, x) => a + x.s, 0) / speeds.length) : null;
  const booked = leads.filter((l) => l.stage === "Booked");
  const called = leads.filter((l) => calls.some((c) => c.lead_id === l.lead_id));
  const scored = leads.filter((l) => l.temperature);
  const waiting = leads.filter((l) => !["Booked", "Lost"].includes(l.stage) && l.name).sort((a, b) => (b.score || 0) - (a.score || 0));
  const queued = leads.filter((l) => l.crm_status === "queued");

  const recent = [...calls].sort((a, b) => a.started_at.localeCompare(b.started_at)).slice(-8);
  const won = calls.filter((c) => c.outcome === "Booked").length;
  const mins = Math.round(calls.reduce((a, c) => a + Number(c.duration_secs || 0), 0) / 60);

  const upcoming = appointments.filter((a) => a.status === "booked" && new Date(a.start).getTime() > now).sort((a, b) => a.start.localeCompare(b.start));
  const shown = upcoming.slice(0, 4);
  const days = [...new Set(shown.map((a) => dayKey(a.start)))];
  const tomorrow = dayKey(new Date(now + 86400000).toISOString());
  const dayName = (k: string, iso: string) => (k === dayKey(new Date(now).toISOString()) ? "Today" : k === tomorrow ? "Tomorrow" : dayLabel(iso));

  const runs = [...leads].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4).map((l) => {
    const talked = calls.some((c) => c.lead_id === l.lead_id);
    const ai = first(l, ["ai"]), crm = first(l, ["crm"]), fu = first(l, ["followup"]);
    const steps = [
      { icon: FileText, label: "Received", done: true },
      { icon: Gauge, label: "Scored", done: !!ai || !!l.temperature },
      { icon: Database, label: l.crm_status === "queued" ? "Waiting for the CRM" : "Saved to the CRM", done: !!crm || l.crm_status === "synced", warn: l.crm_status === "queued" },
      ...(talked ? [{ icon: Phone, label: "Called by Ava", done: true }] : []),
      { icon: MessageCircle, label: "Follow-up written", done: !!fu || !!l.followup },
    ];
    const last = [ai, crm, fu].filter(Boolean).map((a) => secsBetween(l.created_at, a!.at)).filter((s) => s < 900);
    return { l, steps, secs: last.length === 3 ? Math.round(Math.max(...last)) : null, fresh: activity.some((a) => a.lead_id === l.lead_id && fresh.has(a.at + a.title)) };
  });

  const list = (ls: Lead[]) => ls.map((l) => ({ key: l.lead_id, label: displayName(l.name), sub: l.service, value: l.stage || "New", lead: l.lead_id }));
  const drills: Record<string, Drill> = {
    week: { title: "Leads this week", note: "Everyone who got in touch in the last 7 days.", rows: list(week) },
    speed: { title: "Time to first score", note: "Seconds from the form being sent to the AI score.", rows: speeds.map(({ l, s }) => ({ key: l.lead_id, label: displayName(l.name), sub: ago(l.created_at, now), value: `${Math.round(s)} s`, lead: l.lead_id })) },
    booked: { title: "Leads with a visit", note: `${booked.length} of ${leads.length} leads have a visit in the calendar.`, rows: list(booked) },
    all: { title: "All leads", note: "Every lead in the CRM.", rows: list(leads) },
    scored: { title: "Scored by AI", note: "Each lead gets a score from 0 to 100.", rows: scored.map((l) => ({ key: l.lead_id, label: displayName(l.name), sub: l.service, value: String(l.score), lead: l.lead_id })) },
    called: { title: "Called by Ava", note: "Leads who spoke with the AI receptionist.", rows: list(called) },
    calls: { title: "Ava’s calls", note: `${calls.length} calls, ${mins} minutes in total.`, rows: calls.map((c) => ({ key: c.call_id, label: displayName(c.name), sub: c.outcome, value: mmss(c.duration_secs), lead: byId(c.lead_id) ? c.lead_id : undefined })) },
  };

  return (
    <>
      <div className="top">
        <div>
          <p className="sub">{dayLabel(new Date(now).toISOString())}</p>
          <h1>Today</h1>
        </div>
        <div className="stats">
          <button className="stat" onClick={() => onDrill(drills.week)}><b>{week.length}</b><span>leads this week</span></button>
          <button className="stat" onClick={() => onDrill(drills.speed)}><b>{avg === null ? "–" : `${avg} s`}</b><span>to first score</span></button>
          <button className="stat" onClick={() => onDrill(drills.booked)}><b>{leads.length ? `${Math.round((booked.length / leads.length) * 100)}%` : "–"}</b><span>booked a visit</span></button>
        </div>
      </div>

      <div className="today">
        <section className="card todo" aria-labelledby="t-todo">
          <div className="card-h"><h2 id="t-todo">Follow up<span className="n">{waiting.length}</span></h2>{waiting.length > 3 && <button className="textbtn" onClick={() => go("leads")}>See all leads</button>}</div>
          <div className="rows">
            {queued.length > 0 && (
              <div className="row alert-row">
                <span className="avatar"><AlertTriangle size={18} /></span>
                <div><b>{queued.length} {queued.length === 1 ? "lead is" : "leads are"} waiting for the CRM</b><small>Saved here. Sent again every 2 minutes.</small></div>
                <button className="btn sm" onClick={() => go("automations")}>See the queue</button>
              </div>
            )}
            {waiting.slice(0, queued.length ? 2 : 3).map((l) => (
              <div className="row" key={l.lead_id}>
                <Avatar name={l.name} />
                <div className="cut"><b className="cut">{displayName(l.name)} <Live on={!l.sample} /></b><small className="cut">{l.service}</small></div>
                <Score lead={l} brief />
                <div className="next cut"><span className="cut">{l.next_action || "Decide the next step"}</span><small>Arrived {ago(l.created_at, now)}</small></div>
                <button className="btn sm soft up" onClick={() => onCallLead(l)} aria-label={`Call ${displayName(l.name)} with Ava`}><PhoneCall size={15} /> <span>Call<span className="xtra"> with Ava</span></span></button>
                <button className="hitarea" onClick={() => onOpenLead(l.lead_id)} aria-label={`Open ${displayName(l.name)}`} />
              </div>
            ))}
          </div>
          {!waiting.length && !queued.length && <div className="empty"><p>Nobody is waiting. New leads show up here.</p><button className="btn sm soft" onClick={onTestLead}>Send a test lead</button></div>}
        </section>

        <section className="ava" aria-labelledby="t-ava">
          <div className="ava-head">
            <span className="avatar night"><AudioLines size={20} /></span>
            <div><h2 id="t-ava">Ava</h2><small>AI receptionist</small></div>
            <button className="btn primary" onClick={onCall}><PhoneCall size={17} /> Call the clinic</button>
          </div>
          <div className="ava-body">
            <button className="ava-num" onClick={() => onDrill(drills.calls)}>
              <DotNumber text={calls.length ? `${Math.round((won / calls.length) * 100)}%` : "-"} />
              <span>{calls.length ? <>{won} of {calls.length} calls<br />ended in a visit</> : "No calls yet"}</span>
            </button>
            <div>
              <CallBars calls={recent.map((c) => ({ id: c.call_id, secs: Number(c.duration_secs) || 0, len: mmss(c.duration_secs), won: c.outcome === "Booked", title: displayName(c.name), sub: `${mmss(c.duration_secs)} min, ${c.outcome.toLowerCase()}` }))} onPick={(id) => { const c = calls.find((x) => x.call_id === id); if (c && byId(c.lead_id)) onOpenLead(c.lead_id); else go("calls"); }} />
              <div className="key"><span>Call length</span><span><i className="won" />Booked</span><span><i />Other</span></div>
            </div>
          </div>
        </section>

        <section className="card half" aria-labelledby="t-fun">
          <div className="card-h"><h2 id="t-fun">From lead to visit</h2></div>
          <Funnel onPick={(id) => onDrill(drills[id])} steps={[
            { id: "all", label: "Leads", n: leads.length, color: "var(--s-new)" },
            { id: "scored", label: "Scored", n: scored.length, color: "#2b93d6" },
            { id: "called", label: "Called", n: called.length, color: "var(--s-contacted)" },
            { id: "booked", label: "Booked", n: booked.length, color: "var(--s-booked)" },
          ]} />
        </section>

        <section className="card half" aria-labelledby="t-vis">
          <div className="card-h"><h2 id="t-vis">Next visits</h2><button className="textbtn" onClick={() => go("bookings")}>Open calendar</button></div>
          {days.map((d) => (
            <div className="daygroup" key={d}>
              <h3>{dayName(d, shown.find((a) => dayKey(a.start) === d)!.start)}</h3>
              <div className="rows">
                {shown.filter((a) => dayKey(a.start) === d).map((a) => (
                  <div className="row visit" key={a.appt_id}>
                    <span className="t">{time(a.start)}</span>
                    <div className="cut"><b className="cut">{displayName(a.name)} <Live on={!a.sample} /></b><small className="cut">{a.service}</small></div>
                    {a.lead_id && <button className="hitarea" onClick={() => onOpenLead(a.lead_id)} aria-label={`Open ${displayName(a.name)}`} />}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {!shown.length && <div className="empty"><p>No visits yet. Call the clinic and book one.</p></div>}
        </section>

        <section className="card" aria-labelledby="t-run">
          <div className="card-h"><h2 id="t-run">Done automatically</h2><span className="muted">Time taken</span></div>
          <div className="rows">
            {!runs.length && <p className="muted">Nothing has run yet.</p>}
            {runs.map(({ l, steps, secs, fresh: isNew }) => (
              <div className={`row run${isNew ? " fresh" : ""}`} key={l.lead_id}>
                <div className="cut"><b className="cut">{displayName(l.name)}</b><small>{ago(l.created_at, now)}</small></div>
                <span className="pips" role="img" onClick={() => onOpenLead(l.lead_id)} aria-label={steps.map((s) => `${s.label}: ${s.done ? "done" : "not yet"}`).join(", ")}>
                  {steps.map((s, i) => { const running = !s.done && !s.warn && steps[i - 1]?.done && now - new Date(l.created_at).getTime() < 90000; return <span key={i} title={s.label} className={`pip${s.warn ? " warn" : s.done ? " done" : running ? " now" : ""}`}>{running ? <Loader2 size={14} className="spin" /> : <s.icon size={14} strokeWidth={2} />}</span>; })}
                </span>
                <span className="secs">{secs === null ? "–" : secs < 90 ? `${secs} s` : `${Math.round(secs / 60)} min`}</span>
                <button className="hitarea" onClick={() => onOpenLead(l.lead_id)} aria-label={`Open ${displayName(l.name)}`} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
