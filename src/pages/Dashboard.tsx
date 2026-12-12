import React from 'react';
import { ALL_QUESTIONS, CHALLENGES, DOMAINS, LABS, LESSONS, SIMS, lessonById, lessonsForTag } from '../data';
import { useStore } from '../store';
import { Topology } from '../components/Topology';

function Ring({ pct, color, size = 64 }: { pct: number; color: string; size?: number }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" className="text-slate-200 dark:text-ink-700" strokeWidth={6} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={6} fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round" style={{ transition: 'stroke-dashoffset .6s' }} />
    </svg>
  );
}

export function weakTags(stats: Record<string, { right: number; total: number }>) {
  return Object.entries(stats).filter(([, v]) => v.total >= 2 && v.right / v.total < 0.7).sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total);
}

export default function Dashboard() {
  const s = useStore((x) => x);
  const done = LESSONS.filter((l) => s.completed[l.id]).length;
  const answered = Object.values(s.stats).reduce((a, b) => a + b.total, 0);
  const right = Object.values(s.stats).reduce((a, b) => a + b.right, 0);
  const weak = weakTags(s.stats).slice(0, 5);
  const next = (s.lastLesson && !s.completed[s.lastLesson] ? lessonById(s.lastLesson) : null) ?? LESSONS.find((l) => !s.completed[l.id]);
  const lastExam = s.exams[s.exams.length - 1];
  const hero = {
    w: 640, h: 170,
    nodes: [
      { id: 'a', label: 'PC', kind: 'pc' as const, x: 50, y: 90 }, { id: 'b', label: 'Access', kind: 'switch' as const, x: 170, y: 90 },
      { id: 'c', label: 'Distribution', kind: 'l3switch' as const, x: 310, y: 50 }, { id: 'd', label: 'Distribution', kind: 'l3switch' as const, x: 310, y: 135 },
      { id: 'e', label: 'Edge', kind: 'router' as const, x: 450, y: 90 }, { id: 'f', label: 'Internet', kind: 'cloud' as const, x: 580, y: 90 },
    ],
    links: [{ id: '1', a: 'a', b: 'b' }, { id: '2', a: 'b', b: 'c', style: 'trunk' as const }, { id: '3', a: 'b', b: 'd', style: 'blocked' as const }, { id: '4', a: 'c', b: 'd', lanes: 2 }, { id: '5', a: 'c', b: 'e' }, { id: '6', a: 'd', b: 'e' }, { id: '7', a: 'e', b: 'f', style: 'wan' as const }],
  };

  return (
    <div className="space-y-6 fade-in">
      <section className="card overflow-hidden">
        <div className="grid md:grid-cols-[1.2fr_1fr]">
          <div className="p-6">
            <div className="label text-cyan-600 dark:text-cyan-400">Cisco CCNA 200-301 · blueprint v2.0 (effective 3 Feb 2027)</div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">From networking fundamentals to exam-ready.</h1>
            <p className="mt-3 text-[14.5px] leading-relaxed">{LESSONS.length} lessons in a 13-part structure, {SIMS.length} animated packet simulations, {CHALLENGES.length} simulated IOS terminal labs, {LABS.length} troubleshooting labs, {ALL_QUESTIONS.length}+ explained questions and a timed exam simulator. Progress is saved in this browser.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {next && <a href={`#lesson-${next.id}`} className="btn-primary">{done === 0 ? 'Start the course' : 'Continue'} → {next.title.length > 38 ? next.title.slice(0, 36) + '…' : next.title}</a>}
              <a href="#exam" className="btn-ghost">Take a practice exam</a>
            </div>
          </div>
          <div className="grid-bg bg-slate-100/70 dark:bg-ink-950/70 p-3 flex items-center"><Topology {...hero} active={['b', 'e']} /></div>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Lessons completed', `${done}/${LESSONS.length}`, `${Math.round((done / LESSONS.length) * 100)} %`],
          ['Questions answered', String(answered), answered ? `${Math.round((right / answered) * 100)} % correct` : 'no attempts yet'],
          ['Labs solved', `${Object.keys(s.labsSolved).length}/${LABS.length}`, `${Object.keys(s.challengesDone).length}/${CHALLENGES.length} terminal labs`],
          ['Last exam', lastExam ? `${Math.round((lastExam.score / lastExam.total) * 100)} %` : '—', lastExam ? new Date(lastExam.date).toLocaleDateString() : 'not taken yet'],
        ].map(([k, v, sub]) => (
          <div key={k} className="card p-4">
            <div className="label">{k}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{v}</div>
            <div className="text-xs text-slate-500">{sub}</div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">Exam domains</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {DOMAINS.map((d) => {
            const ls = LESSONS.filter((l) => l.domain === d.id);
            const c = ls.filter((l) => s.completed[l.id]).length;
            const first = ls.find((l) => !s.completed[l.id]) ?? ls[0];
            const st = Object.entries(s.stats).filter(([k]) => (d.id === 'F' || d.id === 'S' ? k === d.id : k.startsWith(d.id + '.') || k === d.id));
            const tot = st.reduce((a, [, v]) => a + v.total, 0), rr = st.reduce((a, [, v]) => a + v.right, 0);
            return (
              <a key={d.id} href={`#lesson-${first.id}`} className="card card-hover p-4 flex gap-4 items-center">
                <div className="relative"><Ring pct={ls.length ? c / ls.length : 0} color={d.color} /><div className="absolute inset-0 flex items-center justify-center text-xs font-bold">{c}/{ls.length}</div></div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold" style={{ color: d.color }}>{d.weight ? `DOMAIN ${d.id} · ${d.weight}% of exam` : d.id === 'F' ? 'PREREQUISITES' : 'MASTERCLASS'}</div>
                  <div className="font-semibold text-slate-900 dark:text-white leading-snug">{d.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{tot ? `Quiz accuracy ${Math.round((rr / tot) * 100)} % (${tot} answers)` : 'No quiz answers yet'}</div>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-3">
        <div className="card p-4">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-slate-900 dark:text-white">Recommended revision</h2><a href="#review" className="text-xs text-cyan-500">open revision →</a></div>
          {weak.length === 0 ? (
            <p className="text-sm text-slate-500 mt-2">Answer quizzes to get recommendations. Topics where you score below 70 % (after at least 2 answers) appear here with the lessons to revisit.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {weak.map(([tag, v]) => (
                <li key={tag} className="text-sm">
                  <span className="chip bg-rose-500/15 text-rose-600 dark:text-rose-300 mr-2">{tag === 'F' ? 'Foundations' : tag === 'S' ? 'Subnetting' : `Obj ${tag}`} · {Math.round((v.right / v.total) * 100)} %</span>
                  {lessonsForTag(tag).slice(0, 2).map((id) => <a key={id} href={`#lesson-${id}`} className="text-cyan-600 dark:text-cyan-400 underline mr-2">{lessonById(id)?.title}</a>)}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-4">
          <h2 className="font-semibold text-slate-900 dark:text-white">Interactive labs</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {SIMS.slice(0, 6).map((sm) => (
              <a key={sm.id} href={`#sim-${sm.id}`} className="rounded-lg border border-slate-200 dark:border-ink-700 px-3 py-2 hover:border-cyan-500 text-[13px] leading-snug">
                <span className={s.simsSeen[sm.id] ? 'text-emerald-500' : 'text-cyan-500'}>{s.simsSeen[sm.id] ? '✓' : '▶'}</span> {sm.title.split(':')[0]}
              </a>
            ))}
          </div>
          <div className="mt-2 flex gap-2 text-sm"><a href="#sims" className="text-cyan-500">all simulations →</a><a href="#terminal" className="text-cyan-500">terminal labs →</a><a href="#labs" className="text-cyan-500">troubleshooting →</a></div>
        </div>
      </section>
    </div>
  );
}
