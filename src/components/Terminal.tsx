import React, { useEffect, useMemo, useRef, useState } from 'react';
import { completions, exec, prompt, runningConfig, SUPPORTED, type Device, type Session } from '../engine/ios';
import { highlightIOS, Md } from '../md';

export interface TermTask { text: string; check: (d: Device) => boolean }

export default function Terminal({
  make, tasks = [], suggestions = [], onAllDone, height = 380, title,
}: { make: () => Device; tasks?: TermTask[]; suggestions?: string[]; onAllDone?: () => void; height?: number; title?: string }) {
  const [dev, setDev] = useState<Device>(make);
  const sess = useRef<Session>({ mode: 'user', ctx: [] });
  const [lines, setLines] = useState<string[]>(() => [`[Simulated ${dev.model}] Type commands or tap a suggestion. "?" lists commands for the current mode.`, '', `${dev.hostname} con0 is now available`, '', 'Press RETURN to get started.', '']);
  const [input, setInput] = useState('');
  const [hist, setHist] = useState<string[]>([]);
  const [hi, setHi] = useState(-1);
  const [tick, setTick] = useState(0);
  const [panel, setPanel] = useState<'none' | 'run' | 'help'>('none');
  const scroller = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);

  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight }); }, [lines]);

  const done = useMemo(() => tasks.map((t) => { try { return t.check(dev); } catch { return false; } }), [tasks, dev, tick]);
  const allDone = tasks.length > 0 && done.every(Boolean);
  const fired = useRef(false);
  useEffect(() => { if (allDone && !fired.current) { fired.current = true; onAllDone?.(); } }, [allDone, onAllDone]);

  const run = (cmd: string) => {
    const p = prompt(dev, sess.current);
    const r = exec(dev, sess.current, cmd);
    setLines((l) => [...l, p + cmd, ...(r.out ? r.out.split('\n') : [])].slice(-600));
    if (cmd.trim()) setHist((h) => [...h, cmd]);
    setHi(-1);
    setInput('');
    setTick((x) => x + 1);
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { run(input); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (!hist.length) return; const n = hi < 0 ? hist.length - 1 : Math.max(0, hi - 1); setHi(n); setInput(hist[n]); }
    if (e.key === 'ArrowDown') { e.preventDefault(); if (hi < 0) return; const n = hi + 1; if (n >= hist.length) { setHi(-1); setInput(''); } else { setHi(n); setInput(hist[n]); } }
    if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.split(' ');
      if (parts.length === 1) {
        const c = completions(sess.current, parts[0]);
        if (c.length === 1) setInput(c[0] + ' ');
        else if (c.length > 1) setLines((l) => [...l, prompt(dev, sess.current) + input, c.join('  ')]);
      }
    }
    if (e.key === 'z' && e.ctrlKey) { e.preventDefault(); run('end'); }
  };

  const reset = () => {
    const nd = make();
    setDev(nd);
    sess.current = { mode: 'user', ctx: [] };
    setLines([`[Simulated ${nd.model}] Device reset to its starting configuration.`, '']);
    fired.current = false;
    setTick((x) => x + 1);
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-ink-700 bg-slate-50 dark:bg-ink-850">
        <span className="inline-flex gap-1.5 mr-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" /><span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" /><span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" /></span>
        <span className="text-xs font-mono text-slate-600 dark:text-slate-300">{title ?? `${dev.hostname} — console`}</span>
        <span className="chip bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">SIMULATED IOS</span>
        <div className="ml-auto flex gap-1.5">
          <button className={`btn-ghost !py-1 !text-xs ${panel === 'run' ? '!border-cyan-500' : ''}`} onClick={() => setPanel(panel === 'run' ? 'none' : 'run')}>Live config</button>
          <button className={`btn-ghost !py-1 !text-xs ${panel === 'help' ? '!border-cyan-500' : ''}`} onClick={() => setPanel(panel === 'help' ? 'none' : 'help')}>Supported commands</button>
          <button className="btn-ghost !py-1 !text-xs" onClick={reset}>Reset device</button>
        </div>
      </div>
      <div className={`grid ${panel !== 'none' ? 'md:grid-cols-[1fr_340px]' : ''}`}>
        <div ref={scroller} onClick={() => inp.current?.focus()} className="bg-[#050913] font-mono text-[12.5px] leading-[1.5] text-slate-300 p-3 overflow-y-auto scroll-thin cursor-text" style={{ height }}>
          <pre className="whitespace-pre-wrap break-words">{highlightIOS(lines.join('\n'))}</pre>
          <div className="flex items-center">
            <span className="text-cyan-400 whitespace-pre">{prompt(dev, sess.current)}</span>
            <input ref={inp} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off"
              className="flex-1 bg-transparent outline-none text-slate-100 font-semibold caret-cyan-400 min-w-0" aria-label="IOS command input" />
          </div>
        </div>
        {panel === 'run' && (
          <div className="border-t md:border-t-0 md:border-l border-ink-700 bg-ink-950 p-2 overflow-auto scroll-thin" style={{ maxHeight: height }}>
            <div className="label mb-1">running-config (live)</div>
            <pre className="font-mono text-[11px] text-slate-300 whitespace-pre">{highlightIOS(runningConfig(dev))}</pre>
          </div>
        )}
        {panel === 'help' && (
          <div className="border-t md:border-t-0 md:border-l border-ink-700 bg-white dark:bg-ink-900 p-3 overflow-auto scroll-thin text-[12px]" style={{ maxHeight: height }}>
            <Md src={`> [!SIM] This is an educational simulator. It implements the commands below with real IOS syntax; anything else returns "% Invalid input". It never touches real hardware.\n\n${SUPPORTED.split('\n').map((l) => { const [k, ...v] = l.split(': '); return `**${k}:** ${v.join(': ')}`; }).join('\n\n')}`} />
          </div>
        )}
      </div>
      {suggestions.length > 0 && (
        <div className="px-3 py-2 border-t border-slate-200 dark:border-ink-700 bg-slate-50 dark:bg-ink-850">
          <div className="label mb-1.5">Tap a command to put it in the prompt (then edit and press Enter)</div>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((c) => (
              <button key={c} onClick={() => { setInput(c); inp.current?.focus(); }} className="font-mono text-[11.5px] px-2 py-1 rounded-md border border-slate-300 dark:border-ink-600 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-300">{c}</button>
            ))}
            <button onClick={() => run(input)} className="btn-primary !py-1 !text-xs">Enter ⏎</button>
          </div>
        </div>
      )}
      {tasks.length > 0 && (
        <div className="px-3 py-2.5 border-t border-slate-200 dark:border-ink-700">
          <div className="flex items-center justify-between mb-1.5">
            <div className="label">Tasks — checked live against the simulated device</div>
            <div className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">{done.filter(Boolean).length}/{tasks.length}</div>
          </div>
          <ul className="space-y-1">
            {tasks.map((t, i) => (
              <li key={i} className="flex gap-2 text-[13px]">
                <span className={`mt-0.5 inline-flex h-4 w-4 flex-none items-center justify-center rounded-full text-[10px] font-bold ${done[i] ? 'bg-emerald-500 text-white' : 'border border-slate-400 dark:border-ink-500'}`}>{done[i] ? '✓' : ''}</span>
                <span className={done[i] ? 'text-slate-500 line-through decoration-emerald-500/50' : ''}><Md src={t.text} className="[&_.p]:my-0 [&_.p]:leading-6" /></span>
              </li>
            ))}
          </ul>
          {allDone && <div className="mt-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">All tasks complete. Verify with show commands, then try «copy running-config startup-config».</div>}
        </div>
      )}
    </div>
  );
}
