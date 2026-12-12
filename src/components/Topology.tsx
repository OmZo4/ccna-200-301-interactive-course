import React from 'react';
import type { LinkStyle, NodeKind, SimLink, SimNode } from '../types';

const R = 24;

export function laneOffset(lanes: number, lane: number) {
  return (lane - (lanes - 1) / 2) * 7;
}

export function linkPoints(a: SimNode, b: SimNode, lanes = 1, lane = 0) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const off = laneOffset(lanes, lane);
  return { x1: a.x + nx * off, y1: a.y + ny * off, x2: b.x + nx * off, y2: b.y + ny * off };
}

const linkColor: Record<LinkStyle, string> = {
  normal: '#3a4f78',
  trunk: '#a78bfa',
  blocked: '#f43f5e',
  down: '#475569',
  active: '#22d3ee',
  wan: '#64748b',
};

export function DeviceIcon({ kind, x, y, active, down, onClick }: { kind: NodeKind; x: number; y: number; active?: boolean; down?: boolean; onClick?: () => void }) {
  const stroke = down ? '#64748b' : active ? '#22d3ee' : '#5b7bb5';
  const fill = down ? '#1e293b' : '#0f1b33';
  const glyph = '#cbd5e1';
  let inner: React.ReactNode = null;
  switch (kind) {
    case 'switch':
    case 'l3switch':
      inner = (
        <g stroke={glyph} strokeWidth={1.6} fill="none" strokeLinecap="round">
          <path d="M-11 -5 H9 M5 -9 L9 -5 L5 -1" />
          <path d="M11 5 H-9 M-5 1 L-9 5 L-5 9" />
          {kind === 'l3switch' && <text x={0} y={-12} fontSize={7} fill="#22d3ee" stroke="none" textAnchor="middle" fontWeight={700}>L3</text>}
        </g>
      );
      break;
    case 'router':
      inner = (
        <g stroke={glyph} strokeWidth={1.6} fill="none" strokeLinecap="round">
          <path d="M0 -11 V-3 M-3 -7 L0 -11 L3 -7" />
          <path d="M0 11 V3 M-3 7 L0 11 L3 7" />
          <path d="M-11 0 H-3 M-7 -3 L-3 0 L-7 3" />
          <path d="M11 0 H3 M7 -3 L3 0 L7 3" />
        </g>
      );
      break;
    case 'pc':
      inner = (
        <g stroke={glyph} strokeWidth={1.5} fill="none">
          <rect x={-10} y={-9} width={20} height={13} rx={1.5} />
          <path d="M-4 9 H4 M0 4 V9" />
        </g>
      );
      break;
    case 'server':
      inner = (
        <g stroke={glyph} strokeWidth={1.5} fill="none">
          <rect x={-8} y={-11} width={16} height={22} rx={1.5} />
          <path d="M-5 -5 H5 M-5 0 H5 M-5 5 H5" />
        </g>
      );
      break;
    case 'cloud':
      inner = <path d="M-10 5 a5 5 0 0 1 1 -10 a7 7 0 0 1 13 -1 a5 5 0 0 1 6 6 a4 4 0 0 1 -2 5 z" stroke={glyph} strokeWidth={1.5} fill="none" />;
      break;
    case 'ap':
      inner = (
        <g stroke={glyph} strokeWidth={1.5} fill="none" strokeLinecap="round">
          <circle r={2} fill={glyph} />
          <path d="M-6 -6 a8.5 8.5 0 0 1 12 0 M-10 -10 a14 14 0 0 1 20 0" />
          <path d="M0 2 V10" />
        </g>
      );
      break;
    case 'wlc':
      inner = (
        <g stroke={glyph} strokeWidth={1.5} fill="none">
          <rect x={-11} y={-6} width={22} height={12} rx={2} />
          <path d="M-5 -10 a7 7 0 0 1 10 0" />
        </g>
      );
      break;
    case 'phone':
      inner = (
        <g stroke={glyph} strokeWidth={1.5} fill="none">
          <rect x={-9} y={-6} width={18} height={13} rx={2} />
          <path d="M-9 -6 Q0 -14 9 -6" />
        </g>
      );
      break;
    case 'firewall':
      inner = (
        <g stroke={glyph} strokeWidth={1.4} fill="none">
          <rect x={-10} y={-9} width={20} height={18} />
          <path d="M-10 -3 H10 M-10 3 H10 M-3 -9 V-3 M4 -3 V3 M-3 3 V9" />
        </g>
      );
      break;
  }
  const shape = kind === 'router' ? <circle r={R} fill={fill} stroke={stroke} strokeWidth={2} />
    : kind === 'pc' || kind === 'server' || kind === 'phone' ? <rect x={-R} y={-R + 4} width={R * 2} height={R * 2 - 8} rx={10} fill={fill} stroke={stroke} strokeWidth={2} />
      : <rect x={-R} y={-R + 6} width={R * 2} height={R * 2 - 12} rx={8} fill={fill} stroke={stroke} strokeWidth={2} />;
  return (
    <g transform={`translate(${x},${y})`} onClick={onClick} style={{ cursor: onClick ? 'pointer' : 'default' }}>
      {active && <circle r={30} fill="none" stroke="#22d3ee" strokeWidth={2} className="pulse-ring" />}
      {shape}
      {inner}
    </g>
  );
}

export interface TopologyProps {
  w: number;
  h: number;
  nodes: SimNode[];
  links: SimLink[];
  active?: string[];
  linkStyles?: Record<string, LinkStyle>;
  badges?: Record<string, string>;
  ports?: Record<string, string>;
  down?: string[];
  laneStyles?: Record<string, Record<number, LinkStyle>>;
  selected?: string | null;
  onNode?: (id: string) => void;
  children?: React.ReactNode;
}

export function Topology({ w, h, nodes, links, active = [], linkStyles = {}, badges = {}, ports = {}, down = [], laneStyles = {}, selected, onNode, children }: TopologyProps) {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto select-none" role="img">
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {links.map((l) => {
        const a = byId[l.a], b = byId[l.b];
        if (!a || !b) return null;
        const style = linkStyles[l.id] ?? l.style ?? 'normal';
        const lanes = l.lanes ?? 1;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        return (
          <g key={l.id}>
            {Array.from({ length: lanes }).map((_, k) => {
              const p = linkPoints(a, b, lanes, k);
              const ls = laneStyles[l.id]?.[k] ?? style;
              return (
                <line key={k} {...p} stroke={linkColor[ls]} strokeWidth={ls === 'trunk' ? 3.5 : 2.5}
                  strokeDasharray={ls === 'down' ? '5 5' : ls === 'wan' ? '2 4' : ls === 'blocked' && lanes > 1 ? '3 3' : undefined}
                  opacity={ls === 'down' ? 0.45 : 1} />
              );
            })}
            {lanes > 1 && (
              <ellipse cx={mx} cy={my} rx={10} ry={lanes * 5 + 4} fill="none" stroke="#22d3ee" strokeWidth={1.5} opacity={0.7}
                transform={`rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI} ${mx} ${my})`} />
            )}
            {style === 'blocked' && (
              <g transform={`translate(${mx},${my})`}>
                <circle r={8} fill="#1a0b14" stroke="#f43f5e" strokeWidth={2} />
                <path d="M-4 -4 L4 4 M4 -4 L-4 4" stroke="#f43f5e" strokeWidth={2} />
              </g>
            )}
            {style === 'down' && (
              <text x={mx} y={my - 6} fontSize={10} fill="#f43f5e" textAnchor="middle" fontWeight={700}>✕ DOWN</text>
            )}
            {l.label && style !== 'down' && (
              <text x={mx} y={my - 8} fontSize={10} fill="#94a3b8" textAnchor="middle">{l.label}</text>
            )}
            {[['a', l.aPort], ['b', l.bPort]].map(([end, port]) => {
              if (!port) return null;
              const from = end === 'a' ? a : b, to = end === 'a' ? b : a;
              const t = 38 / (Math.hypot(to.x - from.x, to.y - from.y) || 1);
              const px = from.x + (to.x - from.x) * t, py = from.y + (to.y - from.y) * t;
              const role = ports[`${l.id}:${from.id}`];
              return (
                <g key={end as string}>
                  <text x={px} y={py + (role ? -4 : 3)} fontSize={9} fill="#7dd3fc" textAnchor="middle" fontFamily="monospace">{port}</text>
                  {role && (
                    <text x={px} y={py + 8} fontSize={9} fontWeight={700} textAnchor="middle"
                      fill={role.startsWith('Alt') || role === 'BLK' ? '#f43f5e' : role === 'Root' || role === 'RP' ? '#fbbf24' : '#34d399'}>{role}</text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
      {nodes.map((n) => (
        <g key={n.id}>
          {selected === n.id && <circle cx={n.x} cy={n.y} r={33} fill="none" stroke="#fbbf24" strokeWidth={1.5} strokeDasharray="3 3" />}
          <DeviceIcon kind={n.kind} x={n.x} y={n.y} active={active.includes(n.id)} down={down.includes(n.id)} onClick={onNode ? () => onNode(n.id) : undefined} />
          <text x={n.x} y={n.y + 38} fontSize={12} fontWeight={600} fill="currentColor" textAnchor="middle" className="fill-slate-700 dark:fill-slate-100">{n.label}</text>
          {n.sub && <text x={n.x} y={n.y + 51} fontSize={9.5} fill="#7c8db0" textAnchor="middle" fontFamily="monospace">{n.sub}</text>}
          {badges[n.id] && (
            <g transform={`translate(${n.x},${n.y - 36})`}>
              <rect x={-24} y={-9} width={48} height={16} rx={8} fill="#fbbf24" />
              <text y={3} fontSize={9} fontWeight={800} fill="#0a1222" textAnchor="middle">{badges[n.id]}</text>
            </g>
          )}
        </g>
      ))}
      {children}
    </svg>
  );
}
