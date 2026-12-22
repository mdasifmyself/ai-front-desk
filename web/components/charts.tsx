"use client";
import { useState } from "react";

/* 5 x 7 dot-matrix figures: the one signature number on the night card. */
const GLYPH: Record<string, string> = {
  "0": "01110100011000110001100011000101110", "1": "00100011000010000100001000010001110", "2": "01110100010000100010001000100011111",
  "3": "11111000100010000010000011000101110", "4": "00010001100101010010111110001000010", "5": "11111100001111000001000011000101110",
  "6": "00110010001000011110100011000101110", "7": "11111000010001000100010000100001000", "8": "01110100011000101110100011000101110",
  "9": "01110100011000101111000010001001100", "%": "11000110010001000100010001001100011", "-": "00000000000000011111000000000000000",
};
export function DotNumber({ text }: { text: string }) {
  const chars = [...text].filter((c) => GLYPH[c]);
  const step = 10, gap = 1.4;
  const w = chars.length * 5 * step + (chars.length - 1) * gap * step;
  return (
    <svg className="dots" viewBox={`0 0 ${w} ${7 * step}`} role="img" aria-label={text}>
      {chars.map((c, k) => [...GLYPH[c]].map((on, i) => (
        <circle key={`${k}-${i}`} cx={k * (5 + gap) * step + (i % 5) * step + step / 2} cy={Math.floor(i / 5) * step + step / 2} r={on === "1" ? 4.2 : 1.2} fill={on === "1" ? "#fff" : "rgb(255 255 255 / 0.16)"} />
      )))}
    </svg>
  );
}

export type CallBar = { id: string; secs: number; len: string; won: boolean; title: string; sub: string };
export function CallBars({ calls, onPick }: { calls: CallBar[]; onPick: (id: string) => void }) {
  const [tip, setTip] = useState<{ x: number; y: number; c: CallBar } | null>(null);
  const max = Math.max(60, ...calls.map((c) => c.secs));
  const peak = calls.findIndex((c) => c.secs === max);
  const show = (e: React.SyntheticEvent<HTMLElement>, c: CallBar) => { const b = (e.currentTarget.querySelector("i") || e.currentTarget).getBoundingClientRect(); setTip({ x: b.left + b.width / 2, y: b.top, c }); };
  return (
    <div className="callbars" onMouseLeave={() => setTip(null)}>
      {calls.map((c, i) => (
        <button key={c.id} className={`callbar${c.won ? " won" : ""}`} style={{ "--h": `${Math.max(4, (c.secs / max) * 84)}%`, "--d": `${i * 45}ms` } as React.CSSProperties}
          onMouseEnter={(e) => show(e, c)} onFocus={(e) => show(e, c)} onBlur={() => setTip(null)} onClick={() => { setTip(null); onPick(c.id); }} aria-label={`${c.title}: ${c.sub}`}>{i === peak && <em>{c.len}</em>}<i /></button>
      ))}
      {tip && <span className="tip" style={{ left: tip.x, top: tip.y }}><b>{tip.c.title}</b><span>{tip.c.sub}</span></span>}
    </div>
  );
}

export type Step = { id: string; label: string; n: number; color: string };
export function Funnel({ steps, onPick }: { steps: Step[]; onPick: (id: string) => void }) {
  const max = Math.max(1, ...steps.map((s) => s.n));
  return (
    <div className="funnel">
      {steps.map((s, i) => (
        <button key={s.id} className="fcol" onClick={() => onPick(s.id)} aria-label={`${s.label}: ${s.n}`}>
          <b>{s.n}</b>
          <span className="track"><i style={{ "--h": `${s.n ? Math.max(3, (s.n / max) * 100) : 0}%`, "--c": s.color, "--d": `${i * 70}ms` } as React.CSSProperties} /></span>
          <span className="l">{s.label}</span>
        </button>
      ))}
    </div>
  );
}

export function SegBar({ parts }: { parts: { label: string; n: number; color: string; hatched?: boolean }[] }) {
  const shown = parts.filter((p) => p.n > 0);
  return (
    <>
      <div className="segbar" role="img" aria-label={shown.map((p) => `${p.label} ${p.n}`).join(", ")}>
        {shown.map((p) => <i key={p.label} className={p.hatched ? "hatched" : ""} style={{ "--n": p.n, "--c": p.color } as React.CSSProperties} />)}
      </div>
      <div className="legend">{shown.map((p) => <span key={p.label}><i className={p.hatched ? "hatched" : ""} style={{ "--c": p.color } as React.CSSProperties} />{p.n} {p.label}</span>)}</div>
    </>
  );
}
