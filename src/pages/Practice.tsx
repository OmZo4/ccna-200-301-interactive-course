import React from 'react';
import { LABS, SIMS, labById, lessonById, simById } from '../data';
import SimPlayer from '../components/SimPlayer';
import TroubleLabView from '../components/TroubleLabView';
import { Topology } from '../components/Topology';
import { useStore } from '../store';

export function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-5">
      <div className="label text-cyan-600 dark:text-cyan-400">{kicker}</div>
      <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
      {children && <div className="mt-2 text-[14.5px] max-w-3xl">{children}</div>}
    </header>
  );
}

export function SimsPage() {
  const seen = useStore((s) => s.simsSeen);
  return (
    <div className="fade-in">
      <PageHead kicker="Packet animation laboratories" title="Watch the network work">Each simulation is built for this course: packets travel along the cables step by step, and every device and packet can be inspected. Use Start / Pause / Step / Back / Reset, change the speed, and switch scenarios to change the destination or the situation.</PageHead>
      <div className="grid sm:grid-cols-2 gap-3">
        {SIMS.map((s) => (
          <a key={s.id} href={`#sim-${s.id}`} className="card card-hover overflow-hidden">
            <div className="grid-bg bg-slate-100/70 dark:bg-ink-950/70 p-1 pointer-events-none"><Topology w={s.w} h={s.h} nodes={s.nodes} links={s.links} /></div>
            <div className="p-4">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-white">{s.title}</span>
                {seen[s.id] && <span className="chip bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">watched</span>}
              </div>
              <p className="text-[13px] mt-1 text-slate-600 dark:text-slate-400">{s.blurb}</p>
              <div className="text-[11px] text-slate-500 mt-2">{s.variants.length} scenarios · objectives {s.objectives.join(', ')}</div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

export function SimPage({ id }: { id: string }) {
  const s = simById(id);
  if (!s) return <div>Simulation not found. <a className="text-cyan-500 underline" href="#sims">All simulations</a></div>;
  const l = s.lesson ? lessonById(s.lesson) : undefined;
  return (
    <div className="fade-in space-y-4">
      <PageHead kicker={`Simulation · objectives ${s.objectives.join(', ')}`} title={s.title}>{s.blurb}</PageHead>
      <SimPlayer sim={s} />
      <div className="flex flex-wrap gap-3 text-sm">
        {l && <a className="text-cyan-500" href={`#lesson-${l.id}`}>Related lesson: {l.title} →</a>}
        <a className="text-cyan-500" href="#sims">All simulations</a>
      </div>
      <p className="text-xs text-slate-500">Values such as MAC addresses, sequence numbers and timers are realistic examples chosen for teaching; the protocol behaviour follows the referenced standards.</p>
    </div>
  );
}

export function LabsPage() {
  const solved = useStore((s) => s.labsSolved);
  return (
    <div className="fade-in">
      <PageHead kicker="Troubleshooting laboratories" title="Find the fault">Each lab presents a topology and user symptoms. Investigate by running commands on the devices (outputs captured from the broken network), use hints if needed, then submit your diagnosis. The solution, fix commands and explanation unlock after a correct diagnosis (or if you give up).</PageHead>
      <div className="grid sm:grid-cols-2 gap-3">
        {LABS.map((l) => (
          <a key={l.id} href={`#lab-${l.id}`} className="card card-hover p-4">
            <div className="flex items-center gap-2">
              <span className={`chip ${l.difficulty === 'Easy' ? 'bg-emerald-500/15 text-emerald-600' : l.difficulty === 'Medium' ? 'bg-amber-500/15 text-amber-600' : 'bg-rose-500/15 text-rose-600'}`}>{l.difficulty}</span>
              <span className="text-[11px] text-slate-500">objectives {l.objectives.join(', ')}</span>
              {solved[l.id] && <span className="chip bg-emerald-500 text-white ml-auto">solved ✓</span>}
            </div>
            <div className="mt-2 font-semibold text-slate-900 dark:text-white">{l.title}</div>
          </a>
        ))}
      </div>
    </div>
  );
}

export function LabPage({ id }: { id: string }) {
  const l = labById(id);
  if (!l) return <div>Lab not found. <a className="text-cyan-500 underline" href="#labs">All labs</a></div>;
  const i = LABS.indexOf(l);
  return (
    <div className="fade-in">
      <PageHead kicker={`Troubleshooting lab ${i + 1}/${LABS.length} · ${l.difficulty} · objectives ${l.objectives.join(', ')}`} title={l.title} />
      <TroubleLabView key={l.id} lab={l} />
      <div className="mt-4 flex justify-between text-sm">
        {LABS[i - 1] ? <a className="text-cyan-500" href={`#lab-${LABS[i - 1].id}`}>← {LABS[i - 1].title}</a> : <span />}
        {LABS[i + 1] ? <a className="text-cyan-500" href={`#lab-${LABS[i + 1].id}`}>{LABS[i + 1].title} →</a> : <span />}
      </div>
    </div>
  );
}
