import React, { useMemo, useState } from 'react';
import { DOMAINS, FLASHCARDS, GLOSSARY, lessonById } from '../data';
import { Inline } from '../md';
import { toggle, useStore } from '../store';
import { PageHead } from './Practice';

export function FlashcardsPage() {
  const known = useStore((s) => s.cardsKnown);
  const [dom, setDom] = useState('all');
  const [hideKnown, setHideKnown] = useState(true);
  const [seed, setSeed] = useState(1);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const deck = useMemo(() => {
    let d = FLASHCARDS.filter((c) => dom === 'all' || c.domain === dom);
    if (hideKnown) d = d.filter((c) => !known[c.id]);
    if (seed > 1) { d = [...d]; let s = seed; for (let k = d.length - 1; k > 0; k--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (k + 1)); [d[k], d[j]] = [d[j], d[k]]; } }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dom, hideKnown, seed, hideKnown ? Object.keys(known).length : 0]);
  const c = deck[Math.min(i, deck.length - 1)];
  const go = (n: number) => { setFlip(false); setI((x) => Math.max(0, Math.min(deck.length - 1, x + n))); };
  return (
    <div className="fade-in max-w-3xl">
      <PageHead kicker="Active recall" title="Flashcards">{FLASHCARDS.length} cards from lesson summaries and the glossary. Tap the card to flip it; mark cards you know to remove them from the deck.</PageHead>
      <div className="flex flex-wrap gap-1.5 mb-3">
        <button onClick={() => { setDom('all'); setI(0); }} className={`chip px-2 py-1 ${dom === 'all' ? 'bg-cyan-500 text-ink-950' : 'bg-slate-200 dark:bg-ink-700'}`}>All</button>
        {DOMAINS.map((d) => <button key={d.id} onClick={() => { setDom(d.id); setI(0); }} className={`chip px-2 py-1 ${dom === d.id ? 'bg-cyan-500 text-ink-950' : 'bg-slate-200 dark:bg-ink-700'}`}>{d.short}</button>)}
      </div>
      <div className="flex flex-wrap gap-3 items-center mb-3 text-sm">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={hideKnown} onChange={(e) => { setHideKnown(e.target.checked); setI(0); }} className="accent-cyan-500" /> Hide known cards</label>
        <button className="btn-ghost !py-1 !text-xs" onClick={() => { setSeed(Date.now() % 100000); setI(0); setFlip(false); }}>Shuffle</button>
        <span className="text-slate-500 ml-auto">{deck.length ? `${Math.min(i, deck.length - 1) + 1} / ${deck.length}` : '0 cards'} · {Object.keys(known).length} known</span>
      </div>
      {c ? (
        <>
          <button onClick={() => setFlip(!flip)} className={`card w-full min-h-[220px] p-6 flex flex-col items-center justify-center text-center transition ${flip ? 'border-cyan-500/60' : ''}`}>
            <div className="label mb-2">{flip ? 'Answer' : 'Question'} · {lessonById(c.lesson)?.title}</div>
            <div className={`text-lg ${flip ? 'text-slate-800 dark:text-slate-100' : 'font-semibold text-slate-900 dark:text-white'}`}><Inline text={flip ? c.back : c.front} /></div>
            {!flip && <div className="mt-4 text-xs text-slate-500">tap to reveal</div>}
          </button>
          <div className="mt-3 flex flex-wrap gap-2 justify-between">
            <button className="btn-ghost" onClick={() => go(-1)} disabled={i === 0}>◂ Previous</button>
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={() => { toggle('cardsKnown', c.id, true); setFlip(false); if (!hideKnown) go(1); }}>✓ I know this</button>
              <a className="btn-ghost" href={`#lesson-${c.lesson}`}>Open lesson</a>
            </div>
            <button className="btn-primary" onClick={() => go(1)} disabled={i >= deck.length - 1}>Next ▸</button>
          </div>
        </>
      ) : (
        <div className="card p-6 text-center">All cards in this selection are marked known. <button className="text-cyan-500 underline" onClick={() => setHideKnown(false)}>Show them again</button></div>
      )}
    </div>
  );
}

export function GlossaryPage() {
  const [q, setQ] = useState('');
  const list = GLOSSARY.filter(([t, d]) => (t + ' ' + d).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a[0].localeCompare(b[0]));
  return (
    <div className="fade-in max-w-4xl">
      <PageHead kicker="Reference" title="Searchable glossary">{GLOSSARY.length} terms, each linked to the lesson where it is taught.</PageHead>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter terms…" className="w-full mb-4 rounded-lg border border-slate-300 dark:border-ink-600 bg-white dark:bg-ink-900 px-3 py-2" />
      <div className="card divide-y divide-slate-200 dark:divide-ink-700">
        {list.map(([t, d, l]) => (
          <div key={t} className="px-4 py-2.5 flex flex-col sm:flex-row sm:gap-4">
            <div className="sm:w-48 flex-none font-semibold text-slate-900 dark:text-white">{t}</div>
            <div className="flex-1 text-[14px]">{d} <a href={`#lesson-${l}`} className="text-cyan-500 text-xs whitespace-nowrap">→ lesson</a></div>
          </div>
        ))}
        {list.length === 0 && <div className="p-4 text-slate-500">No matching terms.</div>}
      </div>
    </div>
  );
}
