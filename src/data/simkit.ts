import type { PacketKind, SimMove, SimPacket, SimTable } from '../types';

export const P = (label: string, kind: PacketKind, fields: [string, string][], changed?: string[]): SimPacket => ({ label, kind, fields, changed });
export const mv = (from: string, to: string, packet: SimPacket, extra: Partial<SimMove> = {}): SimMove => ({ from, to, packet, ...extra });
export const T = (title: string, cols: string[], rows: string[][], hl?: number[]): SimTable => ({ title, cols, rows, hl });

export interface EthIp {
  smac: string; dmac: string; sip?: string; dip?: string; ttl?: number; proto?: string; sport?: number | string; dport?: number | string;
  vlan?: string; etype?: string; flags?: string; extra?: [string, string][];
}

export function ethIp(o: EthIp): [string, string][] {
  const f: [string, string][] = [
    ['Dst MAC', o.dmac],
    ['Src MAC', o.smac],
    ['VLAN', o.vlan ?? 'untagged (access port)'],
    ['EtherType', o.etype ?? '0x0800 (IPv4)'],
  ];
  if (o.sip) f.push(['Src IP', o.sip]);
  if (o.dip) f.push(['Dst IP', o.dip]);
  if (o.ttl !== undefined) f.push(['TTL', String(o.ttl)]);
  if (o.proto) f.push(['Protocol', o.proto]);
  if (o.sport !== undefined) f.push(['Src port', String(o.sport)]);
  if (o.dport !== undefined) f.push(['Dst port', String(o.dport)]);
  if (o.flags) f.push(['Flags', o.flags]);
  if (o.extra) f.push(...o.extra);
  return f;
}

export const BCAST = 'FFFF.FFFF.FFFF';
