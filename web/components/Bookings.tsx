"use client";
import { useState } from "react";
import { CalendarCheck, ChevronLeft, ChevronRight, Clock, Coffee, PhoneCall, Siren, Undo2 } from "lucide-react";
import type { Appointment, Snapshot } from "@/lib/types";
import { Live } from "./ui";
import { dayKey, dayLabel, displayName, time } from "@/lib/format";
import clinic from "@/lib/clinic.json";

const DAY = 86400000;
const OPEN = 9, CLOSE = 18, SLOT = clinic.slot_minutes;
const part = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: clinic.timezone, ...o }).format(new Date(iso));
const minutes = (iso: string) => { const [h, m] = part(iso, { hour: "2-digit", minute: "2-digit", hour12: false }).split(":").map(Number); return (h % 24) * 60 + m; };
const slots = (mins: number) => (mins - OPEN * 60) / SLOT;
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const RULES = [
  { icon: Clock, t: "Monday to Saturday", s: "9 to 6, Saturday 9 to 2" },
  { icon: Coffee, t: "Lunch, 1 to 2 PM", s: "No visits in that hour" },
  { icon: CalendarCheck, t: `${SLOT}-minute visits`, s: "A time is never booked twice" },
  { icon: Undo2, t: "24 hours’ notice", s: "To cancel or move a visit" },
  { icon: Siren, t: "Same-day emergencies", s: "Danger signs go to 911" },
];

export default function Bookings({ snap, now, onOpenLead, onCall }: { snap: Snapshot; now: number; onOpenLead: (id: string) => void; onCall: () => void }) {
  const nowIso = new Date(now).toISOString();
  const dow = DOW.indexOf(part(nowIso, { weekday: "short" }));
  const closed = dow === 0 || (dow === 6 && minutes(nowIso) >= 14 * 60);
  const [shift, setShift] = useState(closed ? 1 : 0);
  const monday = now - ((dow + 6) % 7) * DAY + shift * 7 * DAY;
  const days = Array.from({ length: 6 }, (_, i) => new Date(monday + i * DAY).toISOString());
  const today = dayKey(nowIso);
  const on = (d: string) => snap.appointments.filter((a) => dayKey(a.start) === dayKey(d)).sort((a, b) => a.start.localeCompare(b.start));
  const booked = days.flatMap(on).filter((a) => a.status === "booked").length;
  const top = (n: number) => `calc(var(--slot) * ${n})`;
  const month = (iso: string) => part(iso, { month: "long" });
  const title = month(days[0]) === month(days[5]) ? `${part(days[0], { day: "numeric" })} to ${part(days[5], { day: "numeric", month: "long" })}` : `${part(days[0], { day: "numeric", month: "short" })} to ${part(days[5], { day: "numeric", month: "short" })}`;
  const coming = snap.appointments.filter((a) => dayKey(a.start) >= today).sort((a, b) => a.start.localeCompare(b.start));
  const comingDays = [...new Set(coming.map((a) => dayKey(a.start)))];
  const open = (a: Appointment) => { if (a.lead_id) onOpenLead(a.lead_id); };

  return (
    <>
      <div className="top">
        <h1>Visits</h1>
        <div className="actions"><button className="btn primary" onClick={onCall}><PhoneCall size={17} /> Book by phone with Ava</button></div>
      </div>
      <div className="weekgrid">
        <section className="card">
          <div className="card-h">
            <h2>{title}<span className="n">{booked} booked</span></h2>
            <div className="weeknav">
              {shift !== 0 && <button className="btn sm soft" onClick={() => setShift(0)}>This week</button>}
              <button className="round" onClick={() => setShift(shift - 1)} aria-label="Week before"><ChevronLeft size={18} /></button>
              <button className="round" onClick={() => setShift(shift + 1)} aria-label="Week after"><ChevronRight size={18} /></button>
            </div>
          </div>
          <div className="cal" key={shift}>
            <span />
            {days.map((d) => <div key={d} className={`cal-d${dayKey(d) === today ? " now" : ""}`}>{part(d, { weekday: "short" })}<b>{part(d, { day: "numeric" })}</b></div>)}
            <div className="cal-t" aria-hidden="true">{[9, 11, 13, 15, 17].map((h) => <span key={h} style={{ top: top((h - OPEN) * 2) }}>{h > 12 ? h - 12 : h} {h > 11 ? "PM" : "AM"}</span>)}</div>
            {days.map((d, i) => {
              const k = dayKey(d), end = i === 5 ? 14 : CLOSE, at = Math.max(0, Math.min(18, slots(minutes(nowIso))));
              return (
                <div className="cal-c" key={k} role="group" aria-label={dayLabel(d)}>
                  <span className="shut" style={{ top: top(8), height: top(2) }} title="Lunch, 1 to 2 PM" />
                  {end < CLOSE && <span className="shut" style={{ top: top((end - OPEN) * 2), bottom: 0 }} title="Closed" />}
                  {on(d).map((a) => <button key={a.appt_id} className={`cal-v cut${a.status === "booked" ? "" : " off"}`} style={{ top: `calc(${top(slots(minutes(a.start)))} + 1px)` }} onClick={() => open(a)} title={`${time(a.start)}, ${displayName(a.name)}, ${a.service}`} aria-label={`${time(a.start)}, ${displayName(a.name)}, ${a.service}${a.status === "booked" ? "" : ", cancelled"}`}><span className="num">{time(a.start).replace(/ [AP]M/, "")}</span> {displayName(a.name)}</button>)}
                  {(k < today || k === today) && <span className="gone" style={k < today ? { bottom: 0 } : { height: top(at) }} />}
                  {k === today && at > 0 && at < 18 && <span className="cal-now" style={{ top: top(at) }} />}
                </div>
              );
            })}
          </div>
          <div className="agenda">
            {comingDays.map((d) => (
              <div className="daygroup" key={d}>
                <h3>{dayLabel(coming.find((a) => dayKey(a.start) === d)!.start)}</h3>
                <div className="rows">
                  {coming.filter((a) => dayKey(a.start) === d).map((a) => (
                    <div className="row visit" key={a.appt_id}>
                      <span className="t">{time(a.start)}</span>
                      <div className="cut"><b className="cut">{displayName(a.name)} <Live on={!a.sample} /></b><small className="cut">{a.status === "booked" ? a.service : "Cancelled"}</small></div>
                      <button className="hitarea" onClick={() => open(a)} aria-label={`Open ${displayName(a.name)}`} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {!coming.length && <p className="muted">No visits are booked yet.</p>}
          </div>
        </section>
        <section className="card">
          <div className="card-h"><h2>Rules Ava follows</h2></div>
          <ul className="rules">{RULES.map((r) => <li key={r.t}><span className="fi"><r.icon size={17} /></span><div><b>{r.t}</b><small>{r.s}</small></div></li>)}</ul>
        </section>
      </div>
    </>
  );
}
