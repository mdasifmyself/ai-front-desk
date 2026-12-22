"use client";
import { useRef, useState, useEffect } from "react";
import { ArrowUp, CalendarCheck, Loader2, ListFilter } from "lucide-react";
import { SegBar } from "./charts";

type Msg = { role: "user" | "assistant"; content: string; tag?: string };
type Result = { index: number; label: string; reply_needed: boolean; reply: string; reason: string };

const SUGGEST = ["Do you take Cigna insurance?", "How much is teeth whitening?", "Any free times tomorrow afternoon?", "Do you do laser gum surgery?"];
const SAMPLE_COMMENTS = [
  { author: "Nadia R.", text: "How much is teeth whitening? Do you take Delta Dental?" },
  { author: "FollowerBoost", text: "Get 10k real followers today!!! DM us now" },
  { author: "Karim H.", text: "Best dentist in town, thank you Dr. Carter!" },
  { author: "Joy M.", text: "Waited 40 minutes past my appointment yesterday. Not happy." },
  { author: "Mike T.", text: "Who's watching the game tonight?" },
  { author: "Lena S.", text: "Can I book a check-up for my 7-year-old this Saturday?" },
];
const LABEL: Record<string, string> = { enquiry: "Enquiry", booking_request: "Booking request", complaint: "Complaint", praise: "Praise", spam: "Spam", off_topic: "Off-topic" };
const LABEL_CLS: Record<string, string> = { enquiry: "info", booking_request: "info", complaint: "warn", praise: "ok", spam: "bad", off_topic: "" };

export default function InboxView({ boost }: { boost: (ms?: number) => void }) {
  return (
    <>
      <div className="top"><h1>Messages</h1></div>
      <div className="inbox">
        <Chat boost={boost} />
        <Comments />
      </div>
    </>
  );
}

function Chat({ boost }: { boost: (ms?: number) => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: "Hi! I’m Ava from Lakeview Dental Clinic. Ask me anything, or book a visit right here." }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const leadId = useRef("L-W" + Date.now().toString(36).toUpperCase().slice(-5));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);

  const send = async (t: string) => {
    const message = t.trim();
    if (!message || busy) return;
    const history = msgs.slice(1).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: "user", content: message }]);
    setText(""); setBusy(true);
    const d = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lead_id: leadId.current, message, history }) })
      .then((r) => r.json()).catch(() => ({ ok: false }));
    const tag = d.booked ? "Booked in the calendar" : d.action === "check_availability" ? "Real free times from the calendar" : d.action === "request_callback" ? "Callback task created" : "";
    setMsgs((m) => [...m, { role: "assistant", content: d.reply || "Sorry, I could not answer just now. Please try again.", tag }]);
    setBusy(false);
    boost(15000);
  };

  return (
    <section className="card chat" aria-label="WhatsApp chat">
      <div className="chat-h">
        <span className="avatar">LD</span>
        <div><h2>Lakeview Dental</h2><small>{busy ? "Ava is typing" : "Ava answers here"}</small></div>
        <span className="wa-mark"><WhatsApp /> WhatsApp</span>
      </div>
      <div className="chat-m" ref={box} aria-live="polite">
        {msgs.map((m, i) => <div key={i} className={`msg ${m.role === "user" ? "out" : "in"}`}>{m.content}{m.tag && <span className="did"><CalendarCheck size={15} />{m.tag}</span>}</div>)}
        {busy && <div className="msg in typing" aria-label="Ava is typing"><i /><i /><i /></div>}
      </div>
      <div className="suggest">{SUGGEST.map((s) => <button key={s} onClick={() => send(s)} disabled={busy}>{s}</button>)}</div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write as a patient" aria-label="Message" maxLength={600} />
        <button className="round" type="submit" aria-label="Send" disabled={busy || !text.trim()}><ArrowUp size={20} /></button>
      </form>
    </section>
  );
}

const WhatsApp = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="#1f9d55" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>;

function Comments() {
  const [list, setList] = useState(SAMPLE_COMMENTS);
  const [res, setRes] = useState<Result[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [mine, setMine] = useState("");

  const run = async (items = list) => {
    setBusy(true); setErr("");
    const d = await fetch("/api/comments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ comments: items }) })
      .then((r) => r.json()).catch(() => ({ ok: false }));
    if (d.ok) setRes(d.results); else setErr(d.error || "The AI is busy. Please try again.");
    setBusy(false);
  };
  const add = () => {
    if (!mine.trim()) return;
    const next = [{ author: "You", text: mine.trim().slice(0, 300) }, ...list].slice(0, 10);
    setList(next); setMine(""); setRes(null); run(next);
  };
  const replies = res ? res.filter((r) => r.reply_needed).length : 0;
  const spam = res ? res.filter((r) => !r.reply_needed && r.label === "spam").length : 0;

  return (
    <section className="card comments" aria-label="Facebook comments">
      <div className="card-h">
        <h2>Facebook comments<span className="n">{list.length}</span></h2>
        <button className={`btn sm ${res ? "soft" : "primary"}`} onClick={() => run()} disabled={busy}>{busy ? <Loader2 size={16} className="spin" /> : <ListFilter size={16} />} {busy ? "Sorting" : res ? "Sort again" : "Sort with AI"}</button>
      </div>
      {res && <SegBar parts={[
        { label: "to answer", n: replies, color: "var(--s-contacted)" },
        { label: "spam", n: spam, color: "var(--bad-fill)" },
        { label: "no answer needed", n: list.length - replies - spam, color: "var(--s-lost)", hatched: true },
      ]} />}
      {err && <p className="err" role="alert" style={{ marginBottom: 10 }}>{err}</p>}
      <div className="cmts">
        {list.map((c, i) => {
          const r = res?.find((x) => x.index === i);
          return (
            <div className={`cmt${r && !r.reply_needed ? " skip" : ""}`} key={i + c.text}>
              <b>{c.author}</b>
              {r && <span className={`chip ${LABEL_CLS[r.label] || ""}`}>{LABEL[r.label] || r.label}</span>}
              <p>{c.text}</p>
              {r?.reply_needed && r.reply && <p className="reply"><span className="sr">AI answer: </span>{r.reply}</p>}
              {r && !r.reply_needed && r.reason && <span className="why">{r.reason}</span>}
            </div>
          );
        })}
      </div>
      <form className="testrow" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="field" value={mine} onChange={(e) => setMine(e.target.value)} placeholder="Write a comment to test" aria-label="Your comment" maxLength={300} />
        <button className="btn soft" type="submit" disabled={busy || !mine.trim()}>Test it</button>
      </form>
    </section>
  );
}
