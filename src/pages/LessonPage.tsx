import React, { useEffect, useState } from 'react';
import { LESSONS, domainOf, lessonById, simById } from '../data';
import { Md } from '../md';
import SimPlayer from '../components/SimPlayer';
import { WIDGETS } from '../components/Widgets';
import { QuizList, DragExercise } from '../components/Quiz';
import { Topology } from '../components/Topology';
import { toggle, update, useStore } from '../store';

const SECTIONS: [string, string][] = [
  ['learn', '1. Learning objectives'], ['intuition', '2. Intuition'], ['technical', '3. Technical explanation'], ['visual', '4. Visual explanation'],
  ['realWorld', '5. Real-world example'], ['packet', '6. Packet-level view'], ['config', '7. Cisco configuration'], ['verify', '8. Verification'],
  ['troubleshoot', '9. Troubleshooting'], ['traps', '10. Exam traps'], ['quiz', '11. Knowledge check'], ['lab', '12. Practical lab'], ['summary', '13. Lesson summary'],
];

const scopeBadge = {
  exam: ['Exam objective', 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'],
  supporting: ['Supporting knowledge', 'bg-sky-500/15 text-sky-700 dark:text-sky-300'],
  supplementary: ['Supplementary (outside blueprint)', 'bg-violet-500/15 text-violet-700 dark:text-violet-300'],
} as const;

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={`s-${id}`} className="scroll-mt-20">
      <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white mb-2 flex items-center gap-2"><span className="h-4 w-1 rounded bg-cyan-500" />{title}</h2>
      {children}
    </section>
  );
}

export default function LessonPage({ id }: { id: string }) {
  const l = lessonById(id);
  const done = useStore((s) => !!(l && s.completed[l.id]));
  const marked = useStore((s) => !!(l && s.bookmarks[l.id]));
  const note = useStore((s) => (l ? s.notes[l.id] ?? '' : ''));
  const [showSol, setShowSol] = useState(false);
  useEffect(() => { if (l) update((s) => ({ ...s, lastLesson: l.id })); setShowSol(false); }, [l?.id]);
  if (!l) return <div>Lesson not found. <a href="#" className="text-cyan-500 underline">Dashboard</a></div>;
  const idx = LESSONS.indexOf(l);
  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const d = domainOf(l.domain);
  const sim = l.visual.sim ? simById(l.visual.sim) : undefined;
  const Widget = l.visual.widget ? WIDGETS[l.visual.widget] : undefined;
  const jump = (sid: string) => document.getElementById(`s-${sid}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="grid xl:grid-cols-[1fr_210px] gap-6 fade-in">
      <article className="min-w-0 space-y-7">
        <header>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="chip" style={{ background: d.color + '22', color: d.color }}>{d.short}</span>
            <span className={`chip ${scopeBadge[l.scope][1]}`}>{scopeBadge[l.scope][0]}</span>
            {l.objectives.map((o) => <a key={o} href="#coverage" className="chip bg-slate-200 dark:bg-ink-700 text-slate-700 dark:text-slate-200">Blueprint {o}</a>)}
            <span className="text-slate-500">≈ {l.minutes} min</span>
          </div>
          <h1 className="mt-2 text-2xl sm:text-[28px] font-bold text-slate-900 dark:text-white leading-tight">{l.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => toggle('completed', l.id)} className={done ? 'btn bg-emerald-500 text-white hover:bg-emerald-400' : 'btn-primary'}>{done ? '✓ Completed' : 'Mark lesson complete'}</button>
            <button onClick={() => toggle('bookmarks', l.id)} className="btn-ghost">{marked ? '★ Bookmarked' : '☆ Bookmark'}</button>
          </div>
          <div className="xl:hidden mt-3 flex gap-1.5 overflow-x-auto scroll-thin pb-1">
            {SECTIONS.map(([sid, t]) => <button key={sid} onClick={() => jump(sid)} className="chip whitespace-nowrap px-2 py-1 bg-slate-200 dark:bg-ink-800 text-slate-600 dark:text-slate-300">{t}</button>)}
          </div>
        </header>

        <Section id="learn" title="1. Learning objectives">
          <ul className="grid sm:grid-cols-2 gap-1.5">{l.learn.map((x) => <li key={x} className="flex gap-2 text-[14.5px]"><span className="text-cyan-500">◆</span>{x}</li>)}</ul>
        </Section>
        <Section id="intuition" title="2. Intuition"><div className="callout border-amber-400/60 bg-amber-400/5"><Md src={l.intuition} /></div></Section>
        <Section id="technical" title="3. Technical explanation"><Md src={l.technical} /></Section>
        <Section id="visual" title="4. Visual explanation">
          <div className="space-y-3">
            {sim && <SimPlayer sim={sim} />}
            {Widget && <Widget />}
            {l.visual.topo && <div className="card p-2"><Topology {...l.visual.topo} /></div>}
            {l.visual.md && <Md src={l.visual.md} />}
            {l.visual.caption && <p className="text-[13px] text-slate-500 italic">{l.visual.caption}</p>}
            {sim && <a className="text-sm text-cyan-500" href={`#sim-${sim.id}`}>Open this simulation full-page →</a>}
          </div>
        </Section>
        <Section id="realWorld" title="5. Real-world example"><Md src={l.realWorld} /></Section>
        <Section id="packet" title="6. Packet-level view"><Md src={l.packet} /></Section>
        <Section id="config" title="7. Cisco configuration"><Md src={l.config} /></Section>
        <Section id="verify" title="8. Verification"><Md src={l.verify} /></Section>
        <Section id="troubleshoot" title="9. Troubleshooting"><Md src={l.troubleshoot} /></Section>
        <Section id="traps" title="10. Exam traps">
          <div className="space-y-2">{l.traps.map((t) => <div key={t} className="callout border-rose-500/60 bg-rose-500/5 !py-1.5"><Md src={t} /></div>)}</div>
        </Section>
        <Section id="quiz" title="11. Knowledge check">
          <p className="text-sm text-slate-500 mb-3">Every option has an explanation. Answers update your weak-topic tracking.</p>
          <QuizList qs={l.quiz} />
          {l.drag && <div className="mt-4 space-y-3">{l.drag.map((t) => <DragExercise key={t.id} task={t} />)}</div>}
        </Section>
        <Section id="lab" title="12. Practical lab">
          <div className="card p-4">
            <Md src={l.lab.task} />
            <div className="mt-3 flex flex-wrap gap-2">
              {l.lab.link && <a href={l.lab.link.to} className="btn-primary">{l.lab.link.label} →</a>}
              <button className="btn-ghost" onClick={() => setShowSol(!showSol)}>{showSol ? 'Hide solution' : 'Show solution'}</button>
            </div>
            {showSol && <div className="mt-3 border-t border-slate-200 dark:border-ink-700 pt-3 fade-in"><div className="label mb-1">Solution</div><Md src={l.lab.solution} /></div>}
          </div>
        </Section>
        <Section id="summary" title="13. Lesson summary">
          <div className="card p-4 border-cyan-500/40">
            <ul className="space-y-1.5">{l.summary.map((x) => <li key={x} className="flex gap-2 text-[14.5px]"><span className="text-emerald-500">✔</span><Md src={x} className="[&_.p]:my-0" /></li>)}</ul>
          </div>
          <div className="mt-4">
            <div className="label mb-1">My notes for this lesson (saved in your browser)</div>
            <textarea value={note} onChange={(e) => update((s) => ({ ...s, notes: { ...s.notes, [l.id]: e.target.value } }))} rows={3} placeholder="Write what you want to remember…" className="w-full rounded-lg border border-slate-300 dark:border-ink-600 bg-white dark:bg-ink-900 p-2 text-sm" />
          </div>
          <div className="mt-4 text-[12.5px] text-slate-500"><div className="label mb-1">References</div><Md src={l.refs.map((r) => '- ' + r).join('\n')} /></div>
        </Section>

        <nav className="flex justify-between gap-3 pt-4 border-t border-slate-200 dark:border-ink-700">
          {prev ? <a href={`#lesson-${prev.id}`} className="btn-ghost max-w-[48%] text-left">← {prev.title}</a> : <span />}
          {next ? <a href={`#lesson-${next.id}`} onClick={() => !done && toggle('completed', l.id, true)} className="btn-primary max-w-[48%] text-right">Complete & next: {next.title} →</a> : <a href="#exam" className="btn-primary">Take the exam simulator →</a>}
        </nav>
      </article>
      <aside className="hidden xl:block">
        <div className="sticky top-20 space-y-0.5">
          <div className="label mb-2">On this page</div>
          {SECTIONS.map(([sid, t]) => <button key={sid} onClick={() => jump(sid)} className="block w-full text-left text-[12.5px] px-2 py-1 rounded text-slate-500 hover:text-cyan-500 hover:bg-slate-100 dark:hover:bg-ink-800">{t}</button>)}
        </div>
      </aside>
    </div>
  );
}
