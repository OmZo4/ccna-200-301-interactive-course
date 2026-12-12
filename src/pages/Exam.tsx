import React, { useEffect, useMemo, useState } from 'react';
import { ALL_DRAG, ALL_QUESTIONS, DOMAINS, lessonById, Q_LESSON, qDomain } from '../data';
import { DragExercise, Question } from '../components/Quiz';
import { Inline, Md } from '../md';
import { recordAnswer, update, type QuizStat } from '../store';
import type { MCQ } from '../types';
import { PageHead } from './Practice';

export function QuizBankPage() {
  const [dom, setDom] = useState('1');
  const [kind, setKind] = useState<'mcq' | 'drag'>('mcq');
  const [key, setKey] = useState(0);
  const qs = ALL_QUESTIONS.filter((q) => (dom === 'all' ? true : dom === 'F' || dom === 'S' ? q.obj === dom : qDomain(q) === dom && q.obj !== 'F' && q.obj !== 'S'));
  const ds = ALL_DRAG.filter((d) => (dom === 'all' ? true : dom === 'F' || dom === 'S' ? d.obj === dom : d.obj.startsWith(dom)));
  return (
    <div className="fade-in max-w-4xl">
      <PageHead kicker="Practice" title="Quizzes and drag-and-drop exercises">All questions from every lesson plus extra scenario questions written for this course (they are not actual Cisco exam questions). Each answer option is explained; your results feed weak-topic tracking.</PageHead>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {[...DOMAINS.map((d) => [d.id, d.short] as [string, string]), ['all', 'Everything'] as [string, string]].map(([id, n]) => (
          <button key={id} onClick={() => { setDom(id); setKey((k) => k + 1); }} className={`chip px-2 py-1 ${dom === id ? 'bg-cyan-500 text-ink-950' : 'bg-slate-200 dark:bg-ink-700'}`}>{n}</button>
        ))}
      </div>
      <div className="flex gap-2 mb-4">
        <button className={kind === 'mcq' ? 'btn-primary' : 'btn-ghost'} onClick={() => setKind('mcq')}>Multiple choice ({qs.length})</button>
        <button className={kind === 'drag' ? 'btn-primary' : 'btn-ghost'} onClick={() => setKind('drag')}>Drag-and-drop ({ds.length})</button>
      </div>
      <div className="space-y-3" key={key + kind}>
        {kind === 'mcq' ? qs.map((q, i) => (
          <div key={q.id}>
            <Question q={q} n={i + 1} />
            {Q_LESSON[q.id] && <a href={`#lesson-${Q_LESSON[q.id]}`} className="text-[11px] text-slate-500 hover:text-cyan-500 ml-1">from: {lessonById(Q_LESSON[q.id])?.title}</a>}
          </div>
        )) : ds.map((d) => <DragExercise key={d.id} task={d} />)}
        {kind === 'drag' && ds.length === 0 && <div className="text-slate-500">No drag-and-drop exercises in this selection.</div>}
      </div>
    </div>
  );
}

const MODES = [
  { id: 'quick', label: 'Quick check', n: 20, min: 25 },
  { id: 'std', label: 'Standard', n: 50, min: 65 },
  { id: 'full', label: 'Full-length', n: 100, min: 120 },
];
const WEIGHTS: Record<string, number> = { '1': 0.25, '2': 0.25, '3': 0.2, '4': 0.2, '5': 0.1 };

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

function buildExam(n: number): MCQ[] {
  const byDom: Record<string, MCQ[]> = {};
  for (const q of ALL_QUESTIONS) (byDom[qDomain(q)] ??= []).push(q);
  const out: MCQ[] = [];
  for (const d of ['1', '2', '3', '4', '5']) out.push(...shuffle(byDom[d] ?? []).slice(0, Math.round(n * WEIGHTS[d])));
  const rest = shuffle(ALL_QUESTIONS.filter((q) => !out.includes(q)));
  while (out.length < n && rest.length) out.push(rest.pop()!);
  return shuffle(out.slice(0, n)).map((q) => {
    // shuffle options, remap the correct index
    const idx = shuffle(q.options.map((_, i) => i));
    return { ...q, options: idx.map((i) => q.options[i]), correct: idx.indexOf(q.correct) };
  });
}

export function ExamPage() {
  const [phase, setPhase] = useState<'setup' | 'run' | 'done'>('setup');
  const [mode, setMode] = useState(MODES[1]);
  const [qs, setQs] = useState<MCQ[]>([]);
  const [ans, setAns] = useState<Record<string, number>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [cur, setCur] = useState(0);
  const [left, setLeft] = useState(0);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (phase !== 'run') return;
    const t = setInterval(() => setLeft((x) => { if (x <= 1) { clearInterval(t); setPhase('done'); return 0; } return x - 1; }), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const result = useMemo(() => {
    const byDomain: Record<string, QuizStat> = {};
    let score = 0;
    for (const q of qs) {
      const d = qDomain(q);
      byDomain[d] ??= { right: 0, total: 0 };
      byDomain[d].total++;
      if (ans[q.id] === q.correct) { score++; byDomain[d].right++; }
    }
    return { score, byDomain };
  }, [qs, ans]);

  useEffect(() => {
    if (phase !== 'done' || !qs.length) return;
    for (const q of qs) recordAnswer(q.id, q.obj, ans[q.id] === q.correct);
    update((s) => ({ ...s, exams: [...s.exams, { date: new Date().toISOString(), score: result.score, total: qs.length, byDomain: result.byDomain }].slice(-20) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => { const e = buildExam(mode.n); setQs(e); setAns({}); setFlags({}); setCur(0); setLeft(mode.min * 60); setConfirm(false); setPhase('run'); };

  if (phase === 'setup') return (
    <div className="fade-in max-w-3xl">
      <PageHead kicker="Exam simulator" title="Timed CCNA practice exam">Questions are drawn from a pool of {ALL_QUESTIONS.length} course questions, weighted like the v2.0 blueprint (D1 25 %, D2 25 %, D3 20 %, D4 20 %, D5 10 %), with shuffled options. They are written for this course and are <b>not</b> actual Cisco exam questions. The real exam also uses formats this simulator does not reproduce (e.g. simulations/drag-and-drop item types), and Cisco does not publish a fixed passing percentage — aim for consistently above 85 % here.</PageHead>
      <div className="grid sm:grid-cols-3 gap-3">
        {MODES.map((m) => (
          <button key={m.id} onClick={() => setMode(m)} className={`card p-4 text-left ${mode.id === m.id ? 'border-cyan-500 ring-1 ring-cyan-500/40' : ''}`}>
            <div className="font-semibold text-slate-900 dark:text-white">{m.label}</div>
            <div className="text-sm text-slate-500">{m.n} questions · {m.min} minutes</div>
          </button>
        ))}
      </div>
      <button className="btn-primary mt-4" onClick={start}>Start exam ▶</button>
    </div>
  );

  if (phase === 'run') {
    const q = qs[cur];
    const mm = Math.floor(left / 60), ss = left % 60;
    return (
      <div className="fade-in">
        <div className="sticky top-14 z-30 -mx-3 sm:-mx-6 px-3 sm:px-6 py-2 bg-slate-50/95 dark:bg-ink-950/95 backdrop-blur border-b border-slate-200 dark:border-ink-700 flex items-center gap-3">
          <span className="font-semibold text-slate-900 dark:text-white">Question {cur + 1}/{qs.length}</span>
          <span className="text-sm text-slate-500">{Object.keys(ans).length} answered</span>
          <span className={`ml-auto font-mono font-bold ${left < 300 ? 'text-rose-500' : 'text-cyan-600 dark:text-cyan-300'}`}>⏱ {mm}:{String(ss).padStart(2, '0')}</span>
        </div>
        <div className="grid lg:grid-cols-[1fr_220px] gap-4 mt-4">
          <div>
            <Question key={q.id} q={q} n={cur + 1} examMode chosen={ans[q.id] ?? null} onAnswer={(_, i) => setAns((a) => ({ ...a, [q.id]: i }))} />
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={cur === 0} onClick={() => setCur(cur - 1)}>◂ Previous</button>
              <button className="btn-ghost" onClick={() => setFlags((f) => ({ ...f, [q.id]: !f[q.id] }))}>{flags[q.id] ? '⚑ Flagged' : '⚐ Flag for review'}</button>
              {cur < qs.length - 1 ? <button className="btn-primary" onClick={() => setCur(cur + 1)}>Next ▸</button> : null}
              <button className="btn-danger ml-auto" onClick={() => setConfirm(true)}>Submit exam</button>
            </div>
            {confirm && (
              <div className="mt-3 card p-4 border-rose-500/50 fade-in">
                <div className="font-semibold">Submit now? {qs.length - Object.keys(ans).length} question(s) unanswered{Object.values(flags).filter(Boolean).length ? `, ${Object.values(flags).filter(Boolean).length} flagged` : ''}.</div>
                <div className="mt-2 flex gap-2"><button className="btn-danger" onClick={() => setPhase('done')}>Yes, submit</button><button className="btn-ghost" onClick={() => setConfirm(false)}>Keep working</button></div>
              </div>
            )}
          </div>
          <div className="card p-3 h-fit">
            <div className="label mb-2">Navigator</div>
            <div className="grid grid-cols-8 lg:grid-cols-6 gap-1">
              {qs.map((x, i) => (
                <button key={x.id} onClick={() => setCur(i)} className={`h-7 rounded text-[11px] font-mono border ${i === cur ? 'border-cyan-500' : 'border-transparent'} ${flags[x.id] ? 'bg-amber-400/30' : ans[x.id] !== undefined ? 'bg-cyan-500/25' : 'bg-slate-200 dark:bg-ink-700'}`}>{i + 1}</button>
              ))}
            </div>
            <div className="text-[11px] text-slate-500 mt-2">cyan = answered · amber = flagged</div>
          </div>
        </div>
      </div>
    );
  }

  const pct = qs.length ? Math.round((result.score / qs.length) * 100) : 0;
  return (
    <div className="fade-in space-y-4">
      <PageHead kicker="Exam results" title={`${result.score} / ${qs.length} correct (${pct} %)`}>{pct >= 85 ? 'Strong result. Keep revising weak domains and retake with new questions.' : pct >= 70 ? 'Getting there. Review the explanations below and revisit the weaker domains.' : 'Focus on the lessons for the domains below 70 % before retaking.'}</PageHead>
      <div className="grid sm:grid-cols-5 gap-2">
        {['1', '2', '3', '4', '5'].map((d) => {
          const v = result.byDomain[d]; const p = v ? Math.round((v.right / v.total) * 100) : 0;
          return <div key={d} className="card p-3"><div className="label">{DOMAINS.find((x) => x.id === d)?.short}</div><div className={`text-xl font-bold ${p >= 80 ? 'text-emerald-500' : p >= 60 ? 'text-amber-500' : 'text-rose-500'}`}>{v ? `${p} %` : '—'}</div><div className="text-xs text-slate-500">{v ? `${v.right}/${v.total}` : ''}</div></div>;
        })}
      </div>
      <div className="flex gap-2"><button className="btn-primary" onClick={() => setPhase('setup')}>New exam</button><a href="#review" className="btn-ghost">Go to revision</a></div>
      <h2 className="font-semibold text-slate-900 dark:text-white">Review every question</h2>
      <div className="space-y-3">
        {qs.map((q, i) => {
          const a = ans[q.id];
          const ok = a === q.correct;
          return (
            <div key={q.id} className={`card p-4 ${ok ? 'border-emerald-500/40' : 'border-rose-500/40'}`}>
              <div className="flex items-center gap-2 text-xs"><span className={`chip ${ok ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>{ok ? 'Correct' : a === undefined ? 'Unanswered' : 'Wrong'}</span><span className="text-slate-500">Q{i + 1} · objective {q.obj}</span>{Q_LESSON[q.id] && <a className="text-cyan-500 ml-auto" href={`#lesson-${Q_LESSON[q.id]}`}>lesson →</a>}</div>
              {q.exhibit && <Md src={q.exhibit} />}
              <div className="mt-1 font-medium text-slate-900 dark:text-white"><Inline text={q.q} /></div>
              <ul className="mt-2 space-y-1 text-[13px]">
                {q.options.map((o, k) => (
                  <li key={k} className={k === q.correct ? 'text-emerald-600 dark:text-emerald-300' : k === a ? 'text-rose-600 dark:text-rose-300' : 'text-slate-600 dark:text-slate-400'}>
                    {k === q.correct ? '✓' : k === a ? '✕' : '·'} <Inline text={o.t} /> — <span className="opacity-80"><Inline text={o.why} /></span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
