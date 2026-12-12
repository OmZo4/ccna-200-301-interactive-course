import React, { useState } from 'react';
import type { TroubleLab } from '../types';
import { Topology } from './Topology';
import { highlightIOS, Md, Inline } from '../md';
import { toggle, useStore } from '../store';

function matchCmd(input: string, cmds: string[]): string | null {
  const it = input.trim().toLowerCase().split(/\s+/);
  for (const c of cmds) {
    const ct = c.toLowerCase().split(/\s+/);
    if (ct.length !== it.length) continue;
    if (ct.every((w, i) => w.startsWith(it[i]) || it[i] === w)) return c;
  }
  return null;
}

export default function TroubleLabView({ lab }: { lab: TroubleLab }) {
  const devices = Object.keys(lab.outputs);
  const [dev, setDev] = useState(devices[0]);
  const [log, setLog] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [hints, setHints] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const solved = useStore((s) => !!s.labsSolved[lab.id]);
  const label = (id: string) => lab.topo.nodes.find((n) => n.id === id)?.label ?? id;

  const run = (cmd: string) => {
    const kind = lab.topo.nodes.find((n) => n.id === dev)?.kind;
    const isHost = kind === 'pc' || kind === 'server';
    const p = isHost ? `${label(dev)}> ` : `${label(dev)}#`;
    const cmds = Object.keys(lab.outputs[dev]);
    const m = matchCmd(cmd, cmds);
    const out = m ? lab.outputs[dev][m] : `% Not available in this lab. Commands you can run on ${label(dev)}: ${cmds.join(', ')}`;
    setLog((l) => [...l, p + (m ?? cmd), out, '']);
    setTyped('');
  };

  const choose = (i: number) => {
    setPick(i);
    if (i === lab.correct) { setRevealed(true); toggle('labsSolved', lab.id, true); }
  };

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <div className="grid-bg bg-slate-100/60 dark:bg-ink-950/60 p-2 overflow-x-auto scroll-thin">
          <div style={{ minWidth: 560 }}><Topology {...lab.topo} selected={dev} onNode={(id) => devices.includes(id) && setDev(id)} /></div>
        </div>
        <div className="p-4 border-t border-slate-200 dark:border-ink-700">
          <div className="label mb-1">Symptoms reported</div>
          <Md src={lab.symptoms} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-ink-700 bg-slate-50 dark:bg-ink-850">
          <span className="label">Investigate on</span>
          {devices.map((d) => (
            <button key={d} onClick={() => setDev(d)} className={`chip px-2 py-1 ${d === dev ? 'bg-cyan-500 text-ink-950' : 'bg-slate-200 dark:bg-ink-700'}`}>{label(d)}</button>
          ))}
          <span className="ml-auto chip bg-amber-500/15 text-amber-600 dark:text-amber-300">Pre-recorded outputs</span>
        </div>
        <div className="px-3 py-2 flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-ink-700">
          {Object.keys(lab.outputs[dev]).map((c) => (
            <button key={c} onClick={() => run(c)} className="font-mono text-[11.5px] px-2 py-1 rounded-md border border-slate-300 dark:border-ink-600 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-300">{c}</button>
          ))}
        </div>
        <div className="bg-[#050913] p-3 font-mono text-[12px] text-slate-300 h-80 overflow-y-auto scroll-thin">
          {log.length === 0 && <div className="text-slate-500">Pick a device, then run commands (tap or type, abbreviations work). Outputs are captured from the broken network.</div>}
          <pre className="whitespace-pre-wrap">{highlightIOS(log.join('\n'))}</pre>
        </div>
        <div className="flex gap-2 px-3 py-2 border-t border-slate-200 dark:border-ink-700">
          <input value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && typed && run(typed)} placeholder={`type a command on ${label(dev)}…`} className="flex-1 rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1 font-mono text-sm" spellCheck={false} autoCapitalize="off" />
          <button className="btn-primary !py-1" onClick={() => typed && run(typed)}>Run</button>
          <button className="btn-ghost !py-1" onClick={() => setLog([])}>Clear</button>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center gap-2">
          <div className="label">Hints</div>
          <button className="btn-ghost !py-0.5 !text-xs ml-auto" disabled={hints >= lab.hints.length} onClick={() => setHints(hints + 1)}>Reveal a hint ({hints}/{lab.hints.length})</button>
        </div>
        <ol className="mt-2 ml-5 list-decimal text-[13.5px] space-y-1">{lab.hints.slice(0, hints).map((h) => <li key={h}><Inline text={h} /></li>)}</ol>
      </div>

      <div className="card p-4">
        <div className="label mb-2">Your diagnosis — what is the root cause?</div>
        <div className="space-y-2">
          {lab.causes.map((c, i) => {
            const show = pick === i || (revealed && i === lab.correct);
            const cls = !show ? 'border-slate-200 dark:border-ink-600 hover:border-cyan-500/60' : i === lab.correct ? 'border-emerald-500 bg-emerald-500/10' : 'border-rose-500 bg-rose-500/10';
            return (
              <button key={i} onClick={() => choose(i)} className={`w-full text-left rounded-lg border px-3 py-2 text-[14px] ${cls}`}>
                <Inline text={c.t} />
                {show && <div className="text-[12.5px] mt-1 text-slate-600 dark:text-slate-400"><Inline text={c.why} /></div>}
              </button>
            );
          })}
        </div>
        {!revealed && <button className="btn-ghost mt-3 !text-xs" onClick={() => setRevealed(true)}>I give up — show the solution</button>}
      </div>

      {revealed && (
        <div className="card p-4 fade-in border-emerald-500/40">
          <div className="flex items-center gap-2"><div className="label">Solution</div>{solved && <span className="chip bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">Solved ✓</span>}</div>
          <Md src={lab.solution} />
          <div className="label mt-3">Commands to fix it</div>
          <Md src={'~~~ios\n' + lab.fix + '\n~~~'} />
          <div className="label mt-3">Why it happened</div>
          <Md src={lab.why} />
        </div>
      )}
    </div>
  );
}
