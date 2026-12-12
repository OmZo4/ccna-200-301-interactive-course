import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LinkStyle, PacketKind, Sim, SimMove, SimNode, SimTable } from '../types';
import { Topology, linkPoints } from './Topology';
import { Md } from '../md';
import { toggle } from '../store';

const pktStyle: Record<PacketKind, { fill: string; stroke: string; text: string; name: string }> = {
  frame: { fill: '#0e7490', stroke: '#22d3ee', text: '#ecfeff', name: 'Ethernet frame (unicast)' },
  packet: { fill: '#1d4ed8', stroke: '#60a5fa', text: '#eff6ff', name: 'IP packet / routed' },
  broadcast: { fill: '#b45309', stroke: '#fbbf24', text: '#fffbeb', name: 'Broadcast / flooded' },
  control: { fill: '#6d28d9', stroke: '#c4b5fd', text: '#f5f3ff', name: 'Control-plane message' },
  tagged: { fill: '#7e22ce', stroke: '#e879f9', text: '#fdf4ff', name: '802.1Q tagged frame' },
  error: { fill: '#9f1239', stroke: '#fb7185', text: '#fff1f2', name: 'Dropped / error' },
  reply: { fill: '#047857', stroke: '#34d399', text: '#ecfdf5', name: 'Reply' },
};

function ease(t: number) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

function PacketGlyph({ m, x, y, selected, onClick, dim }: { m: SimMove; x: number; y: number; selected: boolean; onClick: () => void; dim: boolean }) {
  const s = pktStyle[m.packet.kind];
  const label = m.packet.label.length > 14 ? m.packet.label.slice(0, 13) + '…' : m.packet.label;
  const w = Math.max(44, label.length * 6.2 + 14);
  return (
    <g transform={`translate(${x},${y})`} onClick={(e) => { e.stopPropagation(); onClick(); }} style={{ cursor: 'pointer' }} opacity={dim ? 0.55 : 1}>
      {m.packet.kind === 'broadcast' && !dim && <circle r={16} fill="none" stroke={s.stroke} strokeWidth={1.5} className="pulse-ring" />}
      {m.packet.kind === 'control' ? (
        <rect x={-w / 2} y={-10} width={w} height={20} rx={10} fill={s.fill} stroke={selected ? '#fbbf24' : s.stroke} strokeWidth={selected ? 2.5 : 1.5} filter="url(#glow)" />
      ) : (
        <rect x={-w / 2} y={-10} width={w} height={20} rx={4} fill={s.fill} stroke={selected ? '#fbbf24' : s.stroke} strokeWidth={selected ? 2.5 : 1.5} filter="url(#glow)" />
      )}
      {m.packet.kind === 'tagged' && <rect x={-w / 2 + 3} y={-7} width={6} height={14} rx={1} fill="#fde047" />}
      <text y={3.5} fontSize={9.5} fontWeight={700} fill={s.text} textAnchor="middle" fontFamily="ui-monospace, monospace">{label}</text>
      {m.drop && dim && (
        <g transform="translate(0,-18)">
          <circle r={8} fill="#9f1239" />
          <path d="M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5" stroke="white" strokeWidth={2} />
        </g>
      )}
    </g>
  );
}

function TableView({ t }: { t: SimTable }) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-ink-700 overflow-hidden">
      <div className="bg-slate-100 dark:bg-ink-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-cyan-100">{t.title}</div>
      <div className="overflow-x-auto">
        <table className="w-full text-[11.5px] font-mono">
          <thead><tr>{t.cols.map((c) => <th key={c} className="text-left px-2 py-1 text-slate-500 font-semibold">{c}</th>)}</tr></thead>
          <tbody>
            {t.rows.length === 0 && <tr><td colSpan={t.cols.length} className="px-2 py-1.5 text-slate-500 italic">(empty)</td></tr>}
            {t.rows.map((r, i) => (
              <tr key={i} className={t.hl?.includes(i) ? 'bg-amber-400/15 text-amber-700 dark:text-amber-200' : ''}>
                {r.map((c, j) => <td key={j} className="px-2 py-1 border-t border-slate-200 dark:border-ink-700 whitespace-nowrap">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function SimPlayer({ sim, compact = false }: { sim: Sim; compact?: boolean }) {
  const [vi, setVi] = useState(0);
  const [si, setSi] = useState(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selNode, setSelNode] = useState<string | null>(null);
  const [selPkt, setSelPkt] = useState<number | null>(null);
  const raf = useRef<number>();
  const holdTimer = useRef<number>();

  const variant = sim.variants[vi];
  const steps = variant.steps;
  const step = steps[si];
  const byId = useMemo(() => Object.fromEntries(sim.nodes.map((n) => [n.id, n])) as Record<string, SimNode>, [sim]);

  // effective (sticky) state up to current step
  const eff = useMemo(() => {
    const links: Record<string, LinkStyle> = {};
    const badges: Record<string, string> = {};
    const ports: Record<string, string> = {};
    let tables: SimTable[] = [];
    let down: string[] = [];
    const lanes: Record<string, Record<number, LinkStyle>> = {};
    for (let k = 0; k <= si; k++) {
      const s = steps[k];
      for (const [lid, m] of Object.entries(s.lanes ?? {})) lanes[lid] = { ...(lanes[lid] ?? {}), ...m };
      Object.assign(links, s.links ?? {});
      Object.assign(badges, s.badges ?? {});
      Object.assign(ports, s.ports ?? {});
      if (s.tables) tables = s.tables;
      if (s.down) down = s.down;
    }
    return { links, badges, ports, tables, down, lanes };
  }, [si, steps]);

  const hasMoves = (step.moves?.length ?? 0) > 0;

  // animation loop
  useEffect(() => {
    if (!animating) return;
    const dur = 1500 / speed;
    const start = performance.now() - t * dur;
    const tick = (now: number) => {
      const nt = Math.min(1, (now - start) / dur);
      setT(nt);
      if (nt < 1) raf.current = requestAnimationFrame(tick);
      else setAnimating(false);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animating, si, vi, speed]);

  // auto-advance when playing
  useEffect(() => {
    if (!playing || animating) return;
    if (t < 1 && hasMoves) { setAnimating(true); return; }
    if (si >= steps.length - 1) { setPlaying(false); toggle('simsSeen', sim.id, true); return; }
    holdTimer.current = window.setTimeout(() => {
      setSi((x) => x + 1); setT(0); setSelPkt(null);
    }, (hasMoves ? 1300 : 2400) / speed);
    return () => window.clearTimeout(holdTimer.current);
  }, [playing, animating, t, si, steps.length, hasMoves, speed, sim.id]);

  useEffect(() => { if (si === steps.length - 1 && (t >= 1 || !hasMoves)) toggle('simsSeen', sim.id, true); }, [si, t, hasMoves, steps.length, sim.id]);

  const stopAll = () => { setPlaying(false); setAnimating(false); window.clearTimeout(holdTimer.current); };
  const reset = () => { stopAll(); setSi(0); setT(0); setSelPkt(null); setSelNode(null); };
  const fwd = () => {
    stopAll();
    if (hasMoves && t < 1) { setAnimating(true); return; }
    if (si < steps.length - 1) { setSi(si + 1); setT(0); setSelPkt(null); const nx = steps[si + 1]; if (nx.moves?.length) setTimeout(() => setAnimating(true), 30); }
  };
  const back = () => { stopAll(); if (si > 0) { setSi(si - 1); setT(1); setSelPkt(null); } };
  const playPause = () => {
    if (playing) { stopAll(); return; }
    if (si >= steps.length - 1 && (t >= 1 || !hasMoves)) { setSi(0); setT(0); }
    setPlaying(true);
  };
  const changeVariant = (i: number) => { stopAll(); setVi(i); setSi(0); setT(0); setSelPkt(null); };

  const et = ease(t);
  const moves = step.moves ?? [];
  const pkt = selPkt !== null ? moves[selPkt] : null;
  const nodeTables = selNode ? eff.tables.filter((tb) => tb.title.toLowerCase().startsWith(byId[selNode]?.label.toLowerCase() + ' ')) : [];

  return (
    <div className={`card overflow-hidden ${compact ? '' : ''}`}>
      {/* header / variants */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-ink-700 px-3 py-2 bg-slate-50 dark:bg-ink-850">
        <span className="label mr-1">Scenario</span>
        {sim.variants.map((v, i) => (
          <button key={v.id} onClick={() => changeVariant(i)}
            className={`chip px-2 py-1 text-xs ${i === vi ? 'bg-cyan-500 text-ink-950' : 'bg-slate-200 text-slate-700 dark:bg-ink-700 dark:text-slate-200 hover:bg-ink-600'}`}>{v.label}</button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[1fr_300px]">
        <div className="relative grid-bg bg-slate-100/60 dark:bg-ink-950/60 p-2 overflow-x-auto scroll-thin" onClick={() => { setSelNode(null); setSelPkt(null); }}>
          <div style={{ minWidth: Math.min(sim.w, 600) }}><Topology w={sim.w} h={sim.h} nodes={sim.nodes} links={sim.links} active={step.active} linkStyles={eff.links}
            badges={eff.badges} ports={eff.ports} down={eff.down} laneStyles={eff.lanes} selected={selNode}
            onNode={(id) => { setSelNode(id); setSelPkt(null); }}>
            {moves.map((m, i) => {
              const a = byId[m.from], b = byId[m.to];
              if (!a || !b) return null;
              const link = sim.links.find((l) => (l.a === m.from && l.b === m.to) || (l.b === m.from && l.a === m.to));
              const lanes = link?.lanes ?? 1;
              const lane = m.lane ?? 0;
              // keep lane geometry consistent with link direction
              const p = link && link.a === m.to ? (() => { const q = linkPoints(b, a, lanes, lane); return { x1: q.x2, y1: q.y2, x2: q.x1, y2: q.y1 }; })() : linkPoints(a, b, lanes, lane);
              const tt = hasMoves ? (t === 0 && !animating ? 0 : et) : 0;
              const stopAt = m.drop ? 0.82 : 0.78;
              const k = 0.22 + (stopAt - 0.22) * tt;
              const x = p.x1 + (p.x2 - p.x1) * k, y = p.y1 + (p.y2 - p.y1) * k;
              return <PacketGlyph key={i} m={m} x={x} y={y} selected={selPkt === i} dim={t >= 1} onClick={() => { setSelPkt(i); setSelNode(null); }} />;
            })}
          </Topology></div>
          <div className="absolute left-2 top-2 rounded-md bg-white/80 dark:bg-ink-900/85 px-2 py-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Step {si + 1}/{steps.length}
          </div>
        </div>

        {/* side panel */}
        <div className="border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-ink-700 p-3 space-y-3 max-h-[560px] overflow-y-auto scroll-thin bg-white dark:bg-ink-900">
          {pkt ? (
            <div className="fade-in">
              <div className="flex items-center justify-between">
                <div className="label">Packet inspector</div>
                <button className="text-xs text-slate-500 hover:text-cyan-400" onClick={() => setSelPkt(null)}>close</button>
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{pkt.packet.label}</div>
              <div className="text-[11px] text-slate-500 mb-2">{byId[pkt.from]?.label} → {byId[pkt.to]?.label} · {pktStyle[pkt.packet.kind].name}</div>
              <table className="w-full text-[11.5px] font-mono">
                <tbody>
                  {pkt.packet.fields.map(([k, v]) => {
                    const ch = pkt.packet.changed?.includes(k);
                    return (
                      <tr key={k} className={ch ? 'bg-amber-400/15' : ''}>
                        <td className="py-1 pr-2 text-slate-500 align-top whitespace-nowrap">{k}</td>
                        <td className={`py-1 break-all ${ch ? 'text-amber-600 dark:text-amber-300 font-semibold' : 'text-slate-800 dark:text-slate-200'}`}>{v}{ch && ' ◂ changed'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : selNode ? (
            <div className="fade-in">
              <div className="flex items-center justify-between">
                <div className="label">Device inspector</div>
                <button className="text-xs text-slate-500 hover:text-cyan-400" onClick={() => setSelNode(null)}>close</button>
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{byId[selNode].label}</div>
              <table className="w-full text-[11.5px] font-mono mt-1.5 mb-2">
                <tbody>
                  {Object.entries(byId[selNode].info ?? {}).map(([k, v]) => (
                    <tr key={k}><td className="py-0.5 pr-2 text-slate-500 align-top whitespace-nowrap">{k}</td><td className="py-0.5 text-slate-800 dark:text-slate-200 break-all">{v}</td></tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-2">{nodeTables.map((tb) => <TableView key={tb.title} t={tb} />)}</div>
              {nodeTables.length === 0 && <div className="text-xs text-slate-500">No tables change on this device at this step.</div>}
            </div>
          ) : (
            <div className="fade-in">
              <div className="label">What is happening</div>
              <div className="mt-1 text-[15px] font-semibold text-slate-900 dark:text-white">{step.title}</div>
              <Md src={step.text} className="text-[13.5px]" />
              {moves.length > 0 && (
                <div className="mt-2">
                  <div className="label mb-1">Packets in this step (tap to inspect)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {moves.map((m, i) => (
                      <button key={i} onClick={() => setSelPkt(i)} className="chip px-2 py-1 text-[11px] border"
                        style={{ borderColor: pktStyle[m.packet.kind].stroke, color: pktStyle[m.packet.kind].stroke }}>
                        {m.packet.label}: {byId[m.from]?.label}→{byId[m.to]?.label}{m.drop ? ' ✕' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {!pkt && !selNode && eff.tables.length > 0 && (
            <div className="space-y-2">{eff.tables.map((tb) => <TableView key={tb.title} t={tb} />)}</div>
          )}
        </div>
      </div>

      {/* controls */}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 dark:border-ink-700 px-3 py-2 bg-slate-50 dark:bg-ink-850">
        <button className="btn-ghost" onClick={reset} title="Reset">⟲ Reset</button>
        <button className="btn-ghost" onClick={back} disabled={si === 0} title="Previous step">◂ Back</button>
        <button className="btn-primary min-w-[96px]" onClick={playPause}>
          {playing ? '❚❚ Pause' : si === 0 && t === 0 ? '▶ Start' : si >= steps.length - 1 && (t >= 1 || !hasMoves) ? '▶ Replay' : '▶ Resume'}
        </button>
        <button className="btn-ghost" onClick={fwd} disabled={si >= steps.length - 1 && (t >= 1 || !hasMoves)} title="Next step">Step ▸</button>
        <div className="ml-auto flex items-center gap-1 text-xs">
          <span className="text-slate-500">Speed</span>
          {[0.5, 1, 2].map((s) => (
            <button key={s} onClick={() => setSpeed(s)} className={`chip px-2 py-1 ${speed === s ? 'bg-cyan-500 text-ink-950' : 'bg-slate-200 dark:bg-ink-700 text-slate-600 dark:text-slate-300'}`}>{s}×</button>
          ))}
        </div>
        <div className="w-full h-1 rounded bg-slate-200 dark:bg-ink-700 overflow-hidden">
          <div className="h-full bg-cyan-500 transition-all" style={{ width: `${((si + (hasMoves ? t : 1)) / steps.length) * 100}%` }} />
        </div>
      </div>
      {!compact && (
        <div className="flex flex-wrap gap-3 px-3 py-2 text-[11px] text-slate-500 border-t border-slate-200 dark:border-ink-700">
          {Object.entries(pktStyle).map(([k, s]) => (
            <span key={k} className="inline-flex items-center gap-1"><span className="inline-block w-3 h-2.5 rounded-sm" style={{ background: s.fill, border: `1px solid ${s.stroke}` }} />{s.name}</span>
          ))}
          <span className="inline-flex items-center gap-1"><span className="inline-block w-4 h-[3px] bg-violet-400" />trunk</span>
          <span className="inline-flex items-center gap-1"><span className="text-rose-500 font-bold">⊗</span>blocked (STP)</span>
          <span>Tap any device or packet to inspect it.</span>
        </div>
      )}
    </div>
  );
}
