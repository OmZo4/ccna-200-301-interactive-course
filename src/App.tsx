import React, { useEffect, useMemo, useState } from 'react';
import { DOMAINS, GLOSSARY, LABS, LESSONS, SIMS } from './data';
import { update, useStore } from './store';
import Dashboard from './pages/Dashboard';
import LessonPage from './pages/LessonPage';
import { LabPage, LabsPage, SimPage, SimsPage } from './pages/Practice';
import { TerminalPage } from './pages/TerminalPage';
import { SubnettingPage } from './pages/SubnettingPage';
import { FlashcardsPage, GlossaryPage } from './pages/Study';
import { ExamPage, QuizBankPage } from './pages/Exam';
import { AboutPage, CoveragePage, ReviewPage } from './pages/Meta';

function useHash() {
  const [h, setH] = useState(() => window.location.hash || '#');
  useEffect(() => {
    const f = () => setH(window.location.hash || '#');
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return h;
}

const NAV: [string, string, string][] = [
  ['#', 'Dashboard', '◧'],
  ['#sims', 'Packet simulations', '⇄'],
  ['#terminal', 'Terminal labs', '›_'],
  ['#labs', 'Troubleshooting labs', '⚑'],
  ['#subnetting', 'Subnetting tools', '∕'],
  ['#practice', 'Quizzes & drag-drop', '✓'],
  ['#exam', 'Exam simulator', '⏱'],
  ['#flashcards', 'Flashcards', '❏'],
  ['#glossary', 'Glossary', 'Aa'],
  ['#review', 'My revision', '★'],
  ['#coverage', 'Syllabus coverage', '☰'],
  ['#about', 'Setup & sources', 'ⓘ'],
];

function Sidebar({ hash, onNav }: { hash: string; onNav: () => void }) {
  const completed = useStore((s) => s.completed);
  const bookmarks = useStore((s) => s.bookmarks);
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const cur = LESSONS.find((l) => hash === `#lesson-${l.id}`);
    return { [cur?.domain ?? 'F']: true };
  });
  return (
    <nav className="h-full overflow-y-auto scroll-thin px-3 pb-8">
      <div className="space-y-0.5 mt-2">
        {NAV.map(([to, label, icon]) => (
          <a key={to} href={to} onClick={onNav} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] transition ${hash === to || (to === '#' && hash === '') || (to !== '#' && (hash.startsWith(to) || hash.startsWith(to.replace(/s$/, '') + '-'))) ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-ink-800'}`}>
            <span className="w-5 text-center font-mono text-[12px] opacity-70">{icon}</span>{label}
          </a>
        ))}
      </div>
      <div className="label mt-5 mb-2 px-2">Course</div>
      {DOMAINS.map((d) => {
        const ls = LESSONS.filter((l) => l.domain === d.id);
        const done = ls.filter((l) => completed[l.id]).length;
        return (
          <div key={d.id} className="mb-1">
            <button onClick={() => setOpen((o) => ({ ...o, [d.id]: !o[d.id] }))} className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-ink-800">
              <span className="w-1.5 h-5 rounded-full" style={{ background: d.color }} />
              <span className="flex-1 text-[13px] font-semibold text-slate-800 dark:text-slate-100">{d.short}{d.weight ? <span className="text-slate-500 font-normal"> · {d.weight}%</span> : null}</span>
              <span className="text-[11px] text-slate-500">{done}/{ls.length}</span>
              <span className="text-slate-400 text-xs">{open[d.id] ? '▾' : '▸'}</span>
            </button>
            {open[d.id] && (
              <div className="ml-3 border-l border-slate-200 dark:border-ink-700 pl-2 my-1 space-y-0.5">
                {ls.map((l) => {
                  const active = hash === `#lesson-${l.id}`;
                  return (
                    <a key={l.id} href={`#lesson-${l.id}`} onClick={onNav} className={`flex items-start gap-2 rounded-md px-2 py-1 text-[12.5px] leading-snug ${active ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-200' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'}`}>
                      <span className={`mt-[3px] inline-flex h-3.5 w-3.5 flex-none items-center justify-center rounded-full text-[8px] font-bold ${completed[l.id] ? 'bg-emerald-500 text-white' : 'border border-slate-400 dark:border-ink-500'}`}>{completed[l.id] ? '✓' : ''}</span>
                      <span className="flex-1">{l.title}</span>
                      {bookmarks[l.id] && <span className="text-amber-400">★</span>}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function Search() {
  const [qq, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const res = useMemo(() => {
    const t = qq.trim().toLowerCase();
    if (t.length < 2) return [];
    const out: { label: string; sub: string; to: string }[] = [];
    for (const l of LESSONS) if (l.title.toLowerCase().includes(t) || l.objectives.some((o) => o.startsWith(t))) out.push({ label: l.title, sub: `Lesson · ${l.objectives.join(', ') || l.scope}`, to: `#lesson-${l.id}` });
    for (const s of SIMS) if (s.title.toLowerCase().includes(t)) out.push({ label: s.title, sub: 'Simulation', to: `#sim-${s.id}` });
    for (const lb of LABS) if (lb.title.toLowerCase().includes(t)) out.push({ label: lb.title, sub: 'Troubleshooting lab', to: `#lab-${lb.id}` });
    for (const [term, def, l] of GLOSSARY) if (term.toLowerCase().includes(t)) out.push({ label: term, sub: def.slice(0, 70) + '…', to: `#lesson-${l}` });
    if (out.length < 6) for (const l of LESSONS) if (!out.some((o) => o.to.endsWith(l.id)) && (l.technical + l.intuition).toLowerCase().includes(t)) out.push({ label: l.title, sub: 'Mentioned in lesson', to: `#lesson-${l.id}` });
    return out.slice(0, 12);
  }, [qq]);
  return (
    <div className="relative flex-1 max-w-md">
      <input value={qq} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 200)}
        placeholder="Search lessons, labs, terms (e.g. OSPF, 2.5, PoE)…" className="w-full rounded-lg border border-slate-300 dark:border-ink-600 bg-white dark:bg-ink-850 px-3 py-1.5 text-sm outline-none focus:border-cyan-500" />
      {open && res.length > 0 && (
        <div className="absolute z-50 mt-1 w-full card shadow-xl max-h-96 overflow-y-auto scroll-thin">
          {res.map((r, i) => (
            <a key={i} href={r.to} onClick={() => { setOpen(false); setQ(''); }} className="block px-3 py-2 hover:bg-slate-100 dark:hover:bg-ink-800 border-b border-slate-100 dark:border-ink-800 last:border-0">
              <div className="text-sm text-slate-900 dark:text-white">{r.label}</div>
              <div className="text-[11px] text-slate-500">{r.sub}</div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const hash = useHash();
  const theme = useStore((s) => s.theme);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); document.documentElement.classList.toggle('light', theme === 'light'); }, [theme]);
  useEffect(() => { document.getElementById('main')?.scrollTo({ top: 0 }); window.scrollTo({ top: 0 }); }, [hash]);

  // routes are plain hash names (#lesson-d2-stp, #sim-arp, #exam); legacy #/a/b also accepted
  const raw = decodeURIComponent(hash.replace(/^#\/?/, ''));
  const m = /^(lesson|sim|lab|terminal)-(.+)$/.exec(raw);
  const parts = m ? [m[1], m[2]] : raw.split('/');
  let page: React.ReactNode;
  switch (parts[0]) {
    case '': page = <Dashboard />; break;
    case 'lesson': page = <LessonPage id={parts[1]} />; break;
    case 'sims': page = <SimsPage />; break;
    case 'sim': page = <SimPage id={parts[1]} />; break;
    case 'labs': page = <LabsPage />; break;
    case 'lab': page = <LabPage id={parts[1]} />; break;
    case 'terminal': page = <TerminalPage id={parts[1]} />; break;
    case 'subnetting': page = <SubnettingPage />; break;
    case 'practice': page = <QuizBankPage />; break;
    case 'exam': page = <ExamPage />; break;
    case 'flashcards': page = <FlashcardsPage />; break;
    case 'glossary': page = <GlossaryPage />; break;
    case 'review': page = <ReviewPage />; break;
    case 'coverage': page = <CoveragePage />; break;
    case 'about': page = <AboutPage />; break;
    default: page = <div className="p-8">Page not found. <a className="text-cyan-500 underline" href="#">Go to the dashboard</a>.</div>;
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-slate-200 dark:border-ink-700 bg-white/90 dark:bg-ink-950/90 backdrop-blur px-3 sm:px-4 h-14">
        <button className="lg:hidden btn-ghost !px-2" onClick={() => setDrawer(true)} aria-label="Open menu">☰</button>
        <a href="#" className="flex items-center gap-2 mr-2">
          <svg width="26" height="26" viewBox="0 0 26 26"><rect width="26" height="26" rx="7" fill="#0e7490" /><path d="M6 13h4l2-5 3 10 2-5h3" stroke="#ecfeff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div className="leading-tight hidden sm:block">
            <div className="text-[13.5px] font-bold text-slate-900 dark:text-white">CCNA 200-301 <span className="text-cyan-500">v2.0</span></div>
            <div className="text-[10.5px] text-slate-500">Interactive Master Course</div>
          </div>
        </a>
        <Search />
        <button className="btn-ghost !px-2 ml-auto" onClick={() => update((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))} aria-label="Toggle dark mode" title="Toggle dark mode">{theme === 'dark' ? '☀' : '☾'}</button>
      </header>
      <div className="flex">
        <aside className="hidden lg:block w-72 flex-none border-r border-slate-200 dark:border-ink-700 h-[calc(100vh-3.5rem)] sticky top-14 bg-white/60 dark:bg-ink-900/40">
          <Sidebar hash={hash} onNav={() => {}} />
        </aside>
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
            <div className="absolute left-0 top-0 bottom-0 w-80 max-w-[85vw] bg-white dark:bg-ink-900 shadow-2xl fade-in">
              <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200 dark:border-ink-700">
                <span className="font-semibold">Menu</span>
                <button className="btn-ghost !px-2" onClick={() => setDrawer(false)}>✕</button>
              </div>
              <div className="h-[calc(100%-3.5rem)]"><Sidebar hash={hash} onNav={() => setDrawer(false)} /></div>
            </div>
          </div>
        )}
        <main id="main" className="flex-1 min-w-0 grid-bg">
          <div className="mx-auto max-w-6xl px-3 sm:px-6 py-6">{page}</div>
        </main>
      </div>
    </div>
  );
}
