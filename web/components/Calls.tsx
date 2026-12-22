"use client";
import { useEffect, useRef, useState } from "react";
import { useConversation } from "@elevenlabs/react";
import { PhoneCall, PhoneOff, Mic, MicOff, PhoneIncoming, Loader2, CalendarSearch, CalendarCheck, Database, MessageCircle, Check, ChevronDown, ListChecks, CalendarX2, TriangleAlert, FileText } from "lucide-react";
import type { CallTarget, Snapshot } from "@/lib/types";
import { Avatar, Live, Seg, useGlide } from "./ui";
import { ago, cap, displayName, mmss } from "@/lib/format";

type Line = { role: "agent" | "user"; message: string };
type Summary = { outcome: string; sentiment: string; summary: string; next_action: string; followup: string; booked: boolean };
type Job = { id: string; todo: string; did: string; about: string; icon: React.ElementType; always?: boolean };
const JOBS: Job[] = [
  { id: "check_availability", todo: "Check free times", did: "Checked free times", about: "In the clinic’s own calendar", icon: CalendarSearch, always: true },
  { id: "book_appointment", todo: "Book the visit", did: "Booked the visit", about: "30 minutes, never a taken time", icon: CalendarCheck, always: true },
  { id: "save_caller_details", todo: "Save details to the CRM", did: "Saved details to the CRM", about: "Name, phone and what they need", icon: Database, always: true },
  { id: "find_booking", todo: "", did: "Looked up a booking", about: "", icon: CalendarSearch },
  { id: "cancel_appointment", todo: "", did: "Cancelled a visit", about: "", icon: CalendarX2 },
  { id: "request_callback", todo: "", did: "Asked a person to call back", about: "", icon: ListChecks },
];

export default function Calls({ snap, now, target, setTarget, boost, reload, onOpenLead }: {
  snap: Snapshot; now: number; target: CallTarget; setTarget: (t: CallTarget) => void; boost: (ms?: number) => void; reload: () => void; onOpenLead: (id: string) => void;
}) {
  const [phase, setPhase] = useState<"idle" | "connecting" | "live" | "processing" | "done">("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [tools, setTools] = useState<{ name: string; error: boolean }[]>([]);
  const [err, setErr] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const ctx = useRef<{ leadId: string; direction: string; startedAt: string; convId: string; done: boolean } | null>(null);
  const linesRef = useRef<Line[]>([]);
  const toolsRef = useRef<string[]>([]);
  const scroller = useRef<HTMLDivElement>(null);

  const finish = async () => {
    const c = ctx.current;
    if (!c || c.done) return;
    c.done = true;
    setPhase("processing");
    const secs = Math.round((Date.now() - new Date(c.startedAt).getTime()) / 1000);
    try {
      const r = await fetch("/api/call-ended", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation_id: c.convId, lead_id: c.leadId, direction: c.direction, started_at: c.startedAt, duration_secs: secs, transcript: linesRef.current, tools: toolsRef.current }),
      });
      const d = await r.json();
      if (d.ok) setSummary(d); else setErr(d.error || "The call summary is not ready. It will appear in the call history.");
    } catch { setErr("The call summary is not ready. It will appear in the call history."); }
    setPhase("done");
    reload();
    boost(20000);
  };

  const conv = useConversation({
    onConnect: ({ conversationId }) => { if (ctx.current) ctx.current.convId = conversationId; setPhase("live"); },
    onDisconnect: () => { finish(); },
    onMessage: (m) => {
      const role = (m.role === "agent" || m.source === "ai") ? "agent" : "user";
      const line = { role, message: m.message } as Line;
      linesRef.current = [...linesRef.current, line];
      setLines(linesRef.current);
    },
    onAgentToolResponse: (p) => {
      const t = p as { tool_name?: string; is_error?: boolean };
      if (!t.tool_name) return;
      toolsRef.current = [...toolsRef.current, t.tool_name];
      setTools((x) => [...x, { name: t.tool_name!, error: !!t.is_error }]);
      reload();
    },
    onError: (message) => setErr(typeof message === "string" ? message : "The call dropped."),
  });

  const start = async () => {
    if (phase === "connecting" || phase === "live" || phase === "processing") return;
    setErr(""); setSummary(null); setLines([]); setTools([]); setElapsed(0);
    linesRef.current = []; toolsRef.current = [];
    setPhase("connecting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {
      setErr("Please allow the microphone so you can talk to the AI receptionist."); setPhase("idle"); return;
    }
    const l = target.lead;
    const r = await fetch("/api/voice-session", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(target.direction === "outbound" && l ? { direction: "outbound", lead_id: l.lead_id, name: l.name, service: l.service, message: l.message } : { direction: "inbound" }),
    }).then((x) => x.json()).catch(() => ({ ok: false, error: "Could not start the call." }));
    if (!r.ok) { setErr(r.error); setPhase("idle"); return; }
    ctx.current = { leadId: r.leadId, direction: target.direction, startedAt: new Date().toISOString(), convId: "", done: false };
    boost(300000);
    try {
      conv.startSession({ signedUrl: r.signedUrl, dynamicVariables: r.dynamicVariables, connectionType: "websocket" });
    } catch { setErr("Could not connect the call."); setPhase("idle"); }
  };

  const end = () => { conv.endSession(); setTimeout(() => finish(), 1200); };

  useEffect(() => {
    if (target.autoStart) { setTarget({ ...target, autoStart: false }); start(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  useEffect(() => {
    if (phase !== "live") return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - new Date(ctx.current!.startedAt).getTime()) / 1000)), 1000);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight }); }, [lines]);

  const busy = phase === "connecting" || phase === "live" || phase === "processing";
  const out = target.direction === "outbound";
  const lead = out ? target.lead : undefined;
  const people = snap.leads.filter((l) => l.name).slice(0, 12);
  const choose = (id: string) => { const l = people.find((x) => x.lead_id === id); setTarget(l ? { direction: "outbound", lead: l } : { direction: "inbound" }); if (phase === "done") { setPhase("idle"); setSummary(null); setLines([]); setTools([]); setErr(""); } };
  const picked = lead?.lead_id || "in";
  const pick = useGlide<HTMLDivElement>(picked + people.length);
  const state = {
    idle: out ? "Ava rings, you answer as this person" : "You call as a new patient",
    connecting: "Connecting", live: `${conv.isSpeaking ? "Ava is speaking" : "Ava is listening"}, ${mmss(elapsed)}`,
    processing: "Call ended. Ava is writing the notes.", done: `Call ended after ${mmss(elapsed)}`,
  }[phase];
  const used = (id: string) => tools.filter((t) => t.name === id);
  const c = ctx.current;
  const detail = (kind: string) => (c ? snap.activity.find((a) => a.lead_id === c.leadId && a.at >= c.startedAt && a.kind === kind)?.detail : undefined);
  const jobs = JOBS.filter((j) => j.always || used(j.id).length > 0);

  return (
    <>
      <div className="top"><h1>Calls</h1></div>

      <div className="callgrid">
        <section className="card pickcard">
          <div className="card-h" style={{ marginBottom: 6 }}><h2>Who is calling</h2></div>
          <div className="pick" ref={pick}>
            <i className="glide" aria-hidden="true" />
            <button data-on={!out} aria-pressed={!out} disabled={busy} onClick={() => choose("")}>
              <span className="avatar"><PhoneIncoming size={17} /></span><span className="cut"><b>You call the clinic</b><small>As a new patient</small></span>
            </button>
            <h3>Or Ava calls a lead</h3>
            {people.map((l) => (
              <button key={l.lead_id} data-on={picked === l.lead_id} aria-pressed={picked === l.lead_id} disabled={busy} onClick={() => choose(l.lead_id)}>
                <Avatar name={l.name} /><span className="cut"><b className="cut">{displayName(l.name)}</b><small className="cut">{l.service}</small></span>
              </button>
            ))}
          </div>
        </section>

        <section className="card stagecard" aria-label="The call">
          <div className="stagecall">
            <Wave live={phase === "live"} you={phase === "live" && !conv.isSpeaking} read={() => (conv.isSpeaking ? { bins: conv.getOutputByteFrequencyData(), vol: conv.getOutputVolume() } : { bins: conv.getInputByteFrequencyData(), vol: conv.getInputVolume() })} />
            <h2>{lead ? displayName(lead.name) : "Lakeview Dental Clinic"}</h2>
            <p aria-live="polite">{state}</p>
            <div className="actions">
              {(phase === "idle" || phase === "done") && <button className="btn primary lg" onClick={start}><PhoneCall size={18} /> {phase === "done" ? "Call again" : out ? "Take Ava’s call" : "Start the call"}</button>}
              {phase === "connecting" && <button className="btn on-night lg" disabled><Loader2 size={18} className="spin" /> Connecting</button>}
              {phase === "live" && <>
                <button className="btn on-night lg" onClick={() => conv.setMuted(!conv.isMuted)} aria-pressed={conv.isMuted}>{conv.isMuted ? <MicOff size={18} /> : <Mic size={18} />} {conv.isMuted ? "Unmute" : "Mute"}</button>
                <button className="btn red lg" onClick={end}><PhoneOff size={18} /> End call</button>
              </>}
              {phase === "processing" && <button className="btn on-night lg" disabled><Loader2 size={18} className="spin" /> Saving the call</button>}
            </div>
            {err && <p className="err" role="alert">{err}</p>}
          </div>
          <div className="transcript" ref={scroller} aria-live="polite">
            {!lines.length && <div className="brief">
              <label className="callfor"><span className="sr">Who is calling</span><select className="field" value={picked} disabled={busy} onChange={(e) => choose(e.target.value)}><option value="in">You call the clinic</option>{people.map((l) => <option key={l.lead_id} value={l.lead_id}>Ava calls {displayName(l.name)}</option>)}</select></label>
              {lead ? <>
                <h3>Ava already knows</h3>
                <dl className="kv"><dt>Needs</dt><dd>{lead.service}</dd>{lead.temperature && <><dt>Score</dt><dd>{lead.score}, {lead.temperature}</dd></>}{lead.message && <><dt>Wrote</dt><dd>{lead.message}</dd></>}</dl>
              </> : <>
                <h3>Try saying</h3>
                <ul className="tips"><li>I’d like a cleaning on Thursday afternoon.</li><li>How much is teeth whitening?</li><li>Do you take Cigna insurance?</li></ul>
              </>}
              <p className="muted">Runs in your browser, up to 3 minutes.</p>
            </div>}
            {lines.map((l, i) => <div key={i} className={`bubble ${l.role === "agent" ? "ai" : "user"}`}><span className="sr">{l.role === "agent" ? "Ava: " : "Caller: "}</span>{l.message}</div>)}
          </div>
        </section>

        <div className="stack callside">
          <section className="card">
            <div className="card-h"><h2>What Ava does</h2></div>
            <div className="checks">
              {jobs.map((j) => {
                const u = used(j.id), done = u.length > 0, bad = done && u[u.length - 1].error;
                const small = j.id === "book_appointment" && done && !bad ? detail("appointment") : undefined;
                return <div key={j.id} className={`check${bad ? " bad" : done ? " done" : ""}`}><span className="pd">{bad ? <TriangleAlert size={16} /> : done ? <Check size={17} strokeWidth={2.4} /> : <j.icon size={16} />}</span><span><b>{done ? j.did : j.todo}</b><small>{bad ? "Did not work this time" : small || j.about}</small></span></div>;
              })}
              <div className={`check${summary ? " done" : ""}`}><span className="pd">{summary ? <Check size={17} strokeWidth={2.4} /> : phase === "processing" ? <Loader2 size={16} className="spin" /> : <FileText size={16} />}</span><span><b>{summary ? "Wrote the call notes" : "Write the call notes"}</b><small>Outcome, mood and next step</small></span></div>
              <div className={`check${summary?.followup ? " done" : ""}`}><span className="pd">{summary?.followup ? <Check size={17} strokeWidth={2.4} /> : <MessageCircle size={16} />}</span><span><b>{summary?.followup ? "Wrote the WhatsApp follow-up" : "Write the WhatsApp follow-up"}</b><small>Ready to send after the call</small></span></div>
            </div>
          </section>
          {summary && (
            <section className="card stack" style={{ gap: 12 }}>
              <div className="card-h" style={{ margin: 0 }}><h2>Call notes</h2><span className={`chip ${summary.booked ? "ok" : ""}`}>{summary.outcome}</span></div>
              <p>{summary.summary}</p>
              <dl className="kv"><dt>Mood</dt><dd>{cap(summary.sentiment)}</dd><dt>Next step</dt><dd>{summary.next_action}</dd></dl>
              {summary.followup && <p className="wa">{summary.followup}</p>}
            </section>
          )}
        </div>
      </div>

      <History snap={snap} now={now} onOpenLead={onOpenLead} />
    </>
  );
}

type Level = { bins?: Uint8Array; vol: number };
const BARS = 36;
/* Sound level of whoever is speaking, read from the call itself. Flat when there is no call. */
function Wave({ live, you, read }: { live: boolean; you: boolean; read: () => Level }) {
  const box = useRef<HTMLDivElement>(null);
  const get = useRef(read);
  get.current = read;
  useEffect(() => {
    const bars = [...(box.current?.children || [])] as HTMLElement[];
    const rest = () => bars.forEach((b, i) => b.style.setProperty("--v", String(0.08 + 0.2 * Math.abs(Math.sin(i * 0.62)) * Math.sin((Math.PI * (i + 0.5)) / BARS))));
    if (!live) { rest(); return; }
    let raf = 0;
    const tick = () => {
      let l: Level = { vol: 0 };
      try { l = get.current(); } catch { /* the call has just ended */ }
      const loud = Math.min(1, Math.sqrt(l.vol || 0) * 1.25);
      bars.forEach((b, i) => {
        const k = Math.abs(i - (BARS - 1) / 2) / (BARS / 2);
        const bin = l.bins?.length ? l.bins[Math.floor(k * l.bins.length * 0.45)] / 255 : 0;
        b.style.setProperty("--v", String(Math.min(1, 0.08 + (0.55 * bin + 0.45 * loud * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7)))) * (1 - k * 0.55))));
      });
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [live]);
  return <div className={`wave${live ? " live" : ""}${you ? " you" : ""}`} ref={box} aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</div>;
}

type Pick = "all" | "booked" | "other";
function History({ snap, now, onOpenLead }: { snap: Snapshot; now: number; onOpenLead: (id: string) => void }) {
  const [open, setOpen] = useState("");
  const [show, setShow] = useState<Pick>("all");
  const won = snap.calls.filter((k) => k.outcome === "Booked").length;
  const list = snap.calls.filter((k) => show === "all" || (k.outcome === "Booked") === (show === "booked"));
  return (
    <section className="card hist">
      <div className="card-h"><h2>Past calls</h2>{snap.calls.length > 0 && <Seg label="Show" value={show} onChange={setShow} options={[{ id: "all", label: "All", n: snap.calls.length }, { id: "booked", label: "Booked", n: won }, { id: "other", label: "Other", n: snap.calls.length - won }]} />}</div>
      <div className="rows">
        {list.map((k) => {
          const on = open === k.call_id, turns = safeTurns(k.transcript);
          return (
            <div key={k.call_id}>
              <button className="row" aria-expanded={on} onClick={() => setOpen(on ? "" : k.call_id)}>
                <Avatar name={k.name} />
                <span className="cut"><b className="cut">{displayName(k.name)} <Live on={!k.sample} /></b>{!on && <small className="cut">{k.summary}</small>}</span>
                <span className="h-out"><span className={`chip ${k.outcome === "Booked" ? "ok" : ""}`}>{k.outcome}</span></span>
                <span className="num r h-len">{mmss(k.duration_secs)}</span>
                <span className="muted r h-ago">{ago(k.started_at, now)}</span>
                <ChevronDown size={18} className="chev" />
              </button>
              {on && <div className="more">
                <p>{k.summary}</p>
                {!k.sample && turns.length > 0 && <div className="turns">{turns.map((t, i) => <p key={i}><b>{t.role === "agent" ? "Ava" : "Caller"}:</b> {t.message}</p>)}</div>}
                {snap.leads.some((l) => l.lead_id === k.lead_id) && <div><button className="btn sm soft" onClick={() => onOpenLead(k.lead_id)}>Open {displayName(k.name)}</button></div>}
              </div>}
            </div>
          );
        })}
        {!list.length && <p className="muted" style={{ padding: 10 }}>No calls here yet.</p>}
      </div>
    </section>
  );
}

function safeTurns(s: string): Line[] {
  try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch { return []; }
}
