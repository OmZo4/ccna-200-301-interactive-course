import React, { useMemo, useState } from 'react';
import type { DragTask, MCQ } from '../types';
import { Md, Inline } from '../md';
import { recordAnswer } from '../store';

export function Question({ q, n, onAnswer, examMode = false, chosen: chosenProp }: { q: MCQ; n?: number; onAnswer?: (right: boolean, idx: number) => void; examMode?: boolean; chosen?: number | null }) {
  const [chosen, setChosen] = useState<number | null>(chosenProp ?? null);
  const answered = chosen !== null && !examMode;
  const pick = (i: number) => {
    if (answered) return;
    setChosen(i);
    if (!examMode) recordAnswer(q.id, q.obj, i === q.correct);
    onAnswer?.(i === q.correct, i);
  };
  return (
    <div className="card p-4 fade-in">
      <div className="flex items-start gap-2">
        {n !== undefined && <span className="chip bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 mt-0.5">Q{n}</span>}
        <span className="chip bg-slate-200 text-slate-600 dark:bg-ink-700 dark:text-slate-300 mt-0.5">{q.obj === 'F' ? 'Foundations' : q.obj === 'S' ? 'Subnetting' : `Obj ${q.obj}`}</span>
      </div>
      {q.exhibit && <div className="mt-2"><Md src={q.exhibit} /></div>}
      <div className="mt-2 font-medium text-slate-900 dark:text-white leading-relaxed"><Inline text={q.q} /></div>
      <div className="mt-3 space-y-2">
        {q.options.map((o, i) => {
          const isRight = i === q.correct;
          const isChosen = chosen === i;
          let cls = 'border-slate-200 dark:border-ink-600 hover:border-cyan-500/60';
          if (examMode && isChosen) cls = 'border-cyan-500 bg-cyan-500/10';
          if (answered) cls = isRight ? 'border-emerald-500 bg-emerald-500/10' : isChosen ? 'border-rose-500 bg-rose-500/10' : 'border-slate-200 dark:border-ink-700 opacity-80';
          return (
            <button key={i} onClick={() => pick(i)} disabled={answered} className={`w-full text-left rounded-lg border px-3 py-2 transition ${cls}`}>
              <div className="flex gap-2 text-[14px]">
                <span className="font-mono text-xs text-slate-500 mt-0.5">{String.fromCharCode(65 + i)}</span>
                <span className="flex-1"><Inline text={o.t} /></span>
                {answered && isRight && <span className="text-emerald-500 font-bold">✓</span>}
                {answered && isChosen && !isRight && <span className="text-rose-500 font-bold">✕</span>}
              </div>
              {answered && (
                <div className={`mt-1.5 pl-5 text-[12.5px] leading-relaxed ${isRight ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-400'}`}>
                  <Inline text={(isRight ? 'Correct — ' : 'Wrong — ') + o.why} />
                </div>
              )}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="mt-3 flex items-center gap-2">
          <span className={`text-sm font-semibold ${chosen === q.correct ? 'text-emerald-500' : 'text-rose-500'}`}>{chosen === q.correct ? 'Correct!' : 'Not quite — read why each option is right or wrong above.'}</span>
          <button className="btn-ghost ml-auto !py-1 !text-xs" onClick={() => setChosen(null)}>Retry</button>
        </div>
      )}
    </div>
  );
}

export function QuizList({ qs }: { qs: MCQ[] }) {
  const [score, setScore] = useState<Record<string, boolean>>({});
  const [key, setKey] = useState(0);
  const answered = Object.keys(score).length;
  const right = Object.values(score).filter(Boolean).length;
  return (
    <div className="space-y-3" key={key}>
      {qs.map((q, i) => <Question key={q.id} q={q} n={i + 1} onAnswer={(r) => setScore((s) => ({ ...s, [q.id]: r }))} />)}
      <div className="flex items-center gap-3 text-sm">
        <span className="text-slate-500">Score: <b className="text-slate-900 dark:text-white">{right}/{answered}</b> answered of {qs.length}</span>
        <button className="btn-ghost !py-1 !text-xs" onClick={() => { setScore({}); setKey((k) => k + 1); }}>Reset all</button>
      </div>
    </div>
  );
}

function shuffle<T>(a: T[], seed = 7): T[] {
  const r = [...a];
  let s = seed;
  for (let i = r.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  if (r.every((x, i) => x === a[i]) && r.length > 1) [r[0], r[1]] = [r[1], r[0]];
  return r;
}

export function DragExercise({ task }: { task: DragTask }) {
  if (task.kind === 'order') return <OrderEx task={task} />;
  return <MatchEx task={task} />;
}

function OrderEx({ task }: { task: Extract<DragTask, { kind: 'order' }> }) {
  const init = useMemo(() => shuffle(task.items, task.id.length * 13), [task]);
  const [items, setItems] = useState(init);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const n = [...items]; const [x] = n.splice(from, 1); n.splice(to, 0, x); setItems(n); setChecked(false);
  };
  const correct = items.every((x, i) => x === task.items[i]);
  return (
    <div className="card p-4">
      <div className="label mb-1">Drag-and-drop · ordering</div>
      <div className="font-medium text-slate-900 dark:text-white mb-3"><Inline text={task.prompt} /></div>
      <ol className="space-y-1.5">
        {items.map((it, i) => {
          const st = checked ? (it === task.items[i] ? 'border-emerald-500 bg-emerald-500/10' : 'border-rose-500 bg-rose-500/10') : 'border-slate-200 dark:border-ink-600';
          return (
            <li key={it} draggable onDragStart={() => setDragIdx(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (dragIdx !== null) move(dragIdx, i); setDragIdx(null); }}
              className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 bg-white dark:bg-ink-850 cursor-grab ${st}`}>
              <span className="text-slate-400 select-none">⋮⋮</span>
              <span className="font-mono text-xs text-cyan-500 w-5">{i + 1}.</span>
              <span className="flex-1 text-[13.5px]"><Inline text={it} /></span>
              <button className="px-1.5 text-slate-500 hover:text-cyan-400" onClick={() => move(i, i - 1)} aria-label="Move up">▲</button>
              <button className="px-1.5 text-slate-500 hover:text-cyan-400" onClick={() => move(i, i + 1)} aria-label="Move down">▼</button>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex gap-2 items-center">
        <button className="btn-primary !py-1" onClick={() => { setChecked(true); recordAnswer(task.id, task.obj, correct); }}>Check order</button>
        <button className="btn-ghost !py-1" onClick={() => { setItems(init); setChecked(false); }}>Shuffle back</button>
        {checked && <span className={`text-sm font-semibold ${correct ? 'text-emerald-500' : 'text-rose-500'}`}>{correct ? 'Correct order!' : 'Some items are out of place (red).'}</span>}
      </div>
      {checked && <div className="mt-2 text-[13px] text-slate-600 dark:text-slate-400"><Md src={task.explain} /></div>}
    </div>
  );
}

function MatchEx({ task }: { task: Extract<DragTask, { kind: 'match' }> }) {
  const rights = useMemo(() => shuffle(task.pairs.map((p) => p[1]), task.id.length * 7), [task]);
  const [sel, setSel] = useState<Record<number, string>>({});
  const [pickLeft, setPickLeft] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const used = new Set(Object.values(sel));
  const allRight = task.pairs.every((p, i) => sel[i] === p[1]);
  return (
    <div className="card p-4">
      <div className="label mb-1">Drag-and-drop · matching</div>
      <div className="font-medium text-slate-900 dark:text-white mb-1"><Inline text={task.prompt} /></div>
      <div className="text-xs text-slate-500 mb-3">Tap a term on the left, then its match on the right (or drag a right-hand card onto a term).</div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          {task.pairs.map((p, i) => {
            const st = checked ? (sel[i] === p[1] ? 'border-emerald-500' : 'border-rose-500') : pickLeft === i ? 'border-cyan-500 bg-cyan-500/10' : 'border-slate-200 dark:border-ink-600';
            return (
              <div key={i} onClick={() => setPickLeft(i)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const v = e.dataTransfer.getData('text'); setSel((s) => ({ ...s, [i]: v })); setChecked(false); }}
                className={`rounded-lg border px-3 py-2 cursor-pointer bg-white dark:bg-ink-850 ${st}`}>
                <div className="text-[13.5px] font-medium"><Inline text={p[0]} /></div>
                <div className="text-[12px] mt-0.5 text-cyan-600 dark:text-cyan-300 min-h-[1em]">{sel[i] ? <>→ <Inline text={sel[i]} /> <button className="ml-1 text-slate-400" onClick={(e) => { e.stopPropagation(); setSel((s) => { const n = { ...s }; delete n[i]; return n; }); }}>×</button></> : <span className="text-slate-400">drop or pick a match</span>}</div>
              </div>
            );
          })}
        </div>
        <div className="space-y-1.5">
          {rights.map((r) => (
            <div key={r} draggable onDragStart={(e) => e.dataTransfer.setData('text', r)}
              onClick={() => { if (pickLeft !== null) { setSel((s) => ({ ...s, [pickLeft]: r })); setPickLeft(null); setChecked(false); } }}
              className={`rounded-lg border px-3 py-2 text-[13px] cursor-pointer ${used.has(r) ? 'opacity-40 border-slate-200 dark:border-ink-700' : 'border-slate-300 dark:border-ink-600 hover:border-cyan-500'}`}>
              <Inline text={r} />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex gap-2 items-center">
        <button className="btn-primary !py-1" disabled={Object.keys(sel).length < task.pairs.length} onClick={() => { setChecked(true); recordAnswer(task.id, task.obj, allRight); }}>Check matches</button>
        <button className="btn-ghost !py-1" onClick={() => { setSel({}); setChecked(false); }}>Clear</button>
        {checked && <span className={`text-sm font-semibold ${allRight ? 'text-emerald-500' : 'text-rose-500'}`}>{allRight ? 'All matched correctly!' : 'Red items are wrong.'}</span>}
      </div>
      {checked && <div className="mt-2 text-[13px] text-slate-600 dark:text-slate-400"><Md src={task.explain} /></div>}
    </div>
  );
}
