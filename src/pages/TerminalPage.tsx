import React from 'react';
import { CHALLENGES, FREEPLAY, challengeById, lessonById } from '../data';
import Terminal from '../components/Terminal';
import { Md } from '../md';
import { toggle, useStore } from '../store';
import { PageHead } from './Practice';

export function TerminalPage({ id }: { id?: string }) {
  const done = useStore((s) => s.challengesDone);
  if (id) {
    const c = challengeById(id);
    const f = FREEPLAY.find((x) => x.id === id);
    if (c) {
      const l = c.lesson ? lessonById(c.lesson) : undefined;
      const i = CHALLENGES.indexOf(c);
      return (
        <div className="fade-in space-y-4">
          <PageHead kicker={`Terminal lab ${i + 1}/${CHALLENGES.length} · objectives ${c.obj.join(', ')}`} title={c.title}><Md src={c.intro} /></PageHead>
          <Terminal key={c.id} make={c.make} tasks={c.tasks} suggestions={c.suggestions} onAllDone={() => toggle('challengesDone', c.id, true)} height={420} />
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            {l ? <a className="text-cyan-500" href={`#lesson-${l.id}`}>Lesson: {l.title}</a> : <span />}
            <span className="flex gap-3">
              {CHALLENGES[i - 1] && <a className="text-cyan-500" href={`#terminal-${CHALLENGES[i - 1].id}`}>← previous</a>}
              {CHALLENGES[i + 1] && <a className="text-cyan-500" href={`#terminal-${CHALLENGES[i + 1].id}`}>next lab →</a>}
            </span>
          </div>
        </div>
      );
    }
    if (f) return (
      <div className="fade-in space-y-4">
        <PageHead kicker="Free play" title={f.title}>No tasks — experiment freely. Use «?» to list commands and the "Supported commands" panel to see what the simulator implements.</PageHead>
        <Terminal key={f.id} make={f.make} height={460} suggestions={['enable', 'configure terminal', 'show running-config', 'show ip interface brief', 'show vlan brief', 'show cdp neighbors', 'show mac address-table', '?']} />
      </div>
    );
  }
  return (
    <div className="fade-in">
      <PageHead kicker="Configuration challenges" title="Simulated IOS terminal labs">Type real Cisco IOS commands (abbreviations, «?», Tab, history and «do» work) or tap suggested commands. Tasks are checked live against the simulated device's state. <b>This is a teaching simulator, not Cisco IOS</b>: it implements the commands listed in its "Supported commands" panel, with realistic modes, errors and show output.</PageHead>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {CHALLENGES.map((c) => (
          <a key={c.id} href={`#terminal-${c.id}`} className="card card-hover p-4">
            <div className="flex items-center gap-2 text-[11px]"><span className="text-slate-500">objectives {c.obj.join(', ')}</span>{done[c.id] && <span className="chip bg-emerald-500 text-white ml-auto">done ✓</span>}</div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">{c.title}</div>
            <div className="text-xs text-slate-500 mt-1">{c.tasks.length} tasks</div>
          </a>
        ))}
      </div>
      <h2 className="mt-6 mb-2 font-semibold text-slate-900 dark:text-white">Free play</h2>
      <div className="grid sm:grid-cols-3 gap-3">
        {FREEPLAY.map((f) => <a key={f.id} href={`#terminal-${f.id}`} className="card card-hover p-4 font-medium">{f.title}</a>)}
      </div>
    </div>
  );
}
