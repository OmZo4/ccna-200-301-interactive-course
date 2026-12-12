import React, { useState } from 'react';
import { ALL_QUESTIONS, CHALLENGES, COVERAGE, LABS, LESSONS, SIMS, SUPPORTING, lessonById, lessonsForTag } from '../data';
import { Question } from '../components/Quiz';
import { Md } from '../md';
import { resetAll, useStore } from '../store';
import { weakTags } from './Dashboard';
import { PageHead } from './Practice';
import { BLUEPRINT, CCNA_PAGE } from '../data/lessons/kit';

export function ReviewPage() {
  const s = useStore((x) => x);
  const weak = weakTags(s.stats);
  const missed = ALL_QUESTIONS.filter((q) => s.missed[q.id]);
  const marks = LESSONS.filter((l) => s.bookmarks[l.id]);
  const notes = LESSONS.filter((l) => (s.notes[l.id] ?? '').trim());
  const [confirm, setConfirm] = useState(false);
  const stats = Object.entries(s.stats).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  return (
    <div className="fade-in space-y-5">
      <PageHead kicker="Personal revision" title="My revision space">Weak topics, every question you got wrong (until you answer it correctly), bookmarks and notes — all stored only in this browser.</PageHead>
      <section className="card p-4">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-2">Weak topics and recommended lessons</h2>
        {weak.length === 0 ? <p className="text-sm text-slate-500">No weak topics yet (needs at least 2 answers per objective with under 70 % correct).</p> : (
          <ul className="space-y-2">{weak.map(([tag, v]) => (
            <li key={tag} className="text-sm flex flex-wrap items-center gap-2">
              <span className="chip bg-rose-500/15 text-rose-600 dark:text-rose-300">{tag === 'F' ? 'Foundations' : tag === 'S' ? 'Subnetting' : `Objective ${tag}`} · {v.right}/{v.total}</span>
              {lessonsForTag(tag).map((id) => <a key={id} href={`#lesson-${id}`} className="text-cyan-600 dark:text-cyan-400 underline">{lessonById(id)?.title}</a>)}
            </li>
          ))}</ul>
        )}
        {stats.length > 0 && (
          <div className="mt-4">
            <div className="label mb-1">Accuracy by objective</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-1.5">
              {stats.map(([k, v]) => { const p = Math.round((v.right / v.total) * 100); return (
                <div key={k} className="rounded-md border border-slate-200 dark:border-ink-700 px-2 py-1 text-xs"><div className="flex justify-between"><span className="font-mono">{k}</span><span className={p >= 80 ? 'text-emerald-500' : p >= 60 ? 'text-amber-500' : 'text-rose-500'}>{p} %</span></div><div className="h-1 rounded bg-slate-200 dark:bg-ink-700 mt-1"><div className="h-full rounded" style={{ width: `${p}%`, background: p >= 80 ? '#10b981' : p >= 60 ? '#f59e0b' : '#f43f5e' }} /></div></div>
              ); })}
            </div>
          </div>
        )}
      </section>
      <section>
        <h2 className="font-semibold text-slate-900 dark:text-white mb-2">Questions to retry ({missed.length})</h2>
        {missed.length === 0 ? <p className="text-sm text-slate-500">Nothing to retry. Wrong answers from quizzes and exams land here.</p> : <div className="space-y-3">{missed.slice(0, 30).map((q, i) => <Question key={q.id} q={q} n={i + 1} />)}</div>}
      </section>
      <section className="grid md:grid-cols-2 gap-3">
        <div className="card p-4"><h2 className="font-semibold text-slate-900 dark:text-white mb-2">Bookmarks</h2>{marks.length ? marks.map((l) => <a key={l.id} href={`#lesson-${l.id}`} className="block text-sm text-cyan-600 dark:text-cyan-400 py-0.5">★ {l.title}</a>) : <p className="text-sm text-slate-500">Bookmark lessons from their header.</p>}</div>
        <div className="card p-4"><h2 className="font-semibold text-slate-900 dark:text-white mb-2">My notes</h2>{notes.length ? notes.map((l) => <div key={l.id} className="mb-2"><a href={`#lesson-${l.id}`} className="text-sm font-medium text-cyan-600 dark:text-cyan-400">{l.title}</a><p className="text-sm whitespace-pre-wrap">{s.notes[l.id]}</p></div>) : <p className="text-sm text-slate-500">Notes typed at the end of lessons appear here.</p>}</div>
      </section>
      <section className="card p-4">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-1">Exam history</h2>
        {s.exams.length ? <table className="text-sm w-full"><tbody>{[...s.exams].reverse().map((e) => <tr key={e.date} className="border-t border-slate-200 dark:border-ink-700"><td className="py-1">{new Date(e.date).toLocaleString()}</td><td>{e.score}/{e.total}</td><td>{Math.round((e.score / e.total) * 100)} %</td></tr>)}</tbody></table> : <p className="text-sm text-slate-500">No exams yet.</p>}
      </section>
      <section className="card p-4 border-rose-500/30">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-1">Reset progress</h2>
        <p className="text-sm text-slate-500">Clears completed lessons, scores, bookmarks, notes and exam history in this browser.</p>
        {!confirm ? <button className="btn-danger mt-2" onClick={() => setConfirm(true)}>Reset all progress…</button> : <div className="mt-2 flex gap-2"><button className="btn-danger" onClick={() => { resetAll(); setConfirm(false); }}>Yes, erase everything</button><button className="btn-ghost" onClick={() => setConfirm(false)}>Cancel</button></div>}
      </section>
    </div>
  );
}

export function CoveragePage() {
  const done = useStore((s) => s.completed);
  return (
    <div className="fade-in space-y-5">
      <PageHead kicker="Completeness audit" title="Syllabus coverage checklist — CCNA 200-301 v2.0">Every official objective and sub-objective (wording paraphrased from Cisco\'s exam topics) mapped to the lesson(s) that teach it and the practical activities that exercise it. Source: <Md src={BLUEPRINT} className="inline [&_.p]:inline" /></PageHead>
      <div className="card overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-slate-100 dark:bg-ink-800 text-left"><tr><th className="px-3 py-2">Obj.</th><th className="px-3 py-2">Topic</th><th className="px-3 py-2">Lesson location</th><th className="px-3 py-2">Practical lab location</th><th className="px-3 py-2">Status</th></tr></thead>
          <tbody>
            {COVERAGE.map((r) => {
              const studied = r.lessons.every((id) => done[id]);
              return (
                <tr key={r.id} className="border-t border-slate-200 dark:border-ink-700 align-top">
                  <td className="px-3 py-2 font-mono font-semibold">{r.id}</td>
                  <td className="px-3 py-2">{r.topic}{r.note && <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">{r.note}</div>}</td>
                  <td className="px-3 py-2">{r.lessons.map((id) => <a key={id} href={`#lesson-${id}`} className="block text-cyan-600 dark:text-cyan-400 hover:underline">{lessonById(id)?.title}</a>)}</td>
                  <td className="px-3 py-2">{r.practice.map(([t, to]) => <a key={to + t} href={to} className="block text-cyan-600 dark:text-cyan-400 hover:underline">{t}</a>)}</td>
                  <td className="px-3 py-2 whitespace-nowrap"><span className="chip bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">Covered</span>{studied && <div className="chip bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 mt-1">You studied it</div>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="card p-4">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-2">Supporting and supplementary knowledge</h2>
        <ul className="grid sm:grid-cols-2 gap-1 text-sm">{SUPPORTING.map(([t, id]) => <li key={id + t}><a href={`#lesson-${id}`} className="text-cyan-600 dark:text-cyan-400 hover:underline">{t}</a></li>)}</ul>
      </div>
      <div className="card p-4 text-sm">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-2">Audit notes</h2>
        <Md src={`- **${COVERAGE.length} rows** cover all 29 top-level objectives of the v2.0 blueprint, with their 30 sub-objectives listed individually.\n- The v2.0 blueprint adds **5.4 SNMP** and **5.6 Syslog**, which were not in the original course request; both have full lessons.\n- Topics from the request that v2.0 does not list as standalone objectives (wireless architectures/WLC, Telnet/HTTP management, threat vocabulary) are kept and labelled *supporting* or *supplementary*.\n- Hands-on activities: ${SIMS.length} animated simulations, ${CHALLENGES.length} terminal labs, ${LABS.length} troubleshooting labs, ${ALL_QUESTIONS.length} explained questions.\n- Two objectives are taught with real syntax but not executed by the simulator: SCP/SFTP file transfer (4.2) and running Ansible (5.5). This is stated in those lessons.`} />
      </div>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="fade-in max-w-3xl space-y-4">
      <PageHead kicker="About this course" title="Setup, honesty notes and sources" />
      <div className="card p-4"><Md src={`### Run it locally
~~~bash
# requires Node.js 18+ (20/22 recommended)
npm install
npm run dev            # development server at http://localhost:5173
npm run build          # production build in dist/
npm run build:single   # one self-contained HTML file in dist-single/index.html
npm run preview        # serve the production build
~~~
Stack: React 18, TypeScript, Vite, Tailwind CSS. Animations use SVG with requestAnimationFrame (no external animation library). Progress is stored in your browser's localStorage; nothing is sent to a server.`} /></div>
      <div className="card p-4"><Md src={`### What is simulated vs real
- **Terminal labs** run a simulated IOS/IOS XE device written for this course. It implements the commands listed in its "Supported commands" panel with real syntax, modes, abbreviations, error messages and generated show output. It does **not** run Cisco software and cannot configure real hardware. Neighbours (OSPF peers, LACP partners, remote hosts) are modelled from each exercise's scenario.
- **Troubleshooting labs** use pre-written outputs that reproduce the faulty network; command availability is limited to what each lab provides.
- **Packet simulations** are scripted step by step from protocol behaviour; addresses, timers and sequence numbers are realistic examples.
- **Exam questions** are written for this course and are **not** actual Cisco exam questions.
- Always confirm syntax for your exact platform and software release in Cisco's documentation before using it on production equipment.`} /></div>
      <div className="card p-4"><Md src={`### Primary sources
- ${BLUEPRINT} — the objective list this course follows (v2.0, effective 3 February 2027).
- ${CCNA_PAGE}
- IETF RFCs cited in each lesson's references (e.g. RFC 791, 826, 2131, 2328, 4291, 4861, 5798, 8200, 9293).
- IEEE 802.3 (Ethernet, PoE), 802.1Q (VLANs, MSTP), 802.1D/802.1w (STP/RSTP), 802.1AX (LACP), 802.1AB (LLDP), 802.11 (Wi-Fi), 802.1X.
- Cisco IOS XE configuration guides on cisco.com for command syntax.`} /></div>
    </div>
  );
}
