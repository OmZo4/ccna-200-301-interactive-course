/*
 * Simulated Cisco IOS / IOS XE device.
 * This is a teaching model, NOT real IOS: it implements the subset of commands listed in
 * SUPPORTED (see bottom) with realistic syntax, modes, abbreviations, error messages and show output.
 * Neighbours (OSPF peers, LACP partners, connected cables, remote hosts) come from a static `env`
 * description supplied by each exercise.
 */
import { classfulLen, inSubnet, intToIp, ipToInt, isIp, isMask, lenToMask, maskToLen, networkOf } from './ip';

export type DevKind = 'switch' | 'l3switch' | 'router';
export type Mode = 'user' | 'priv' | 'config' | 'if' | 'vlan' | 'router' | 'line' | 'dhcp' | 'acl' | 'block';

export interface Intf {
  name: string;
  desc?: string;
  shutdown: boolean;
  switchport: boolean;
  mode: 'dynamic auto' | 'access' | 'trunk';
  trunkEncap?: 'dot1q';
  accessVlan: number;
  voiceVlan?: number;
  nativeVlan: number;
  allowed: string; // "ALL" or list
  ip?: string;
  mask?: string;
  secondary?: never;
  ipv6: string[];
  ipv6ll?: string;
  channelGroup?: number;
  channelMode?: string;
  portfast: boolean;
  bpduguard: boolean;
  rootguard: boolean;
  loopguard: boolean;
  nat?: 'inside' | 'outside';
  aclIn?: string;
  aclOut?: string;
  helper: string[];
  encapVlan?: number;
  encapNative?: boolean;
  speed?: string;
  duplex?: string;
  psec: boolean;
  psecMax: number;
  psecViolation: 'shutdown' | 'restrict' | 'protect';
  psecSticky: boolean;
  hsrp?: { group: number; ip?: string; priority: number; preempt: boolean; version?: number };
  ospfCost?: number;
  ospfPriority?: number;
  ospfNet?: 'point-to-point' | 'broadcast';
  ospfArea?: { pid: number; area: string };
  ospf6Area?: { pid: number; area: string };
  extra: string[];
}

export interface Env {
  connected?: string[]; // physical interfaces with a cable to a live peer
  ospfPeers?: Record<string, { rid: string; ip: string; area: string; routes?: { net: string; len: number; cost: number }[] }>;
  lacpPeer?: Record<number, string>; // channel-group -> peer mode
  stpRoot?: { priority: number; mac: string; viaPort: string; cost: number };
  hsrpPeer?: { priority: number; preempt: boolean; ip: string };
  hosts?: string[]; // remote IPs that answer pings if a route + up egress exists
  natInside?: { ip: string; port: number; dst: string; dport: number }[];
  dhcpClients?: Record<string, string[]>; // interface -> client MACs
  macs?: { vlan: number; mac: string; port: string }[];
  cdp?: { dev: string; local: string; hold: number; cap: string; platform: string; port: string }[];
}

export interface Device {
  kind: DevKind;
  model: string;
  hostname: string;
  intfs: Record<string, Intf>;
  order: string[];
  vlans: Record<number, string>;
  routes: { net: string; mask: string; nh?: string; intf?: string; ad: number }[];
  v6routes: { prefix: string; nh: string; ad: number }[];
  ospf?: { pid: number; rid?: string; networks: { ip: string; wild: string; area: string }[]; passive: string[]; defaultOrig: boolean; refBw?: number };
  ospf6?: { pid: number; rid?: string };
  stpMode: 'pvst' | 'rapid-pvst';
  stpPri: Record<number, number>;
  portfastDefault: boolean;
  bpduguardDefault: boolean;
  enableSecret?: string;
  enablePassword?: string;
  users: Record<string, { priv: number; secret: string }>;
  domain?: string;
  rsa?: number;
  sshV2: boolean;
  lines: Record<string, { login: '' | 'login' | 'login local'; password?: string; transport?: string; execTimeout?: string; logsync: boolean; accessClass?: string }>;
  ipRouting: boolean;
  ipv6Routing: boolean;
  defaultGateway?: string;
  acls: Record<string, { type: 'standard' | 'extended'; named: boolean; lines: { seq: number; text: string }[] }>;
  dhcpExcluded: [string, string][];
  pools: Record<string, { network?: string; mask?: string; router?: string; dns: string[]; domain?: string; lease?: string }>;
  nat: string[];
  natPools: Record<string, { start: string; end: string; mask: string }>;
  extraGlobal: string[];
  blocks: { header: string; lines: string[] }[];
  passwordEncryption: boolean;
  env: Env;
  startup: string | null;
  saved?: string; // JSON snapshot of saved state
  arpSeen: Record<string, true>;
  history: string[];
}

export interface Session {
  mode: Mode;
  ctx: string[]; // interfaces / vlan ids / acl name / pool name
  blockIdx?: number;
  blockPrompt?: string;
}

// ---------------- construction ----------------

function newIntf(name: string, kind: DevKind): Intf {
  const isPhys = /^(Gigabit|Fast|TenGig|Serial)/.test(name);
  const sw = (kind === 'switch' || kind === 'l3switch') && /^(Gigabit|Fast|TenGig)/.test(name) && !name.includes('.');
  return {
    name, shutdown: kind === 'router' ? isPhys : name.startsWith('Vlan'), switchport: sw, mode: 'dynamic auto',
    accessVlan: 1, nativeVlan: 1, allowed: 'ALL', ipv6: [], portfast: false, bpduguard: false, rootguard: false, loopguard: false,
    helper: [], psec: false, psecMax: 1, psecViolation: 'shutdown', psecSticky: false, extra: [],
  };
}

export function createDevice(opts: { kind: DevKind; hostname?: string; intfs: string[]; env?: Env; model?: string }): Device {
  const d: Device = {
    kind: opts.kind,
    model: opts.model ?? (opts.kind === 'router' ? 'ISR4321 (IOS XE, simulated)' : opts.kind === 'l3switch' ? 'C9300-24T (IOS XE, simulated)' : 'C2960X-24TT (IOS, simulated)'),
    hostname: opts.hostname ?? (opts.kind === 'router' ? 'Router' : 'Switch'),
    intfs: {}, order: [], vlans: opts.kind === 'router' ? {} : { 1: 'default' }, routes: [], v6routes: [],
    stpMode: 'pvst', stpPri: {}, portfastDefault: false, bpduguardDefault: false, users: {}, sshV2: false,
    lines: { 'con 0': { login: '', logsync: false }, 'vty 0 4': { login: 'login', logsync: false }, 'vty 5 15': { login: 'login', logsync: false } },
    ipRouting: opts.kind === 'router', ipv6Routing: false, acls: {}, dhcpExcluded: [], pools: {}, nat: [], natPools: {},
    extraGlobal: [], blocks: [], passwordEncryption: false, env: opts.env ?? {}, startup: null, arpSeen: {}, history: [],
  };
  const all = [...opts.intfs];
  if (opts.kind !== 'router' && !all.includes('Vlan1')) all.push('Vlan1');
  all.forEach((n) => addIntf(d, n));
  return d;
}

function addIntf(d: Device, name: string) {
  if (d.intfs[name]) return d.intfs[name];
  d.intfs[name] = newIntf(name, d.kind);
  d.order.push(name);
  d.order.sort(intfSort);
  return d.intfs[name];
}

function intfSort(a: string, b: string) {
  const rank = (n: string) => (n.startsWith('Port') ? 0 : n.startsWith('Fast') ? 1 : n.startsWith('Gig') ? 2 : n.startsWith('Ten') ? 3 : n.startsWith('Serial') ? 4 : n.startsWith('Loop') ? 5 : 6);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  const na = a.replace(/^\D+/, '').split(/[/.]/).map(Number), nb = b.replace(/^\D+/, '').split(/[/.]/).map(Number);
  for (let i = 0; i < Math.max(na.length, nb.length); i++) if ((na[i] ?? -1) !== (nb[i] ?? -1)) return (na[i] ?? -1) - (nb[i] ?? -1);
  return 0;
}

// ---------------- naming helpers ----------------

const TYPES: [string, string, string, number][] = [
  // [prefix full name, canonical, short, min abbreviation length]
  ['gigabitethernet', 'GigabitEthernet', 'Gi', 1],
  ['fastethernet', 'FastEthernet', 'Fa', 1],
  ['tengigabitethernet', 'TenGigabitEthernet', 'Te', 2],
  ['serial', 'Serial', 'Se', 1],
  ['vlan', 'Vlan', 'Vl', 1],
  ['port-channel', 'Port-channel', 'Po', 2],
  ['loopback', 'Loopback', 'Lo', 1],
];

export function normIntf(raw: string): string | null {
  const m = /^([a-zA-Z-]+)\s*([\d/.]+)$/.exec(raw.trim());
  if (!m) return null;
  const t = m[1].toLowerCase();
  const matches = TYPES.filter(([full, , short, min]) => (full.startsWith(t) && t.length >= min) || short.toLowerCase() === t);
  if (matches.length === 0) return null;
  // prefer exact short/unique; 'g' -> GigabitEthernet, 't' -> TenGig
  const pick = matches.sort((a, b) => a[0].length - b[0].length)[0];
  if (!/^\d+(\/\d+)*(\.\d+)?$/.test(m[2])) return null;
  return pick[1] + m[2];
}

export function shortIntf(name: string): string {
  for (const [, canon, short] of TYPES) if (name.startsWith(canon)) return short + name.slice(canon.length);
  return name;
}

/** take an interface spec from tokens starting at i; returns [name, consumed] */
function takeIntf(tok: string[], i: number): [string | null, number] {
  if (i >= tok.length) return [null, 0];
  const one = normIntf(tok[i]);
  if (one) return [one, 1];
  if (i + 1 < tok.length) {
    const two = normIntf(tok[i] + tok[i + 1]);
    if (two) return [two, 2];
  }
  return [null, 0];
}

function kw(token: string | undefined, word: string, min = 1): boolean {
  if (!token) return false;
  const t = token.toLowerCase();
  return t.length >= Math.min(min, word.length) && word.startsWith(t);
}

function hashSecret(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return '$9$' + h.toString(36) + 'Xq7' + (h * 7).toString(36).slice(0, 6) + '$' + (h * 13).toString(36);
}

function parseVlanList(s: string): number[] | null {
  const out: number[] = [];
  for (const part of s.split(',')) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part.trim());
    if (!m) return null;
    const a = +m[1], b = m[2] ? +m[2] : a;
    if (a < 1 || b > 4094 || b < a) return null;
    for (let v = a; v <= b; v++) out.push(v);
  }
  return out;
}

function compressVlans(v: number[]): string {
  const s = [...new Set(v)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < s.length; i++) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    parts.push(j > i ? `${s[i]}-${s[j]}` : `${s[i]}`);
    i = j;
  }
  return parts.join(',');
}

// ---------------- operational state ----------------

function physUp(d: Device, i: Intf): boolean {
  return (d.env.connected ?? []).includes(i.name);
}

export function intfStatus(d: Device, i: Intf): [string, string] {
  if (i.shutdown) return ['administratively down', 'down'];
  if (i.psec && psecErr(d, i)) return ['down', 'down (err-disabled)'];
  if (i.name.startsWith('Loopback')) return ['up', 'up'];
  if (i.name.includes('.')) {
    const parent = d.intfs[i.name.split('.')[0]];
    return parent ? intfStatus(d, parent) : ['down', 'down'];
  }
  if (i.name.startsWith('Vlan')) {
    const v = +i.name.slice(4);
    if (!d.vlans[v]) return ['down', 'down'];
    const anyUp = Object.values(d.intfs).some((p) => p.switchport && !p.shutdown && physUp(d, p) && carriesVlan(d, p, v));
    return anyUp ? ['up', 'up'] : ['up', 'down'];
  }
  if (i.name.startsWith('Port-channel')) {
    const g = +i.name.slice(12);
    const bundled = Object.values(d.intfs).some((m) => m.channelGroup === g && memberBundled(d, m));
    return bundled ? ['up', 'up'] : ['down', 'down'];
  }
  return physUp(d, i) ? ['up', 'up'] : ['down', 'down'];
}

function psecErr(d: Device, i: Intf): boolean {
  const learned = (d.env.macs ?? []).filter((m) => m.port === shortIntf(i.name)).length;
  return i.psecViolation === 'shutdown' && learned > i.psecMax;
}

function isUp(d: Device, i: Intf) { return intfStatus(d, i)[1] === 'up'; }

function trunkOper(d: Device, i: Intf) { return i.switchport && i.mode === 'trunk' && physUp(d, i); }

function allowedList(i: Intf): number[] {
  return i.allowed === 'ALL' ? Array.from({ length: 4094 }, (_, k) => k + 1) : parseVlanList(i.allowed) ?? [];
}

function carriesVlan(d: Device, i: Intf, v: number): boolean {
  if (i.mode === 'trunk') return allowedList(i).includes(v);
  return i.accessVlan === v || i.voiceVlan === v;
}

function lacpCompatible(mine?: string, peer?: string) {
  if (!mine || !peer) return false;
  if (mine === 'on' || peer === 'on') return mine === 'on' && peer === 'on';
  const lacp = ['active', 'passive'], pagp = ['desirable', 'auto'];
  if (lacp.includes(mine) && lacp.includes(peer)) return !(mine === 'passive' && peer === 'passive');
  if (pagp.includes(mine) && pagp.includes(peer)) return !(mine === 'auto' && peer === 'auto');
  return false;
}

function memberBundled(d: Device, m: Intf): boolean {
  if (m.channelGroup === undefined || m.shutdown || !physUp(d, m)) return false;
  const g = m.channelGroup;
  const peer = d.env.lacpPeer?.[g];
  if (!lacpCompatible(m.channelMode, peer)) return false;
  // members must have consistent L2 settings
  const members = Object.values(d.intfs).filter((x) => x.channelGroup === g);
  const ref = members[0];
  return members.every((x) => x.mode === ref.mode && x.accessVlan === ref.accessVlan && x.switchport === ref.switchport && x.nativeVlan === ref.nativeVlan);
}

// ---------------- routing table ----------------

interface RouteEntry { code: string; net: string; len: number; ad: number; metric: number; via?: string; intf?: string; isDefault?: boolean }

export function routingTable(d: Device): RouteEntry[] {
  const out: RouteEntry[] = [];
  const conn: RouteEntry[] = [];
  for (const n of d.order) {
    const i = d.intfs[n];
    if (!i.ip || !i.mask || !isUp(d, i)) continue;
    if (i.switchport) continue;
    if (d.kind !== 'router' && !d.ipRouting && !n.startsWith('Vlan')) continue;
    const len = maskToLen(ipToInt(i.mask))!;
    conn.push({ code: 'C', net: networkOf(i.ip, len), len, ad: 0, metric: 0, intf: n });
    if (len < 32) conn.push({ code: 'L', net: i.ip, len: 32, ad: 0, metric: 0, intf: n });
  }
  out.push(...conn);
  if (d.kind !== 'router' && !d.ipRouting) return out;
  const egressFor = (ip: string) => conn.find((c) => c.code === 'C' && inSubnet(ip, c.net, c.len));
  // static: choose best AD per prefix among valid
  const candidates: RouteEntry[] = [];
  for (const r of d.routes) {
    const len = maskToLen(ipToInt(r.mask))!;
    let ok = false;
    let intf = r.intf;
    if (r.intf) ok = !!d.intfs[r.intf] && isUp(d, d.intfs[r.intf]);
    if (r.nh) { const e = egressFor(r.nh); ok = r.intf ? ok && !!e : !!e; if (!intf && e) intf = undefined; }
    if (ok) candidates.push({ code: len === 0 ? 'S*' : 'S', net: networkOf(r.net, len), len, ad: r.ad, metric: 0, via: r.nh, intf: r.nh ? undefined : intf, isDefault: len === 0 });
  }
  // OSPF learned routes when adjacency is FULL
  for (const nb of ospfNeighbors(d)) {
    const peer = d.env.ospfPeers?.[nb.intf];
    for (const rt of peer?.routes ?? []) {
      const cost = (ospfIntfCost(d, d.intfs[nb.intf])) + rt.cost;
      candidates.push({ code: rt.len === 0 ? 'O*E2' : 'O', net: rt.net, len: rt.len, ad: 110, metric: rt.len === 0 ? 1 : cost, via: peer!.ip, intf: nb.intf, isDefault: rt.len === 0 });
    }
  }
  const best: Record<string, RouteEntry[]> = {};
  for (const c of candidates) {
    const k = c.net + '/' + c.len;
    if (conn.some((x) => x.net === c.net && x.len === c.len)) continue;
    if (!best[k] || best[k][0].ad > c.ad) best[k] = [c];
    else if (best[k][0].ad === c.ad && best[k][0].metric === c.metric) best[k].push(c);
    else if (best[k][0].ad === c.ad && best[k][0].metric > c.metric) best[k] = [c];
  }
  Object.values(best).forEach((arr) => out.push(...arr));
  return out;
}

export function lookup(d: Device, ip: string): RouteEntry | undefined {
  const rt = routingTable(d).filter((r) => inSubnet(ip, r.net, r.len));
  rt.sort((a, b) => b.len - a.len);
  return rt[0];
}

function ospfIntfCost(d: Device, i?: Intf) {
  if (!i) return 1;
  if (i.ospfCost) return i.ospfCost;
  const ref = (d.ospf?.refBw ?? 100) * 1e6;
  const bw = i.name.startsWith('TenGig') ? 1e10 : i.name.startsWith('Gig') ? 1e9 : i.name.startsWith('Fast') ? 1e8 : i.name.startsWith('Serial') ? 1.544e6 : i.name.startsWith('Loop') ? 8e9 : 1e9;
  return Math.max(1, Math.floor(ref / bw));
}

function ospfEnabledOn(d: Device, i: Intf): { area: string } | null {
  if (!i.ip) return null;
  if (i.ospfArea && d.ospf && i.ospfArea.pid === d.ospf.pid) return { area: i.ospfArea.area };
  if (!d.ospf) return null;
  for (const n of d.ospf.networks) {
    const wild = ipToInt(n.wild);
    if (((ipToInt(i.ip) & ~wild) >>> 0) === ((ipToInt(n.ip) & ~wild) >>> 0)) return { area: n.area };
  }
  return null;
}

export function ospfRid(d: Device): string {
  if (d.ospf?.rid) return d.ospf.rid;
  const ips = (filter: (n: string) => boolean) => d.order.filter(filter).map((n) => d.intfs[n]).filter((i) => i.ip && isUp(d, i)).map((i) => ipToInt(i.ip!));
  const lo = ips((n) => n.startsWith('Loopback'));
  const pool = lo.length ? lo : ips((n) => !n.startsWith('Loopback'));
  return pool.length ? intToIp(Math.max(...pool)) : '0.0.0.0';
}

export function ospfNeighbors(d: Device) {
  const out: { rid: string; ip: string; intf: string; state: string }[] = [];
  if (!d.ospf) return out;
  for (const [n, peer] of Object.entries(d.env.ospfPeers ?? {})) {
    const i = d.intfs[n];
    if (!i || !isUp(d, i)) continue;
    const en = ospfEnabledOn(d, i);
    if (!en || d.ospf.passive.includes(n) || en.area !== peer.area) continue;
    if (!i.ip || !i.mask || !inSubnet(peer.ip, i.ip, maskToLen(ipToInt(i.mask))!)) continue;
    if (ospfRid(d) === peer.rid) continue; // duplicate RID
    const p2p = i.ospfNet === 'point-to-point';
    out.push({ rid: peer.rid, ip: peer.ip, intf: n, state: p2p ? 'FULL/  -' : (i.ospfPriority === 0 ? 'FULL/DR' : ipToInt(peer.rid) > ipToInt(ospfRid(d)) ? 'FULL/DR' : 'FULL/BDR') });
  }
  return out;
}

// ---------------- running config ----------------

export function runningConfig(d: Device): string {
  const L: string[] = [];
  L.push('Building configuration...', '', 'Current configuration : ~ bytes', '!');
  L.push(d.kind === 'router' ? 'version 17.9' : d.kind === 'l3switch' ? 'version 17.9' : 'version 15.2');
  L.push('service timestamps debug datetime msec', 'service timestamps log datetime msec');
  if (d.passwordEncryption) L.push('service password-encryption');
  L.push('!', `hostname ${d.hostname}`, '!');
  if (d.enableSecret) L.push(`enable secret 9 ${d.enableSecret}`);
  if (d.enablePassword) L.push(`enable password ${d.passwordEncryption ? '7 0822455D0A16' : d.enablePassword}`);
  const g = d.extraGlobal.filter((x) => x.startsWith('aaa '));
  if (g.length) { L.push('!'); L.push(...g); }
  if (Object.keys(d.users).length) {
    L.push('!');
    for (const [u, v] of Object.entries(d.users)) L.push(`username ${u}${v.priv !== 1 ? ` privilege ${v.priv}` : ''} secret 9 ${v.secret}`);
  }
  if (d.domain) L.push(`ip domain name ${d.domain}`);
  if (d.ipRouting && d.kind !== 'router') L.push('ip routing');
  if (!d.ipRouting && d.kind === 'router') L.push('no ip routing');
  if (d.ipv6Routing) L.push('ipv6 unicast-routing');
  for (const [a, b] of d.dhcpExcluded) L.push(`ip dhcp excluded-address ${a}${b !== a ? ' ' + b : ''}`);
  for (const [n, p] of Object.entries(d.pools)) {
    L.push('!', `ip dhcp pool ${n}`);
    if (p.network) L.push(` network ${p.network} ${p.mask}`);
    if (p.router) L.push(` default-router ${p.router}`);
    if (p.dns.length) L.push(` dns-server ${p.dns.join(' ')}`);
    if (p.domain) L.push(` domain-name ${p.domain}`);
    if (p.lease) L.push(` lease ${p.lease}`);
  }
  const other = d.extraGlobal.filter((x) => !x.startsWith('aaa ') && !x.startsWith('logging') && !x.startsWith('snmp') && !x.startsWith('ntp'));
  if (other.length) { L.push('!'); L.push(...other); }
  if (d.kind !== 'router') {
    L.push('!', `spanning-tree mode ${d.stpMode}`);
    if (d.portfastDefault) L.push('spanning-tree portfast default');
    if (d.bpduguardDefault) L.push('spanning-tree portfast bpduguard default');
    for (const [v, p] of Object.entries(d.stpPri)) L.push(`spanning-tree vlan ${v} priority ${p}`);
  }
  for (const b of d.blocks) { L.push('!', b.header, ...b.lines.map((x) => ' ' + x)); }
  for (const n of d.order) {
    const i = d.intfs[n];
    L.push('!', `interface ${n}`);
    if (i.desc) L.push(` description ${i.desc}`);
    if (i.encapVlan) L.push(` encapsulation dot1Q ${i.encapVlan}${i.encapNative ? ' native' : ''}`);
    if (i.switchport) {
      if (i.trunkEncap && d.kind === 'l3switch') L.push(' switchport trunk encapsulation dot1q');
      if (i.nativeVlan !== 1) L.push(` switchport trunk native vlan ${i.nativeVlan}`);
      if (i.allowed !== 'ALL') L.push(` switchport trunk allowed vlan ${i.allowed}`);
      if (i.accessVlan !== 1) L.push(` switchport access vlan ${i.accessVlan}`);
      if (i.mode === 'access') L.push(' switchport mode access');
      if (i.mode === 'trunk') L.push(' switchport mode trunk');
      if (i.voiceVlan) L.push(` switchport voice vlan ${i.voiceVlan}`);
      if (i.psec) {
        if (i.psecMax !== 1) L.push(` switchport port-security maximum ${i.psecMax}`);
        if (i.psecViolation !== 'shutdown') L.push(` switchport port-security violation ${i.psecViolation}`);
        if (i.psecSticky) L.push(' switchport port-security mac-address sticky');
        L.push(' switchport port-security');
      }
    } else if (d.kind !== 'router' && /^(Gigabit|Fast|TenGig)/.test(n) && !n.includes('.')) L.push(' no switchport');
    if (i.ip) L.push(` ip address ${i.ip} ${i.mask}`);
    else if (!i.switchport && !n.startsWith('Port-channel')) L.push(' no ip address');
    for (const h of i.helper) L.push(` ip helper-address ${h}`);
    if (i.aclIn) L.push(` ip access-group ${i.aclIn} in`);
    if (i.aclOut) L.push(` ip access-group ${i.aclOut} out`);
    if (i.nat) L.push(` ip nat ${i.nat}`);
    if (i.hsrp) {
      const h = i.hsrp;
      if (h.version === 2) L.push(' standby version 2');
      if (h.ip) L.push(` standby ${h.group} ip ${h.ip}`);
      if (h.priority !== 100) L.push(` standby ${h.group} priority ${h.priority}`);
      if (h.preempt) L.push(` standby ${h.group} preempt`);
    }
    if (i.ospfArea) L.push(` ip ospf ${i.ospfArea.pid} area ${i.ospfArea.area}`);
    if (i.ospfNet) L.push(` ip ospf network ${i.ospfNet}`);
    if (i.ospfCost) L.push(` ip ospf cost ${i.ospfCost}`);
    if (i.ospfPriority !== undefined) L.push(` ip ospf priority ${i.ospfPriority}`);
    for (const a of i.ipv6) L.push(` ipv6 address ${a}`);
    if (i.ipv6ll) L.push(` ipv6 address ${i.ipv6ll} link-local`);
    if (i.ospf6Area) L.push(` ipv6 ospf ${i.ospf6Area.pid} area ${i.ospf6Area.area}`);
    if (i.speed) L.push(` speed ${i.speed}`);
    if (i.duplex) L.push(` duplex ${i.duplex}`);
    if (i.portfast) L.push(' spanning-tree portfast');
    if (i.bpduguard) L.push(' spanning-tree bpduguard enable');
    if (i.rootguard) L.push(' spanning-tree guard root');
    if (i.loopguard) L.push(' spanning-tree guard loop');
    L.push(...i.extra.map((x) => ' ' + x));
    if (i.channelGroup !== undefined) L.push(` channel-group ${i.channelGroup} mode ${i.channelMode}`);
    if (i.shutdown) L.push(' shutdown');
  }
  if (d.ospf) {
    const o = d.ospf;
    L.push('!', `router ospf ${o.pid}`);
    if (o.rid) L.push(` router-id ${o.rid}`);
    if (o.refBw) L.push(` auto-cost reference-bandwidth ${o.refBw}`);
    for (const p of o.passive) L.push(` passive-interface ${p}`);
    for (const n of o.networks) L.push(` network ${n.ip} ${n.wild} area ${n.area}`);
    if (o.defaultOrig) L.push(' default-information originate');
  }
  if (d.ospf6) { L.push('!', `ipv6 router ospf ${d.ospf6.pid}`); if (d.ospf6.rid) L.push(` router-id ${d.ospf6.rid}`); }
  L.push('!');
  for (const [nm, p] of Object.entries(d.natPools)) L.push(`ip nat pool ${nm} ${p.start} ${p.end} netmask ${p.mask}`);
  L.push(...d.nat);
  if (d.defaultGateway) L.push(`ip default-gateway ${d.defaultGateway}`);
  for (const r of d.routes) L.push(`ip route ${r.net} ${r.mask}${r.intf ? ' ' + r.intf : ''}${r.nh ? ' ' + r.nh : ''}${r.ad !== 1 ? ' ' + r.ad : ''}`);
  for (const r of d.v6routes) L.push(`ipv6 route ${r.prefix} ${r.nh}${r.ad !== 1 ? ' ' + r.ad : ''}`);
  for (const [nm, a] of Object.entries(d.acls)) {
    if (a.named) {
      L.push('!', `ip access-list ${a.type} ${nm}`);
      for (const l of a.lines) L.push(` ${l.text}`);
    } else for (const l of a.lines) L.push(`access-list ${nm} ${l.text}`);
  }
  const tail = d.extraGlobal.filter((x) => x.startsWith('logging') || x.startsWith('snmp') || x.startsWith('ntp'));
  if (tail.length) { L.push('!'); L.push(...tail); }
  L.push('!');
  for (const [nm, l] of Object.entries(d.lines)) {
    const body: string[] = [];
    if (l.accessClass) body.push(` access-class ${l.accessClass} in`);
    if (l.execTimeout) body.push(` exec-timeout ${l.execTimeout}`);
    if (l.password) body.push(` password ${d.passwordEncryption ? '7 094F471A1A0A' : l.password}`);
    if (l.logsync) body.push(' logging synchronous');
    if (l.login) body.push(' ' + l.login);
    else if (nm.startsWith('vty')) body.push(' no login');
    if (l.transport) body.push(` transport input ${l.transport}`);
    L.push(`line ${nm}`, ...body);
  }
  L.push('!', 'end');
  const text = L.join('\n');
  return text.replace('~', String(text.length + 120));
}

// ---------------- show commands ----------------

function pad(s: string, n: number) { return (s + ' '.repeat(n)).slice(0, Math.max(n, s.length + 1)); }

function showIpIntBrief(d: Device) {
  const out = [pad('Interface', 23) + pad('IP-Address', 16) + 'OK? Method Status                Protocol'];
  for (const n of d.order) {
    const i = d.intfs[n];
    const [st, pr] = intfStatus(d, i);
    out.push(pad(n, 23) + pad(i.ip ?? 'unassigned', 16) + pad('YES', 4) + pad(i.ip ? 'manual' : 'unset', 7) + pad(st, 22) + pr);
  }
  return out.join('\n');
}

function showVlanBrief(d: Device) {
  const out = ['', 'VLAN Name                             Status    Ports', '---- -------------------------------- --------- -------------------------------'];
  const ids = Object.keys(d.vlans).map(Number).sort((a, b) => a - b);
  for (const v of ids) {
    const ports = d.order.filter((n) => {
      const i = d.intfs[n];
      if (!i.switchport || n.startsWith('Port')) return false;
      if (i.channelGroup !== undefined) return false;
      if (i.mode === 'trunk' || (i.mode === 'dynamic auto' && false)) return false;
      return i.accessVlan === v || i.voiceVlan === v;
    }).map(shortIntf);
    const po = d.order.filter((n) => n.startsWith('Port') && d.intfs[n].mode !== 'trunk' && d.intfs[n].accessVlan === v).map(shortIntf);
    const all = [...po, ...ports];
    const chunks: string[] = [];
    for (let k = 0; k < all.length; k += 4) chunks.push(all.slice(k, k + 4).join(', '));
    out.push(pad(String(v), 5) + pad(d.vlans[v], 33) + pad('active', 10) + (chunks[0] ?? ''));
    for (const c of chunks.slice(1)) out.push(' '.repeat(48) + c);
  }
  out.push('1002 fddi-default                     act/unsup', '1003 token-ring-default               act/unsup', '1004 fddinet-default                  act/unsup', '1005 trnet-default                    act/unsup');
  return out.join('\n');
}

function showSwitchport(d: Device, which?: string) {
  const list = which ? [which] : d.order.filter((n) => d.intfs[n].switchport);
  return list.map((n) => {
    const i = d.intfs[n];
    if (!i) return '% Invalid interface';
    if (!i.switchport) return `Name: ${shortIntf(n)}\nSwitchport: Disabled`;
    const admin = i.mode === 'access' ? 'static access' : i.mode === 'trunk' ? 'trunk' : 'dynamic auto';
    const oper = !physUp(d, i) || i.shutdown ? 'down' : i.mode === 'trunk' ? 'trunk' : 'static access';
    return [
      `Name: ${shortIntf(n)}`, 'Switchport: Enabled', `Administrative Mode: ${admin}`, `Operational Mode: ${oper}`,
      `Administrative Trunking Encapsulation: ${d.kind === 'l3switch' && !i.trunkEncap ? 'negotiate' : 'dot1q'}`,
      `Operational Trunking Encapsulation: ${oper === 'trunk' ? 'dot1q' : 'native'}`,
      `Negotiation of Trunking: ${i.mode === 'access' ? 'Off' : 'On'}`,
      `Access Mode VLAN: ${i.accessVlan} (${d.vlans[i.accessVlan] ?? 'Inactive'})`,
      `Trunking Native Mode VLAN: ${i.nativeVlan} (${d.vlans[i.nativeVlan] ?? 'Inactive'})`,
      `Voice VLAN: ${i.voiceVlan ? `${i.voiceVlan} (${d.vlans[i.voiceVlan] ?? 'Inactive'})` : 'none'}`,
      'Administrative private-vlan host-association: none', 'Operational private-vlan: none',
      `Trunking VLANs Enabled: ${i.allowed}`, 'Pruning VLANs Enabled: 2-1001', 'Protected: false',
    ].join('\n');
  }).join('\n\n');
}

function showTrunk(d: Device) {
  const trunks = d.order.filter((n) => trunkOper(d, d.intfs[n]) && d.intfs[n].channelGroup === undefined || (n.startsWith('Port') && d.intfs[n].mode === 'trunk' && isUp(d, d.intfs[n])));
  if (!trunks.length) return '';
  const active = Object.keys(d.vlans).map(Number);
  const rows = (f: (i: Intf) => string) => trunks.map((n) => pad(shortIntf(n), 12) + f(d.intfs[n])).join('\n');
  return [
    '', 'Port        Mode             Encapsulation  Status        Native vlan',
    rows((i) => pad('on', 17) + pad('802.1q', 15) + pad('trunking', 14) + i.nativeVlan),
    '', 'Port        Vlans allowed on trunk', rows((i) => (i.allowed === 'ALL' ? '1-4094' : i.allowed)),
    '', 'Port        Vlans allowed and active in management domain', rows((i) => compressVlans(allowedList(i).filter((v) => active.includes(v))) || 'none'),
    '', 'Port        Vlans in spanning tree forwarding state and not pruned', rows((i) => compressVlans(allowedList(i).filter((v) => active.includes(v))) || 'none'),
  ].join('\n');
}

function showIpRoute(d: Device) {
  if (d.kind !== 'router' && !d.ipRouting) {
    return `Default gateway is ${d.defaultGateway ?? 'not set'}\n\nHost               Gateway           Last Use    Total Uses  Interface\nICMP redirect cache is empty`;
  }
  const rt = routingTable(d);
  const head = [
    'Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP',
    '       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area',
    '       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2',
    '       E1 - OSPF external type 1, E2 - OSPF external type 2',
    '       i - IS-IS, su - IS-IS summary, L1 - IS-IS level-1, L2 - IS-IS level-2',
    '       * - candidate default, U - per-user static route',
    '       o - ODR, P - periodic downloaded static route, + - replicated route',
    '',
  ];
  const def = rt.filter((r) => r.len === 0);
  head.push(def.length ? `Gateway of last resort is ${def[0].via ?? 'directly connected'} to network 0.0.0.0` : 'Gateway of last resort is not set', '');
  const line = (r: RouteEntry, indent: string) => {
    const code = pad(r.code, 6);
    const pfx = `${r.net}/${r.len}`;
    if (r.code === 'C' || r.code === 'L') return `${code}${indent}${pfx} is directly connected, ${r.intf}`;
    const via = r.via ? `via ${r.via}` : `is directly connected, ${r.intf}`;
    const extra = r.code.startsWith('O') && r.intf ? `, 00:01:12, ${r.intf}` : '';
    return `${code}${indent}${pfx} [${r.ad}/${r.metric}] ${via}${extra}`;
  };
  const body: string[] = [];
  def.forEach((r) => body.push(line(r, '')));
  const rest = rt.filter((r) => r.len > 0);
  const groups: Record<string, RouteEntry[]> = {};
  for (const r of rest) {
    const cl = classfulLen(r.net);
    const key = r.len >= cl ? networkOf(r.net, cl) + '/' + cl : 'super:' + r.net + '/' + r.len;
    (groups[key] ??= []).push(r);
  }
  const keys = Object.keys(groups).sort((a, b) => ipToInt(a.replace('super:', '').split('/')[0]) - ipToInt(b.replace('super:', '').split('/')[0]));
  for (const k of keys) {
    const arr = groups[k].sort((a, b) => ipToInt(a.net) - ipToInt(b.net) || a.len - b.len);
    if (k.startsWith('super:')) { arr.forEach((r) => body.push(line(r, ''))); continue; }
    const [major, ml] = k.split('/');
    const masks = new Set(arr.map((r) => r.len));
    const nets = new Set(arr.map((r) => r.net + '/' + r.len)).size;
    if (masks.size === 1 && +ml === arr[0].len) { arr.forEach((r) => body.push(line(r, ''))); continue; }
    body.push(masks.size > 1
      ? `      ${major}/${ml} is variably subnetted, ${nets} subnets, ${masks.size} masks`
      : `      ${major}/${[...masks][0]} is subnetted, ${nets} subnets`);
    arr.forEach((r) => body.push(line(r, '   ')));
  }
  return [...head, ...body].join('\n');
}

function showRun(d: Device, filter?: string) {
  const rc = runningConfig(d);
  if (!filter) return rc;
  const m = /^interface\s+(.+)$/i.exec(filter);
  if (m) {
    const n = normIntf(m[1].replace(/\s+/g, ''));
    if (!n || !d.intfs[n]) return '% Invalid input';
    const lines = rc.split('\n');
    const start = lines.indexOf(`interface ${n}`);
    let end = start + 1;
    while (end < lines.length && lines[end].startsWith(' ')) end++;
    return ['Building configuration...', '', `Current configuration : ${lines.slice(start, end).join('\n').length} bytes`, '!', ...lines.slice(start, end), 'end'].join('\n');
  }
  return rc;
}

function showStp(d: Device, vlanArg?: number) {
  if (d.kind === 'router') return '% Invalid input detected';
  const vlans = vlanArg ? [vlanArg] : Object.keys(d.vlans).map(Number).filter((v) => d.order.some((n) => { const i = d.intfs[n]; return i.switchport && isUp(d, i) && carriesVlan(d, i, v); }));
  if (vlanArg && !d.vlans[vlanArg]) return `Spanning tree instance(s) for vlan ${vlanArg} does not exist.`;
  const myMac = '5254.0012.3401';
  return vlans.map((v) => {
    const base = d.stpPri[v] ?? 32768;
    const myPri = base + v;
    const env = d.env.stpRoot;
    const rootPri = env ? env.priority + v : myPri;
    const iAmRoot = !env || myPri < rootPri || (myPri === rootPri && myMac < env.mac);
    const ports = d.order.filter((n) => { const i = d.intfs[n]; return i.switchport && isUp(d, i) && carriesVlan(d, i, v) && i.channelGroup === undefined; })
      .concat(d.order.filter((n) => n.startsWith('Port') && isUp(d, d.intfs[n])));
    const lines = [
      `VLAN${String(v).padStart(4, '0')}`,
      `  Spanning tree enabled protocol ${d.stpMode === 'rapid-pvst' ? 'rstp' : 'ieee'}`,
      `  Root ID    Priority    ${iAmRoot ? myPri : rootPri}`,
      `             Address     ${iAmRoot ? myMac : env!.mac}`,
      iAmRoot ? '             This bridge is the root' : `             Cost        ${env!.cost}\n             Port        1 (${env!.viaPort})`,
      '             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec', '',
      `  Bridge ID  Priority    ${myPri}  (priority ${base} sys-id-ext ${v})`,
      `             Address     ${myMac}`,
      '             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec', '             Aging Time  300 sec', '',
      'Interface           Role Sts Cost      Prio.Nbr Type',
      '------------------- ---- --- --------- -------- --------------------------------',
      ...ports.map((n, k) => {
        const i = d.intfs[n];
        const isRootPort = !iAmRoot && env && shortIntf(n) === env.viaPort;
        const edge = i.portfast || (d.portfastDefault && i.mode === 'access');
        const cost = n.startsWith('Fast') ? 19 : 4;
        return pad(shortIntf(n), 20) + pad(isRootPort ? 'Root' : 'Desg', 5) + pad('FWD', 4) + pad(String(cost), 10) + pad(`128.${k + 1}`, 9) + (edge ? 'P2p Edge' : 'P2p');
      }),
    ];
    return lines.join('\n');
  }).join('\n\n') || 'No spanning tree instance exists.';
}

function showEtherchannel(d: Device) {
  const groups = [...new Set(Object.values(d.intfs).filter((i) => i.channelGroup !== undefined).map((i) => i.channelGroup!))].sort((a, b) => a - b);
  const out = [
    'Flags:  D - down        P - bundled in port-channel', '        I - stand-alone s - suspended', '        H - Hot-standby (LACP only)',
    '        R - Layer3      S - Layer2', '        U - in use      f - failed to allocate aggregator', '',
    '        M - not in use, minimum links not met', '        u - unsuitable for bundling', '        w - waiting to be aggregated', '        d - default port', '',
    '        A - formed by Auto LAG', '', '',
    `Number of channel-groups in use: ${groups.length}`, `Number of aggregators:           ${groups.length}`, '',
    'Group  Port-channel  Protocol    Ports', '------+-------------+-----------+-----------------------------------------------',
  ];
  for (const g of groups) {
    const members = d.order.filter((n) => d.intfs[n].channelGroup === g).map((n) => d.intfs[n]);
    const po = d.intfs['Port-channel' + g];
    const l3 = po && !po.switchport;
    const up = members.some((m) => memberBundled(d, m));
    const mode = members[0]?.channelMode;
    const proto = mode === 'on' ? '-' : mode === 'active' || mode === 'passive' ? 'LACP' : 'PAgP';
    const flag = (m: Intf) => (m.shutdown || !physUp(d, m) ? 'D' : memberBundled(d, m) ? 'P' : lacpCompatible(m.channelMode, d.env.lacpPeer?.[g]) ? 's' : 'I');
    out.push(pad(String(g), 7) + pad(`Po${g}(${l3 ? 'R' : 'S'}${up ? 'U' : 'D'})`, 16) + pad(proto, 10) + members.map((m) => `${shortIntf(m.name)}(${flag(m)})`).join(' '));
  }
  return out.join('\n');
}

function showAcls(d: Device) {
  const out: string[] = [];
  for (const [nm, a] of Object.entries(d.acls)) {
    out.push(`${a.type === 'standard' ? 'Standard' : 'Extended'} IP access list ${nm}`);
    for (const l of a.lines) {
      let t = l.text;
      if (a.type === 'standard') {
        const m = /^(permit|deny)\s+(\S+)\s+(\S+)$/.exec(t);
        if (m && isIp(m[2]) && isIp(m[3])) t = `${m[1]} ${m[2]}, wildcard bits ${m[3]}`;
        const h = /^(permit|deny)\s+host\s+(\S+)$/.exec(t);
        if (h) t = `${h[1]} ${h[2]}`;
      }
      t = t.replace(/ eq 80\b/, ' eq www').replace(/ eq 443\b/, ' eq 443').replace(/ eq 23\b/, ' eq telnet').replace(/ eq 22\b/, ' eq 22').replace(/ eq 53\b/, ' eq domain');
      out.push(`    ${l.seq} ${t}`);
    }
  }
  return out.join('\n');
}

function aclPermits(d: Device, name: string, ip: string): boolean {
  const a = d.acls[name];
  if (!a) return false;
  for (const l of a.lines) {
    const m = /^(permit|deny)\s+(.*)$/.exec(l.text);
    if (!m) continue;
    const spec = m[2].trim().split(/\s+/);
    let match = false;
    if (spec[0] === 'any') match = true;
    else if (spec[0] === 'host') match = spec[1] === ip;
    else if (isIp(spec[0])) {
      const w = spec[1] && isIp(spec[1]) ? ipToInt(spec[1]) : 0;
      match = ((ipToInt(ip) & ~w) >>> 0) === ((ipToInt(spec[0]) & ~w) >>> 0);
    }
    if (match) return m[1] === 'permit';
  }
  return false;
}

function showNat(d: Device) {
  const rows: string[] = [pad('Pro', 4) + pad('Inside global', 22) + pad('Inside local', 22) + pad('Outside local', 22) + 'Outside global'];
  for (const s of d.nat) {
    const m = /^ip nat inside source static (\S+) (\S+)$/.exec(s);
    if (m) rows.push(pad('---', 4) + pad(m[2], 22) + pad(m[1], 22) + pad('---', 22) + '---');
  }
  const pat = d.nat.map((s) => /^ip nat inside source list (\S+) interface (\S+) overload$/.exec(s)).find(Boolean);
  const inside = Object.values(d.intfs).filter((i) => i.nat === 'inside' && isUp(d, i));
  if (pat) {
    const out = d.intfs[pat[2]];
    if (out && out.nat === 'outside' && out.ip && isUp(d, out) && inside.length) {
      let port = 1024;
      for (const h of d.env.natInside ?? []) {
        if (!aclPermits(d, pat[1], h.ip)) continue;
        if (!inside.some((i) => i.ip && i.mask && inSubnet(h.ip, i.ip, maskToLen(ipToInt(i.mask))!))) continue;
        if (!lookup(d, h.dst)) continue;
        const gport = d.env.natInside!.filter((x) => x.port === h.port).length > 1 ? port++ : h.port;
        rows.push(pad('tcp', 4) + pad(`${out.ip}:${gport}`, 22) + pad(`${h.ip}:${h.port}`, 22) + pad(`${h.dst}:${h.dport}`, 22) + `${h.dst}:${h.dport}`);
      }
    }
  }
  return rows.length > 1 ? rows.join('\n') : '';
}

function showDhcpBinding(d: Device) {
  const out = ['Bindings from all pools not associated with VRF:', 'IP address      Client-ID/              Lease expiration        Type       State      Interface', '                Hardware address/', '                User name'];
  for (const [n, macs] of Object.entries(d.env.dhcpClients ?? {})) {
    const i = d.intfs[n];
    if (!i || !i.ip || !i.mask || !isUp(d, i)) continue;
    const len = maskToLen(ipToInt(i.mask))!;
    const relayed = i.helper.length > 0;
    if (relayed) continue; // served by a remote server
    const pool = Object.values(d.pools).find((p) => p.network && p.mask && networkOf(i.ip!, len) === networkOf(p.network, maskToLen(ipToInt(p.mask))!));
    if (!pool) continue;
    let cand = ipToInt(networkOf(i.ip, len)) + 1;
    for (const mac of macs) {
      while (cand === ipToInt(i.ip) || d.dhcpExcluded.some(([a, b]) => cand >= ipToInt(a) && cand <= ipToInt(b))) cand++;
      out.push(pad(intToIp(cand), 16) + pad('01' + mac.replace(/\./g, '').replace(/(..)/g, '$1.').slice(0, 14), 24) + pad('Dec 13 2026 10:15 PM', 24) + pad('Automatic', 11) + pad('Active', 11) + n);
      cand++;
    }
  }
  return out.join('\n');
}

function showStandbyBrief(d: Device) {
  const out = ['                     P indicates configured to preempt.', '                     |', 'Interface   Grp  Pri P State   Active          Standby         Virtual IP'];
  for (const n of d.order) {
    const i = d.intfs[n];
    if (!i.hsrp) continue;
    const h = i.hsrp;
    const peer = d.env.hsrpPeer;
    let state = 'Init';
    if (h.ip && isUp(d, i)) {
      if (!peer) state = 'Active';
      else {
        const myIp = ipToInt(i.ip ?? '0.0.0.0'), pIp = ipToInt(peer.ip);
        const win = h.priority > peer.priority || (h.priority === peer.priority && myIp > pIp);
        // without preempt, an existing active peer keeps the role
        state = win && (h.preempt || !peer.preempt) ? 'Active' : 'Standby';
        if (win && !h.preempt) state = 'Standby';
      }
    }
    const active = state === 'Active' ? 'local' : peer?.ip ?? 'unknown';
    const standby = state === 'Active' ? peer?.ip ?? 'unknown' : state === 'Standby' ? 'local' : 'unknown';
    out.push(pad(shortIntf(n), 12) + pad(String(h.group), 5) + pad(String(h.priority), 4) + pad(h.preempt ? 'P' : ' ', 2) + pad(state, 8) + pad(active, 16) + pad(standby, 16) + (h.ip ?? 'unknown'));
  }
  return out.join('\n');
}

function showOspfNeighbor(d: Device) {
  const nb = ospfNeighbors(d);
  const out = ['', 'Neighbor ID     Pri   State           Dead Time   Address         Interface'];
  for (const n of nb) out.push(pad(n.rid, 16) + pad(n.state.includes('-') ? '0' : '1', 6) + pad(n.state, 16) + pad('00:00:36', 12) + pad(n.ip, 16) + n.intf);
  return out.join('\n');
}

function showOspfIntBrief(d: Device) {
  if (!d.ospf) return '';
  const out = ['Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C'];
  const nbs = ospfNeighbors(d);
  for (const n of d.order) {
    const i = d.intfs[n];
    const en = ospfEnabledOn(d, i);
    if (!en || !isUp(d, i)) continue;
    const c = nbs.filter((x) => x.intf === n).length;
    const st = n.startsWith('Loop') ? 'LOOP' : i.ospfNet === 'point-to-point' ? 'P2P' : c ? 'DR' : 'DR';
    out.push(pad(shortIntf(n), 13) + pad(String(d.ospf.pid), 6) + pad(en.area, 16) + pad(`${i.ip}/${maskToLen(ipToInt(i.mask!))}`, 19) + pad(String(ospfIntfCost(d, i)), 6) + pad(st, 6) + `${c}/${c}`);
  }
  return out.join('\n');
}

function showIpProtocols(d: Device) {
  if (!d.ospf) return '*** IP Routing is NSF aware ***\n';
  const o = d.ospf;
  return [
    '*** IP Routing is NSF aware ***', '', 'Routing Protocol is "application"', '', `Routing Protocol is "ospf ${o.pid}"`,
    '  Outgoing update filter list for all interfaces is not set', '  Incoming update filter list for all interfaces is not set',
    `  Router ID ${ospfRid(d)}`, '  Number of areas in this router is 1. 1 normal 0 stub 0 nssa', '  Maximum path: 4',
    '  Routing for Networks:', ...o.networks.map((n) => `    ${n.ip} ${n.wild} area ${n.area}`),
    ...(o.passive.length ? ['  Passive Interface(s):', ...o.passive.map((p) => `    ${p}`)] : []),
    '  Routing Information Sources:', '    Gateway         Distance      Last Update', ...ospfNeighbors(d).map((n) => `    ${pad(n.rid, 16)}${pad('110', 14)}00:01:12`),
    '  Distance: (default is 110)',
  ].join('\n');
}

function showInterfaces(d: Device, n?: string) {
  const list = n ? [n] : d.order;
  return list.map((nm) => {
    const i = d.intfs[nm];
    const [st, pr] = intfStatus(d, i);
    const bw = nm.startsWith('Gig') ? '1000000' : nm.startsWith('Fast') ? '100000' : nm.startsWith('Serial') ? '1544' : '8000000';
    return [
      `${nm} is ${st}, line protocol is ${pr}`,
      `  Hardware is ${nm.startsWith('Gig') ? 'Gigabit Ethernet' : nm.startsWith('Vlan') ? 'Ethernet SVI' : nm.startsWith('Loop') ? 'Loopback' : 'Ethernet'}, address is 5254.0012.34${String(d.order.indexOf(nm)).padStart(2, '0')}`,
      ...(i.desc ? [`  Description: ${i.desc}`] : []),
      ...(i.ip ? [`  Internet address is ${i.ip}/${maskToLen(ipToInt(i.mask!))}`] : []),
      `  MTU 1500 bytes, BW ${bw} Kbit/sec, DLY 10 usec,`, '     reliability 255/255, txload 1/255, rxload 1/255',
      '  Encapsulation ARPA, loopback not set',
      ...(nm.startsWith('Gig') || nm.startsWith('Fast') ? [`  ${i.duplex === 'half' ? 'Half' : 'Full'}-duplex, ${i.speed ? i.speed + 'Mb/s' : nm.startsWith('Gig') ? '1000Mb/s' : '100Mb/s'}, media type is 10/100/1000BaseTX`] : []),
      '  5 minute input rate 0 bits/sec, 0 packets/sec', '  5 minute output rate 0 bits/sec, 0 packets/sec',
      '     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored', '     0 output errors, 0 collisions, 0 interface resets',
      '     0 late collision, 0 deferred',
    ].join('\n');
  }).join('\n');
}

function showPortSec(d: Device, n?: string) {
  if (!n) {
    const out = ['Secure Port  MaxSecureAddr  CurrentAddr  SecurityViolation  Security Action', '                (Count)       (Count)          (Count)', '---------------------------------------------------------------------------'];
    for (const nm of d.order) {
      const i = d.intfs[nm];
      if (!i.psec) continue;
      const cur = (d.env.macs ?? []).filter((m) => m.port === shortIntf(nm)).length;
      out.push(pad(shortIntf(nm), 13) + pad(String(i.psecMax), 15) + pad(String(Math.min(cur, i.psecMax)), 13) + pad(String(cur > i.psecMax ? 1 : 0), 19) + i.psecViolation[0].toUpperCase() + i.psecViolation.slice(1));
    }
    return out.join('\n');
  }
  const i = d.intfs[n];
  const macs = (d.env.macs ?? []).filter((m) => m.port === shortIntf(n));
  const viol = macs.length > i.psecMax;
  return [
    `Port Security              : ${i.psec ? 'Enabled' : 'Disabled'}`,
    `Port Status                : ${!i.psec ? 'Secure-down' : viol && i.psecViolation === 'shutdown' ? 'Secure-shutdown' : isUp(d, i) || viol ? 'Secure-up' : 'Secure-down'}`,
    `Violation Mode             : ${i.psecViolation[0].toUpperCase() + i.psecViolation.slice(1)}`,
    'Aging Time                 : 0 mins', 'Aging Type                 : Absolute', 'SecureStatic Address Aging : Disabled',
    `Maximum MAC Addresses      : ${i.psecMax}`, `Total MAC Addresses        : ${i.psec ? Math.min(macs.length, i.psecMax) : 0}`, 'Configured MAC Addresses   : 0',
    `Sticky MAC Addresses       : ${i.psec && i.psecSticky ? Math.min(macs.length, i.psecMax) : 0}`,
    `Last Source Address:Vlan   : ${macs.length ? macs[macs.length - 1].mac + ':' + macs[macs.length - 1].vlan : '0000.0000.0000:0'}`,
    `Security Violation Count   : ${i.psec && viol ? 1 : 0}`,
  ].join('\n');
}

function showMacTable(d: Device) {
  const out = ['          Mac Address Table', '-------------------------------------------', '', 'Vlan    Mac Address       Type        Ports', '----    -----------       --------    -----'];
  for (const m of d.env.macs ?? []) {
    const p = Object.values(d.intfs).find((i) => shortIntf(i.name) === m.port);
    if (p && (p.shutdown || !physUp(d, p))) continue;
    if (p && p.psec && psecErr(d, p)) continue;
    out.push(pad(' ' + m.vlan, 8) + pad(m.mac, 18) + pad(p?.psec && p.psecSticky ? 'STATIC' : 'DYNAMIC', 12) + m.port);
  }
  out.push(`Total Mac Addresses for this criterion: ${out.length - 5}`);
  return out.join('\n');
}

function showCdp(d: Device) {
  if (d.extraGlobal.includes('no cdp run')) return '% CDP is not enabled';
  const out = ['Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge', '                  S - Switch, H - Host, I - IGMP, r - Repeater, P - Phone,', '                  D - Remote, C - CVTA, M - Two-port Mac Relay', '', 'Device ID        Local Intrfce     Holdtme    Capability  Platform  Port ID'];
  for (const c of d.env.cdp ?? []) {
    const li = d.intfs[normIntf(c.local.replace(' ', '')) ?? ''];
    if (li && !isUp(d, li)) continue;
    out.push(pad(c.dev, 17) + pad(c.local, 18) + pad(String(c.hold), 11) + pad(c.cap, 12) + pad(c.platform, 10) + c.port);
  }
  out.push('', `Total cdp entries displayed : ${(d.env.cdp ?? []).length}`);
  return out.join('\n');
}

// ---------------- command execution ----------------

export interface ExecResult { out: string; clear?: boolean }

const ERR_INVALID = (line: string, pos = 0) => `${' '.repeat(Math.max(0, pos))}^\n% Invalid input detected at '^' marker.`;
const ERR_INCOMPLETE = '% Incomplete command.';

export function prompt(d: Device, s: Session): string {
  const h = d.hostname;
  switch (s.mode) {
    case 'user': return `${h}>`;
    case 'priv': return `${h}#`;
    case 'config': return `${h}(config)#`;
    case 'if': return s.ctx.length > 1 ? `${h}(config-if-range)#` : s.ctx[0]?.includes('.') ? `${h}(config-subif)#` : `${h}(config-if)#`;
    case 'vlan': return `${h}(config-vlan)#`;
    case 'router': return `${h}(config-router)#`;
    case 'line': return `${h}(config-line)#`;
    case 'dhcp': return `${h}(dhcp-config)#`;
    case 'acl': return `${h}(config-${d.acls[s.ctx[0]]?.type === 'extended' ? 'ext' : 'std'}-nacl)#`;
    case 'block': return `${h}(${s.blockPrompt})#`;
  }
}

const MODE_CMDS: Record<Mode, [string, string][]> = {
  user: [['enable', 'Turn on privileged commands'], ['exit', 'Exit from the EXEC'], ['ping', 'Send echo messages'], ['show', 'Show running system information'], ['traceroute', 'Trace route to destination']],
  priv: [['clear', 'Reset functions'], ['configure', 'Enter configuration mode'], ['copy', 'Copy from one file to another'], ['disable', 'Turn off privileged commands'], ['exit', 'Exit from the EXEC'], ['ping', 'Send echo messages'], ['reload', 'Halt and perform a cold restart'], ['show', 'Show running system information'], ['traceroute', 'Trace route to destination'], ['write', 'Write running configuration to memory']],
  config: [['aaa', 'Authentication, Authorization and Accounting'], ['access-list', 'Add an access list entry'], ['banner', 'Define a login banner'], ['cdp', 'Global CDP configuration'], ['crypto', 'Encryption module'], ['do', 'To run exec commands in config mode'], ['enable', 'Modify enable password parameters'], ['end', 'Exit from configure mode'], ['exit', 'Exit from configure mode'], ['hostname', 'Set system\'s network name'], ['interface', 'Select an interface to configure'], ['ip', 'Global IP configuration subcommands'], ['ipv6', 'Global IPv6 configuration commands'], ['line', 'Configure a terminal line'], ['lldp', 'Global LLDP configuration'], ['logging', 'Modify message logging facilities'], ['no', 'Negate a command or set its defaults'], ['ntp', 'Configure NTP'], ['radius', 'RADIUS server configuration'], ['router', 'Enable a routing process'], ['service', 'Modify use of network based services'], ['snmp-server', 'Modify SNMP engine parameters'], ['spanning-tree', 'Spanning Tree Subsystem'], ['tacacs', 'TACACS+ server configuration'], ['username', 'Establish User Name Authentication'], ['vlan', 'VLAN commands']],
  if: [['channel-group', 'Etherchannel/port bundling configuration'], ['description', 'Interface specific description'], ['do', 'To run exec commands in config mode'], ['duplex', 'Configure duplex operation'], ['encapsulation', 'Set encapsulation type for an interface'], ['end', 'Exit from configure mode'], ['exit', 'Exit from interface configuration mode'], ['interface', 'Select an interface to configure'], ['ip', 'Interface Internet Protocol config commands'], ['ipv6', 'IPv6 interface subcommands'], ['no', 'Negate a command or set its defaults'], ['shutdown', 'Shutdown the selected interface'], ['spanning-tree', 'Spanning Tree Subsystem'], ['speed', 'Configure speed operation'], ['standby', 'HSRP interface configuration commands'], ['storm-control', 'storm configuration'], ['switchport', 'Set switching mode characteristics']],
  vlan: [['do', 'Run exec command'], ['end', 'Exit from configure mode'], ['exit', 'Apply changes and exit'], ['name', 'Ascii name of the VLAN'], ['no', 'Negate a command'], ['vlan', 'Configure another VLAN']],
  router: [['auto-cost', 'Calculate OSPF interface cost according to bandwidth'], ['default-information', 'Control distribution of default information'], ['do', 'Run exec command'], ['end', 'Exit from configure mode'], ['exit', 'Exit from routing protocol configuration mode'], ['network', 'Enable routing on an IP network'], ['no', 'Negate a command'], ['passive-interface', 'Suppress routing updates on an interface'], ['router-id', 'router-id for this OSPF process']],
  line: [['access-class', 'Filter connections based on an IP access list'], ['do', 'Run exec command'], ['end', 'Exit from configure mode'], ['exec-timeout', 'Set the EXEC timeout'], ['exit', 'Exit from line configuration mode'], ['logging', 'Modify message logging facilities'], ['login', 'Enable password checking'], ['no', 'Negate a command'], ['password', 'Set a password'], ['transport', 'Define transport protocols for line']],
  dhcp: [['default-router', 'Default routers'], ['dns-server', 'DNS servers'], ['do', 'Run exec command'], ['domain-name', 'Domain name'], ['end', 'Exit from configure mode'], ['exit', 'Exit from DHCP pool configuration mode'], ['lease', 'Address lease time'], ['network', 'Network number and mask'], ['no', 'Negate a command']],
  acl: [['deny', 'Specify packets to reject'], ['do', 'Run exec command'], ['end', 'Exit from configure mode'], ['exit', 'Exit from access-list configuration mode'], ['no', 'Negate a command'], ['permit', 'Specify packets to forward'], ['remark', 'Access list entry comment']],
  block: [['address', 'Server address'], ['do', 'Run exec command'], ['end', 'Exit from configure mode'], ['exit', 'Exit from server configuration mode'], ['key', 'Per-server encryption key'], ['no', 'Negate a command']],
};

export function helpFor(s: Session): string {
  return MODE_CMDS[s.mode].map(([c, h]) => `  ${pad(c, 22)}${h}`).join('\n');
}

export function completions(s: Session, partial: string): string[] {
  return MODE_CMDS[s.mode].map(([c]) => c).filter((c) => c.startsWith(partial.toLowerCase()));
}

function resolveTop(s: Session, tok: string): string | string[] | null {
  const t = tok.toLowerCase();
  const list = MODE_CMDS[s.mode].map(([c]) => c);
  if (list.includes(t)) return t;
  const m = list.filter((c) => c.startsWith(t));
  if (m.length === 1) return m[0];
  if (m.length > 1) {
    // IOS-style tie-breakers for very common abbreviations
    const pref: Record<string, string> = { sh: 'show', s: 'show', conf: 'configure', int: 'interface', in: 'interface', ex: 'exit', sw: 'switchport', sp: 'spanning-tree', des: 'description', en: 'enable', e: 'enable', n: 'no', wr: 'write', co: 'configure', c: 'configure', t: 'traceroute', tr: 'traceroute', p: 'ping', r: 'router', ro: 'router', d: 'do', l: 'line', h: 'hostname', ho: 'hostname', u: 'username' };
    if (pref[t] && m.includes(pref[t])) return pref[t];
    return m;
  }
  return null;
}

export function exec(d: Device, s: Session, raw: string): ExecResult {
  const line = raw.trim();
  if (!line) return { out: '' };
  if (line === '?' || line.endsWith(' ?')) {
    if (line === '?') return { out: helpFor(s) };
    return { out: '% Context help for sub-commands is not simulated. Type "?" alone to list commands for this mode, or see the Supported commands list.' };
  }
  d.history.push(line);
  if (d.history.length > 50) d.history.shift();
  const tok = line.split(/\s+/);
  let neg = false;
  let t = tok;
  let top = resolveTop(s, t[0]);
  // IOS behaviour: a global command typed in a sub-mode exits to global config and runs there
  if (top === null && !['user', 'priv', 'config'].includes(s.mode)) {
    const g = resolveTop({ mode: 'config', ctx: [] }, t[0]);
    if (typeof g === 'string' && g !== 'no') { s.mode = 'config'; s.ctx = []; top = g; }
  }
  if (top === null) return { out: ERR_INVALID(line, prompt(d, s).length) };
  if (Array.isArray(top)) return { out: `% Ambiguous command:  "${line}"` };
  if (top === 'no') {
    if (t.length < 2) return { out: ERR_INCOMPLETE };
    neg = true;
    t = t.slice(1);
    const sub = resolveTop(s, t[0]);
    if (sub === null || sub === 'no') return { out: ERR_INVALID(line, prompt(d, s).length + 3) };
    if (Array.isArray(sub)) return { out: `% Ambiguous command:  "${line}"` };
    t = [sub, ...t.slice(1)];
  } else t = [top, ...t.slice(1)];
  try {
    return dispatch(d, s, t, neg, line);
  } catch (e) {
    return { out: '% Simulator error: ' + (e as Error).message };
  }
}

function dispatch(d: Device, s: Session, t: string[], neg: boolean, line: string): ExecResult {
  const c = t[0];
  const ok = { out: '' };
  // universal
  if (c === 'end') { if (s.mode === 'user' || s.mode === 'priv') return { out: ERR_INVALID(line) }; s.mode = 'priv'; s.ctx = []; return { out: '' }; }
  if (c === 'do') { if (s.mode === 'user' || s.mode === 'priv') return { out: ERR_INVALID(line) }; const tmp: Session = { mode: 'priv', ctx: [] }; return exec(d, tmp, t.slice(1).join(' ')); }
  if (c === 'exit') {
    if (s.mode === 'user' || s.mode === 'priv') { s.mode = 'user'; s.ctx = []; return { out: `\n${d.hostname} con0 is now available\n\nPress RETURN to get started.\n`, clear: false }; }
    if (s.mode === 'config') { s.mode = 'priv'; return ok; }
    s.mode = 'config'; s.ctx = []; return ok;
  }

  switch (s.mode) {
    case 'user':
    case 'priv':
      return execExec(d, s, t, line);
    case 'config':
      return execConfig(d, s, t, neg, line);
    case 'if':
      if (c === 'interface') return execConfig(d, s, t, neg, line);
      return execIf(d, s, t, neg, line);
    case 'vlan':
      if (c === 'vlan') return execConfig(d, s, t, neg, line);
      if (c === 'name') {
        for (const v of s.ctx) { if (neg) d.vlans[+v] = 'VLAN' + String(v).padStart(4, '0'); else { if (!t[1]) return { out: ERR_INCOMPLETE }; d.vlans[+v] = t[1].slice(0, 32); } }
        return ok;
      }
      return { out: ERR_INVALID(line) };
    case 'router': return execRouter(d, s, t, neg, line);
    case 'line': return execLine(d, s, t, neg, line);
    case 'dhcp': return execDhcp(d, s, t, neg, line);
    case 'acl': return execAclMode(d, s, t, neg, line);
    case 'block': {
      const b = d.blocks[s.blockIdx!];
      const text = t.join(' ');
      if (c === 'address' && /^address ipv4 \S+/.test(text) && isIp(t[2])) { b.lines = b.lines.filter((x) => !x.startsWith('address')); b.lines.push(text); return ok; }
      if (c === 'key' && t[1]) { b.lines = b.lines.filter((x) => !x.startsWith('key')); b.lines.push(`key 7 ${'1' + t[1].length + '0A1B2C3D4E'}`); return ok; }
      return { out: ERR_INVALID(line) };
    }
  }
  return { out: ERR_INVALID(line) };
}

function execExec(d: Device, s: Session, t: string[], line: string): ExecResult {
  const c = t[0];
  const priv = s.mode === 'priv';
  if (c === 'enable') {
    s.mode = 'priv';
    return { out: d.enableSecret || d.enablePassword ? '[Simulator] Password accepted (passwords are not prompted in this simulator).' : '' };
  }
  if (c === 'disable') { s.mode = 'user'; return { out: '' }; }
  if (c === 'show') return execShow(d, s, t.slice(1), line);
  if (c === 'ping') return { out: ping(d, t[1]) };
  if (c === 'traceroute') return { out: trace(d, t[1]) };
  if (!priv) return { out: ERR_INVALID(line, d.hostname.length + 1) };
  if (c === 'configure') {
    if (t[1] && !kw(t[1], 'terminal')) return { out: ERR_INVALID(line) };
    s.mode = 'config';
    return { out: 'Enter configuration commands, one per line.  End with CNTL/Z.' };
  }
  if (c === 'write') {
    if (t[1] && !kw(t[1], 'memory')) return { out: ERR_INVALID(line) };
    return save(d);
  }
  if (c === 'copy') {
    const a = (t[1] ?? '').toLowerCase(), b = (t[2] ?? '').toLowerCase();
    if (kw(a, 'running-config', 3) && kw(b, 'startup-config', 3)) return { out: 'Destination filename [startup-config]? \n' + save(d).out };
    if (kw(a, 'startup-config', 3) && kw(b, 'running-config', 3)) {
      if (!d.saved) return { out: '%% Non-volatile configuration memory invalid or not present' };
      restore(d); return { out: 'Destination filename [running-config]? \n[Merged startup-config into running-config]' };
    }
    if (/^(scp|sftp|tftp|ftp):/.test(b) || /^(scp|sftp|tftp|ftp):/.test(a)) return { out: '[Simulator] File transfers to/from remote servers are explained in lesson 4.2 but are not executed by this simulator.' };
    return { out: ERR_INCOMPLETE };
  }
  if (c === 'reload') {
    if (d.saved) restore(d); else wipe(d);
    s.mode = 'user'; s.ctx = [];
    return { out: `System configuration has been modified. Save? [yes/no]: no\nProceed with reload? [confirm]\n\n[Simulator] Device reloaded.${d.saved ? ' Startup-config was loaded.' : ' No startup-config was present: the device booted with a blank configuration. Unsaved changes are lost!'}\n\nPress RETURN to get started.`, clear: false };
  }
  if (c === 'clear') {
    if (kw(t[1], 'mac') || kw(t[1], 'ip') || kw(t[1], 'arp-cache')) return { out: '' };
    return { out: ERR_INCOMPLETE };
  }
  return { out: ERR_INVALID(line) };
}

function save(d: Device): ExecResult {
  const { saved, startup, history, ...rest } = d;
  d.saved = JSON.stringify(rest);
  d.startup = runningConfig(d);
  return { out: 'Building configuration...\n[OK]' };
}

function restore(d: Device) {
  const env = d.env, saved = d.saved, startup = d.startup, history = d.history;
  Object.assign(d, JSON.parse(saved!));
  d.env = env; d.saved = saved; d.startup = startup; d.history = history;
}

function wipe(d: Device) {
  const fresh = createDevice({ kind: d.kind, intfs: d.order.filter((n) => /^(Gig|Fast|Ten|Serial)/.test(n) && !n.includes('.')), env: d.env, model: d.model });
  const env = d.env, history = d.history;
  Object.keys(d).forEach((k) => delete (d as unknown as Record<string, unknown>)[k]);
  Object.assign(d, fresh, { env, history });
}

function ping(d: Device, dst?: string): string {
  if (!dst) return ERR_INCOMPLETE;
  if (!isIp(dst)) return `Translating "${dst}"...domain server (255.255.255.255)\n% Unrecognized host or address, or protocol not running.`;
  const head = `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${dst}, timeout is 2 seconds:`;
  const own = Object.values(d.intfs).find((i) => i.ip === dst && isUp(d, i));
  if (own) return `${head}\n!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/1/1 ms`;
  let r: RouteEntry | undefined;
  if (d.kind !== 'router' && !d.ipRouting) {
    const svi = Object.values(d.intfs).find((i) => i.ip && i.mask && isUp(d, i) && inSubnet(dst, i.ip, maskToLen(ipToInt(i.mask))!));
    r = svi ? { code: 'C', net: dst, len: 32, ad: 0, metric: 0, intf: svi.name } : d.defaultGateway ? lookupGw(d) : undefined;
  } else r = lookup(d, dst);
  const reachable = !!r && (d.env.hosts ?? []).includes(dst);
  if (!reachable) return `${head}\n.....\nSuccess rate is 0 percent (0/5)`;
  const first = !d.arpSeen[dst];
  d.arpSeen[dst] = true;
  return first ? `${head}\n.!!!!\nSuccess rate is 80 percent (4/5), round-trip min/avg/max = 1/2/4 ms` : `${head}\n!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/1/2 ms`;
}

function lookupGw(d: Device): RouteEntry | undefined {
  const gw = d.defaultGateway!;
  const svi = Object.values(d.intfs).find((i) => i.ip && i.mask && isUp(d, i) && inSubnet(gw, i.ip, maskToLen(ipToInt(i.mask))!));
  return svi ? { code: 'S', net: '0.0.0.0', len: 0, ad: 1, metric: 0, via: gw } : undefined;
}

function trace(d: Device, dst?: string): string {
  if (!dst || !isIp(dst)) return ERR_INCOMPLETE;
  const r = lookup(d, dst);
  const head = `Type escape sequence to abort.\nTracing the route to ${dst}\nVRF info: (vrf in name/id, vrf out name/id)`;
  if (!r) return `${head}\n  1  *  *  *\n  2  *  *  *\n  3  *  *  *\n[Simulator] No route to ${dst}: the router drops the probes (would send ICMP unreachable).`;
  const ok = (d.env.hosts ?? []).includes(dst);
  const hops = [];
  if (r.via) hops.push(`  1 ${r.via} 1 msec 1 msec 1 msec`);
  hops.push(`  ${hops.length + 1} ${ok ? dst + ' 2 msec 1 msec 2 msec' : '*  *  *'}`);
  return `${head}\n${hops.join('\n')}`;
}

function execShow(d: Device, s: Session, a: string[], line: string): ExecResult {
  const w = a.map((x) => x.toLowerCase());
  const x = (i: number, word: string, min = 1) => kw(w[i], word, min);
  if (!w.length) return { out: ERR_INCOMPLETE };
  if (x(0, 'running-config', 2)) return { out: showRun(d, a.slice(1).join(' ')) };
  if (x(0, 'startup-config', 3)) return { out: d.startup ?? 'startup-config is not present' };
  if (x(0, 'version', 2)) return { out: `Cisco IOS Software (simulated) — model ${d.model}\n${d.hostname} uptime is 2 hours, 14 minutes\n\n[Simulator] Educational model, not real Cisco software.` };
  if (x(0, 'history', 2)) return { out: d.history.slice(-20).map((h) => '  ' + h).join('\n') };
  if (x(0, 'vlan')) { if (d.kind === 'router') return { out: ERR_INVALID(line) }; return { out: showVlanBrief(d) }; }
  if (x(0, 'mac', 2) || x(0, 'mac-address-table', 4)) return { out: showMacTable(d) };
  if (x(0, 'etherchannel', 2)) return { out: showEtherchannel(d) };
  if (x(0, 'spanning-tree', 2)) {
    if (w[1] && x(1, 'vlan')) { const v = +w[2]; if (!v) return { out: ERR_INCOMPLETE }; return { out: showStp(d, v) }; }
    return { out: showStp(d) };
  }
  if (x(0, 'access-lists', 2)) return { out: showAcls(d) };
  if (x(0, 'cdp')) return { out: showCdp(d) };
  if (x(0, 'lldp', 2)) return { out: d.extraGlobal.includes('lldp run') ? showCdp(d).replace('Capability Codes', 'Capability codes').replace('Holdtme', 'Hold-time') : '% LLDP is not enabled' };
  if (x(0, 'standby', 2)) return { out: showStandbyBrief(d) };
  if (x(0, 'port-security', 2)) {
    if (x(1, 'interface')) { const [n] = takeIntf(a, 2); if (!n || !d.intfs[n]) return { out: ERR_INVALID(line) }; return { out: showPortSec(d, n) }; }
    return { out: showPortSec(d) };
  }
  if (x(0, 'interfaces')) {
    if (!w[1]) return { out: showInterfaces(d) };
    if (x(1, 'trunk')) return { out: showTrunk(d) };
    if (x(1, 'switchport')) return { out: showSwitchport(d) };
    if (x(1, 'status')) return { out: showIntStatus(d) };
    const [n, used] = takeIntf(a, 1);
    if (!n || !d.intfs[n]) return { out: ERR_INVALID(line) };
    if (x(1 + used, 'switchport')) return { out: showSwitchport(d, n) };
    return { out: showInterfaces(d, n) };
  }
  if (x(0, 'ip')) {
    if (x(1, 'interface') && x(2, 'brief')) return { out: showIpIntBrief(d) };
    if (x(1, 'interface')) { const [n] = takeIntf(a, 2); if (n && d.intfs[n]) return { out: showIpInterface(d, n) }; return { out: showIpIntBrief(d) }; }
    if (x(1, 'route')) {
      if (w[2] && isIp(w[2])) { const r = lookup(d, w[2]); return { out: r ? `Routing entry for ${r.net}/${r.len}\n  Known via "${r.code.startsWith('O') ? 'ospf ' + d.ospf?.pid : r.code.startsWith('S') ? 'static' : 'connected'}", distance ${r.ad}, metric ${r.metric}\n  Routing Descriptor Blocks:\n  * ${r.via ?? 'directly connected, via ' + r.intf}` : '% Network not in table' }; }
      if (w[2] && (x(2, 'ospf') || x(2, 'static') || x(2, 'connected'))) {
        const code = x(2, 'ospf') ? 'O' : x(2, 'static') ? 'S' : 'C';
        return { out: showIpRoute(d).split('\n').filter((l) => !/^[A-Z*]/.test(l) || l.startsWith(code) || l.startsWith('Codes') || l.startsWith('Gateway')).join('\n') };
      }
      return { out: showIpRoute(d) };
    }
    if (x(1, 'ospf')) {
      if (!d.ospf) return { out: '' };
      if (x(2, 'neighbor')) return { out: showOspfNeighbor(d) };
      if (x(2, 'interface') && x(3, 'brief')) return { out: showOspfIntBrief(d) };
      if (x(2, 'interface')) return { out: showOspfIntBrief(d) };
      return { out: ` Routing Process "ospf ${d.ospf.pid}" with ID ${ospfRid(d)}\n Supports only single TOS(TOS0) routes\n Reference bandwidth unit is ${d.ospf.refBw ?? 100} mbps\n    Area BACKBONE(0)\n        Number of interfaces in this area is ${Object.values(d.intfs).filter((i) => ospfEnabledOn(d, i)).length}` };
    }
    if (x(1, 'protocols')) return { out: showIpProtocols(d) };
    if (x(1, 'nat') && x(2, 'translations')) return { out: showNat(d) };
    if (x(1, 'dhcp') && x(2, 'binding')) return { out: showDhcpBinding(d) };
    if (x(1, 'dhcp') && x(2, 'pool')) return { out: Object.entries(d.pools).map(([n, p]) => `Pool ${n} :\n Utilization mark (high/low)    : 100 / 0\n Subnet size (first/next)       : 0 / 0\n Total addresses                : ${p.mask ? 2 ** (32 - maskToLen(ipToInt(p.mask))!) - 2 : 0}\n Network ${p.network ?? 'unset'} ${p.mask ?? ''}  Default router ${p.router ?? 'not set'}`).join('\n\n') };
    if (x(1, 'ssh')) return { out: d.rsa ? `SSH Enabled - version ${d.sshV2 ? '2.0' : '1.99'}\nAuthentication timeout: 120 secs; Authentication retries: 3` : 'SSH Disabled - version 1.99\n%Please create RSA keys to enable SSH (and of atleast 768 bits for SSH v2).' };
    if (x(1, 'arp')) return { out: `Protocol  Address          Age (min)  Hardware Addr   Type   Interface\n${Object.values(d.intfs).filter((i) => i.ip && isUp(d, i)).map((i) => `Internet  ${pad(i.ip!, 17)}${pad('-', 11)}5254.0012.34${String(d.order.indexOf(i.name)).padStart(2, '0')}  ARPA   ${i.name}`).join('\n')}` };
    return { out: ERR_INVALID(line) };
  }
  if (x(0, 'ipv6')) {
    if (x(1, 'interface') && x(2, 'brief')) {
      return { out: d.order.map((n) => { const i = d.intfs[n]; const [st, pr] = intfStatus(d, i); const addrs = i.ipv6.length || i.ipv6ll ? [i.ipv6ll ?? eui64ll(d, n), ...i.ipv6.map((a) => a.replace(/\/\d+$/, '').replace(/ eui-64$/, ''))] : ['unassigned']; return `${pad(n, 23)}[${st === 'up' && pr === 'up' ? 'up/up' : st.startsWith('admin') ? 'administratively down/down' : 'down/down'}]\n${addrs.map((x) => '    ' + x.toUpperCase()).join('\n')}`; }).join('\n') };
    }
    if (x(1, 'route')) {
      const L = ['IPv6 Routing Table - default - entries', 'Codes: C - Connected, L - Local, S - Static, U - Per-user Static route', '       O - OSPF Intra, OI - OSPF Inter, OE1 - OSPF ext 1, OE2 - OSPF ext 2', ''];
      for (const n of d.order) { const i = d.intfs[n]; if (!isUp(d, i)) continue; for (const a of i.ipv6) { const [addr, len] = a.split('/'); L.push(`C   ${v6net(addr, +len)}/${parseInt(len)} [0/0]`, `     via ${n}, directly connected`, `L   ${addr.toUpperCase()}/128 [0/0]`, `     via ${n}, receive`); } }
      for (const r of d.v6routes) L.push(`S   ${r.prefix.toUpperCase()} [${r.ad}/0]`, `     via ${r.nh.toUpperCase()}`);
      if (!d.ipv6Routing) L.push('', '[Simulator] Note: ipv6 unicast-routing is not enabled; this device will not forward IPv6 packets.');
      return { out: L.join('\n') };
    }
    return { out: ERR_INVALID(line) };
  }
  if (x(0, 'clock')) return { out: '*22:14:07.123 UTC Sat Dec 12 2026' };
  if (x(0, 'logging', 3)) return { out: `Syslog logging: enabled\n    Console logging: level debugging\n    Buffer logging:  level debugging\n    Trap logging: level informational\n${d.extraGlobal.filter((g) => g.startsWith('logging host')).map((g) => '    Logging to ' + g.split(' ').pop()).join('\n')}\n\nLog Buffer (8192 bytes):\n*Dec 12 22:01:44.517: %SYS-5-CONFIG_I: Configured from console by console\n*Dec 12 22:03:10.102: %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to up\n*Dec 12 22:03:11.104: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to up` };
  return { out: ERR_INVALID(line) };
}

function showIntStatus(d: Device) {
  const out = ['', 'Port      Name               Status       Vlan       Duplex  Speed Type'];
  for (const n of d.order) {
    const i = d.intfs[n];
    if (!i.switchport) continue;
    const [st, pr] = intfStatus(d, i);
    const status = st.startsWith('admin') ? 'disabled' : pr.includes('err') ? 'err-disabled' : pr === 'up' ? 'connected' : 'notconnect';
    out.push(pad(shortIntf(n), 10) + pad((i.desc ?? '').slice(0, 18), 19) + pad(status, 13) + pad(i.mode === 'trunk' ? 'trunk' : String(i.accessVlan), 11) + pad(pr === 'up' ? 'a-full' : 'auto', 8) + pad(pr === 'up' ? 'a-1000' : 'auto', 6) + '10/100/1000BaseTX');
  }
  return out.join('\n');
}

function showIpInterface(d: Device, n: string) {
  const i = d.intfs[n];
  const [st, pr] = intfStatus(d, i);
  return [
    `${n} is ${st}, line protocol is ${pr}`,
    i.ip ? `  Internet address is ${i.ip}/${maskToLen(ipToInt(i.mask!))}` : '  Internet protocol processing disabled',
    `  Broadcast address is 255.255.255.255`,
    `  Helper address is ${i.helper.length ? i.helper.join(', ') : 'not set'}`,
    `  Outgoing Common access list is not set`, `  Outgoing access list is ${i.aclOut ?? 'not set'}`, `  Inbound Common access list is not set`, `  Inbound  access list is ${i.aclIn ?? 'not set'}`,
    `  Proxy ARP is enabled`, `  IP fast switching is enabled`,
  ].join('\n');
}

function eui64ll(d: Device, n: string) {
  const idx = d.order.indexOf(n);
  return `FE80::5054:FF:FE12:34${idx.toString(16).padStart(2, '0')}`;
}

function v6net(addr: string, len: number): string {
  // expand, mask, re-compress (simple)
  const exp = expandV6(addr);
  if (!exp) return addr;
  const bits = exp.map((h) => parseInt(h, 16));
  const out = bits.map((v, k) => { const lo = k * 16; if (len >= lo + 16) return v; if (len <= lo) return 0; const keep = len - lo; return v & (0xffff << (16 - keep)) & 0xffff; });
  return compressV6(out.map((v) => v.toString(16)));
}

export function expandV6(a: string): string[] | null {
  if (!/^[0-9a-fA-F:]+$/.test(a)) return null;
  const parts = a.split('::');
  if (parts.length > 2) return null;
  const head = parts[0] ? parts[0].split(':') : [];
  const tail = parts.length === 2 && parts[1] ? parts[1].split(':') : [];
  const fill = parts.length === 2 ? 8 - head.length - tail.length : 0;
  const all = [...head, ...Array(Math.max(0, fill)).fill('0'), ...tail];
  if (all.length !== 8 || all.some((h) => h.length > 4 || h.length === 0)) return null;
  return all.map((h) => h.padStart(4, '0').toLowerCase());
}

export function compressV6(h: string[]): string {
  const s = h.map((x) => parseInt(x, 16).toString(16));
  let best = -1, bestLen = 0;
  for (let i = 0; i < 8; i++) {
    if (s[i] !== '0') continue;
    let j = i;
    while (j < 8 && s[j] === '0') j++;
    if (j - i > bestLen && j - i > 1) { best = i; bestLen = j - i; }
    i = j;
  }
  if (best < 0) return s.join(':').toUpperCase();
  return (s.slice(0, best).join(':') + '::' + s.slice(best + bestLen).join(':')).toUpperCase();
}

// ---------- global config ----------

const RAW_GLOBAL: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^cdp run$/i, () => 'cdp run'],
  [/^lldp run$/i, () => 'lldp run'],
  [/^ip ssh version (1|2)$/i, (m) => `ip ssh version ${m[1]}`],
  [/^aaa new-model$/i, () => 'aaa new-model'],
  [/^aaa authentication login (default|\S+) ((?:group (?:tacacs\+|radius|\S+)|local|enable|none)(?: (?:group (?:tacacs\+|radius|\S+)|local|enable|none))*)$/i, (m) => `aaa authentication login ${m[1]} ${m[2]}`],
  [/^aaa authorization (exec|commands 15) (default|\S+) ((?:group \S+|local|none|if-authenticated)(?: (?:group \S+|local|none|if-authenticated))*)$/i, (m) => `aaa authorization ${m[1]} ${m[2]} ${m[3]}`],
  [/^aaa accounting (exec|commands 15) (default|\S+) (start-stop|stop-only) (group \S+)$/i, (m) => `aaa accounting ${m[1]} ${m[2]} ${m[3]} ${m[4]}`],
  [/^ip dhcp snooping$/i, () => 'ip dhcp snooping'],
  [/^ip dhcp snooping vlan ([\d,-]+)$/i, (m) => `ip dhcp snooping vlan ${m[1]}`],
  [/^no ip dhcp snooping information option$/i, () => 'no ip dhcp snooping information option'],
  [/^ip arp inspection vlan ([\d,-]+)$/i, (m) => `ip arp inspection vlan ${m[1]}`],
  [/^logging host (\d+\.\d+\.\d+\.\d+)$/i, (m) => `logging host ${m[1]}`],
  [/^logging trap (emergencies|alerts|critical|errors|warnings|notifications|informational|debugging|[0-7])$/i, (m) => `logging trap ${m[1]}`],
  [/^logging buffered( \d+)?( \S+)?$/i, (m) => `logging buffered${m[1] ?? ''}${m[2] ?? ''}`],
  [/^snmp-server community (\S+) (RO|RW)( \S+)?$/i, (m) => `snmp-server community ${m[1]} ${m[2].toUpperCase()}${m[3] ?? ''}`],
  [/^snmp-server host (\S+) version (2c|3 \w+) (\S+)$/i, (m) => `snmp-server host ${m[1]} version ${m[2]} ${m[3]}`],
  [/^snmp-server location (.+)$/i, (m) => `snmp-server location ${m[1]}`],
  [/^snmp-server contact (.+)$/i, (m) => `snmp-server contact ${m[1]}`],
  [/^ntp server (\S+)$/i, (m) => `ntp server ${m[1]}`],
  [/^ip scp server enable$/i, () => 'ip scp server enable'],
  [/^ipv6 nd raguard policy (\S+)$/i, (m) => `ipv6 nd raguard policy ${m[1]}`],
  [/^banner motd (.)(.+)\1$/i, (m) => `banner motd ${m[1]}${m[2]}${m[1]}`],
];

function execConfig(d: Device, s: Session, t: string[], neg: boolean, line: string): ExecResult {
  const c = t[0];
  const ok = { out: '' };
  const w = t.map((x) => x.toLowerCase());
  const rest = t.slice(1).join(' ');
  const full = (neg ? 'no ' : '') + t.join(' ');

  const pos = t.join(' ');
  if (/^(cdp|lldp) run$/i.test(pos)) {
    const p = w[0];
    d.extraGlobal = d.extraGlobal.filter((x) => x !== `${p} run` && x !== `no ${p} run`);
    if (neg && p === 'cdp') d.extraGlobal.push('no cdp run');
    if (!neg && p === 'lldp') d.extraGlobal.push('lldp run');
    return ok;
  }
  if (/^ip dhcp snooping information option$/i.test(pos)) {
    d.extraGlobal = d.extraGlobal.filter((x) => x !== 'no ip dhcp snooping information option');
    if (neg) d.extraGlobal.push('no ip dhcp snooping information option');
    return ok;
  }
  for (const [re, f] of RAW_GLOBAL) {
    const m = re.exec(pos);
    if (m) {
      const v = f(m);
      const multi = v.startsWith('aaa') || v.startsWith('logging host') || v.startsWith('ntp') || v.startsWith('snmp-server host');
      const sameSlot = (x: string) => {
        if (x === v) return true;
        if (multi) return false;
        const a = x.split(' '), b = v.split(' ');
        if (/^(snmp-server (location|contact)|banner motd|ip ssh version|logging trap|logging buffered)/.test(v)) return a.slice(0, 2).join(' ') === b.slice(0, 2).join(' ');
        return a.length === b.length && a.length > 3 && a.slice(0, -1).join(' ') === b.slice(0, -1).join(' ');
      };
      d.extraGlobal = d.extraGlobal.filter((x) => !sameSlot(x));
      if (!neg) d.extraGlobal.push(v);
      if (v.startsWith('ip ssh version')) d.sshV2 = !neg && v.endsWith('2');
      return ok;
    }
  }
  void full;

  switch (c) {
    case 'hostname':
      if (neg) { d.hostname = d.kind === 'router' ? 'Router' : 'Switch'; return ok; }
      if (!t[1]) return { out: ERR_INCOMPLETE };
      if (!/^[A-Za-z][\w-]{0,62}$/.test(t[1])) return { out: '% Hostname contains one or more illegal characters.' };
      d.hostname = t[1];
      return ok;
    case 'interface': {
      if (!t[1]) return { out: ERR_INCOMPLETE };
      if (w[1] === 'range' || (w[1].length >= 2 && 'range'.startsWith(w[1]))) {
        const spec = t.slice(2).join(' ');
        const names = expandRange(spec);
        if (!names || names.some((n) => !d.intfs[n])) return { out: '% Command rejected: invalid interface range.' };
        if (neg) return { out: ERR_INVALID(line) };
        s.mode = 'if'; s.ctx = names; return ok;
      }
      const [n] = takeIntf(t, 1);
      if (!n) return { out: ERR_INVALID(line, d.hostname.length + 9 + 10) };
      if (neg) {
        if (n.startsWith('Vlan') || n.startsWith('Loopback') || n.includes('.') || n.startsWith('Port-channel')) { delete d.intfs[n]; d.order = d.order.filter((x) => x !== n); return ok; }
        return { out: '% Removal of physical interfaces is not permitted' };
      }
      if (!d.intfs[n]) {
        if (n.startsWith('Vlan')) { if (d.kind === 'router') return { out: ERR_INVALID(line) }; addIntf(d, n); }
        else if (n.startsWith('Loopback') || n.startsWith('Port-channel')) { const i = addIntf(d, n); i.shutdown = false; if (n.startsWith('Port-channel')) i.switchport = d.kind !== 'router'; }
        else if (n.includes('.')) {
          const parent = d.intfs[n.split('.')[0]];
          if (!parent || d.kind !== 'router') return { out: ERR_INVALID(line) };
          const i = addIntf(d, n); i.shutdown = false; i.switchport = false;
        } else return { out: `% Invalid interface type and number (this simulated ${d.kind} has: ${d.order.filter((x) => !x.startsWith('Vlan')).map(shortIntf).join(', ')})` };
      }
      s.mode = 'if'; s.ctx = [n];
      return ok;
    }
    case 'vlan': {
      const list = parseVlanList(t[1] ?? '');
      if (d.kind === 'router') return { out: ERR_INVALID(line) };
      if (!list) return { out: t[1] ? 'Command rejected: Bad VLAN list - character #1 is a non-numeric\ncharacter (' + t[1][0] + ').' : ERR_INCOMPLETE };
      if (list.some((v) => v >= 1002 && v <= 1005)) return { out: `Default VLAN ${list.find((v) => v >= 1002 && v <= 1005)} may not be deleted or modified.` };
      if (neg) { for (const v of list) { if (v === 1) return { out: 'Default VLAN 1 may not be deleted.' }; delete d.vlans[v]; } return ok; }
      for (const v of list) if (!d.vlans[v]) d.vlans[v] = 'VLAN' + String(v).padStart(4, '0');
      s.mode = 'vlan'; s.ctx = list.map(String);
      return ok;
    }
    case 'enable':
      if (kw(w[1], 'secret')) {
        if (neg) { d.enableSecret = undefined; return ok; }
        const pw = t[2] === '0' ? t[3] : t[2];
        if (!pw) return { out: ERR_INCOMPLETE };
        d.enableSecret = hashSecret(pw); return ok;
      }
      if (kw(w[1], 'password')) { if (neg) { d.enablePassword = undefined; return ok; } if (!t[2]) return { out: ERR_INCOMPLETE }; d.enablePassword = t[2]; return ok; }
      return { out: ERR_INVALID(line) };
    case 'username': {
      const u = t[1];
      if (!u) return { out: ERR_INCOMPLETE };
      if (neg) { delete d.users[u]; return ok; }
      let k = 2, priv = 1;
      if (kw(w[k], 'privilege')) { priv = +t[k + 1]; if (!(priv >= 0 && priv <= 15)) return { out: ERR_INVALID(line) }; k += 2; }
      if (kw(w[k], 'secret') || kw(w[k], 'password')) {
        const pw = t[k + 1] === '0' ? t[k + 2] : t[k + 1];
        if (!pw) return { out: ERR_INCOMPLETE };
        d.users[u] = { priv, secret: hashSecret(pw) };
        return { out: kw(w[k], 'password') ? '[Simulator] Accepted. Prefer "secret": "password" stores a reversible type 7 or plaintext value.' : '' };
      }
      return { out: ERR_INCOMPLETE };
    }
    case 'service':
      if (kw(w[1], 'password-encryption')) { d.passwordEncryption = !neg; return ok; }
      return { out: ERR_INVALID(line) };
    case 'crypto': {
      if (!(kw(w[1], 'key') && kw(w[2], 'generate') && kw(w[3], 'rsa'))) return { out: ERR_INVALID(line) };
      if (d.hostname === 'Router' || d.hostname === 'Switch') return { out: '% Please define a hostname other than Router.' };
      if (!d.domain) return { out: '% Please define a domain-name first.' };
      const mi = w.indexOf('modulus');
      const bits = mi > 0 ? +t[mi + 1] : 2048;
      if (!(bits >= 360 && bits <= 4096)) return { out: '% Invalid modulus' };
      d.rsa = bits;
      return { out: `The name for the keys will be: ${d.hostname}.${d.domain}\n${mi < 0 ? 'How many bits in the modulus [2048]: 2048  [Simulator: default accepted]\n' : ''}% Generating ${bits} bit RSA keys, keys will be non-exportable...\n[OK] (elapsed time was 1 seconds)\n\n%SSH-5-ENABLED: SSH 1.99 has been enabled` };
    }
    case 'ip':
      return execGlobalIp(d, s, t, neg, line);
    case 'ipv6':
      if (kw(w[1], 'unicast-routing')) { d.ipv6Routing = !neg; return ok; }
      if (kw(w[1], 'route')) {
        if (neg) { d.v6routes = d.v6routes.filter((r) => r.prefix.toLowerCase() !== (t[2] ?? '').toLowerCase()); return ok; }
        if (!t[2] || !t[3] || !/\/\d+$/.test(t[2])) return { out: ERR_INCOMPLETE };
        const nh = t[3];
        const [pfx] = t[2].split('/');
        if (!expandV6(pfx) && pfx !== '::') return { out: ERR_INVALID(line) };
        d.v6routes = d.v6routes.filter((r) => !(r.prefix === t[2] && r.nh === nh));
        d.v6routes.push({ prefix: t[2], nh: [t[3], t[4] && !/^\d+$/.test(t[4]) ? t[4] : ''].filter(Boolean).join(' '), ad: /^\d+$/.test(t[t.length - 1]) && t.length > 4 ? +t[t.length - 1] : 1 });
        return ok;
      }
      if (kw(w[1], 'router') && kw(w[2], 'ospf')) { const pid = +t[3]; if (!pid) return { out: ERR_INCOMPLETE }; if (neg) { d.ospf6 = undefined; return ok; } d.ospf6 = d.ospf6 ?? { pid }; return { out: '[Simulator] OSPFv3 process created. Router-id can be set but OSPFv3 adjacencies are described in lessons, not simulated.' }; }
      return { out: ERR_INVALID(line) };
    case 'router':
      if (kw(w[1], 'ospf')) {
        const pid = +t[2];
        if (!pid || pid < 1 || pid > 65535) return { out: ERR_INCOMPLETE };
        if (neg) { d.ospf = undefined; return ok; }
        if (d.kind === 'switch') return { out: ERR_INVALID(line) };
        if (d.ospf && d.ospf.pid !== pid) return { out: '[Simulator] Only one OSPF process is modelled. Remove the existing one first.' };
        d.ospf = d.ospf ?? { pid, networks: [], passive: [], defaultOrig: false };
        s.mode = 'router'; s.ctx = [String(pid)];
        return ok;
      }
      return { out: ERR_INVALID(line) };
    case 'line': {
      const kind = (w[1] ?? '');
      let key: string | null = null;
      if (kw(kind, 'console', 2)) key = 'con 0';
      else if (kw(kind, 'vty', 1)) key = +t[2] <= 4 ? 'vty 0 4' : 'vty 5 15';
      if (!key) return { out: ERR_INCOMPLETE };
      s.mode = 'line'; s.ctx = [key];
      if (key === 'vty 0 4' && t[3] && +t[3] > 4) s.ctx = ['vty 0 4', 'vty 5 15'];
      return ok;
    }
    case 'spanning-tree':
      if (d.kind === 'router') return { out: ERR_INVALID(line) };
      if (kw(w[1], 'mode')) {
        if (kw(w[2], 'rapid-pvst')) { d.stpMode = neg ? 'pvst' : 'rapid-pvst'; return ok; }
        if (kw(w[2], 'pvst')) { d.stpMode = 'pvst'; return ok; }
        return { out: ERR_INCOMPLETE };
      }
      if (kw(w[1], 'portfast')) {
        if (kw(w[2], 'default')) { d.portfastDefault = !neg; return { out: neg ? '' : '%Warning: this command enables portfast by default on all interfaces. You\n should now disable portfast explicitly on switched ports leading to hubs,\n switches and bridges as they may create temporary bridging loops.' }; }
        if (kw(w[2], 'bpduguard') && kw(w[3], 'default')) { d.bpduguardDefault = !neg; return ok; }
        return { out: ERR_INCOMPLETE };
      }
      if (kw(w[1], 'vlan')) {
        const list = parseVlanList(t[2] ?? '');
        if (!list) return { out: ERR_INCOMPLETE };
        if (neg) { list.forEach((v) => delete d.stpPri[v]); return ok; }
        if (kw(w[3], 'priority')) {
          const p = +t[4];
          if (isNaN(p) || p % 4096 !== 0 || p < 0 || p > 61440) return { out: '% Bridge Priority must be in increments of 4096.\n% Allowed values are:\n  0     4096  8192  12288 16384 20480 24576 28672\n  32768 36864 40960 45056 49152 53248 57344 61440' };
          list.forEach((v) => (d.stpPri[v] = p)); return ok;
        }
        if (kw(w[3], 'root')) {
          const env = d.env.stpRoot;
          list.forEach((v) => {
            if (kw(w[4], 'primary')) {
              let p = 24576;
              if (env && env.priority <= 24576) p = Math.max(0, env.priority - 4096);
              d.stpPri[v] = p;
            } else if (kw(w[4], 'secondary')) d.stpPri[v] = 28672;
          });
          if (!kw(w[4], 'primary') && !kw(w[4], 'secondary')) return { out: ERR_INCOMPLETE };
          return ok;
        }
        return { out: ERR_INCOMPLETE };
      }
      return { out: ERR_INVALID(line) };
    case 'access-list': {
      const num = +t[1];
      if (!num) return { out: ERR_INCOMPLETE };
      const std = (num >= 1 && num <= 99) || (num >= 1300 && num <= 1999);
      const ext = (num >= 100 && num <= 199) || (num >= 2000 && num <= 2699);
      if (!std && !ext) return { out: ERR_INVALID(line) };
      if (neg) { delete d.acls[String(num)]; return { out: t.length > 2 ? '[Simulator] Note: "no access-list N ..." deletes the ENTIRE numbered ACL on real IOS, as done here.' : '' }; }
      const body = t.slice(2).join(' ');
      if (kw(w[2], 'remark')) { addAcl(d, String(num), std ? 'standard' : 'extended', false, body); return ok; }
      const err = std ? validateStd(body) : validateExt(body);
      if (err) return { out: err };
      addAcl(d, String(num), std ? 'standard' : 'extended', false, normAce(body));
      return ok;
    }
    case 'radius':
    case 'tacacs': {
      if (!kw(w[1], 'server') || !t[2]) return { out: ERR_INCOMPLETE };
      const header = `${c} server ${t[2]}`;
      if (neg) { d.blocks = d.blocks.filter((b) => b.header !== header); return ok; }
      let idx = d.blocks.findIndex((b) => b.header === header);
      if (idx < 0) { d.blocks.push({ header, lines: [] }); idx = d.blocks.length - 1; }
      s.mode = 'block'; s.blockIdx = idx; s.blockPrompt = c === 'radius' ? 'config-radius-server' : 'config-server-tacacs'; s.ctx = [];
      return ok;
    }
    case 'banner':
      return { out: '[Simulator] Use a single-line form, e.g.: banner motd #Authorized access only#' };
    case 'cdp': case 'lldp': case 'logging': case 'snmp-server': case 'ntp': case 'aaa':
      return { out: ERR_INVALID(line) };
  }
  return { out: ERR_INVALID(line) };
}

function expandRange(spec: string): string[] | null {
  const out: string[] = [];
  for (const part of spec.split(',')) {
    const m = /^\s*([a-zA-Z-]+)\s*(\d+\/)?(\d+\/)?(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(part);
    if (!m) return null;
    const pre = (m[2] ?? '') + (m[3] ?? '');
    const a = +m[4], b = m[5] ? +m[5] : a;
    for (let k = a; k <= b; k++) { const n = normIntf(m[1] + pre + k); if (!n) return null; out.push(n); }
  }
  return out;
}

function addAcl(d: Device, name: string, type: 'standard' | 'extended', named: boolean, text: string, seq?: number) {
  const a = (d.acls[name] ??= { type, named, lines: [] });
  const next = seq ?? (a.lines.length ? a.lines[a.lines.length - 1].seq + 10 : 10);
  a.lines = a.lines.filter((l) => l.seq !== next);
  a.lines.push({ seq: next, text });
  a.lines.sort((x, y) => x.seq - y.seq);
}

function normAce(body: string) {
  return body.replace(/\s+/g, ' ').replace(/ 0\.0\.0\.0 255\.255\.255\.255/g, ' any');
}

function validateAddr(tok: string[], i: number): number {
  if (tok[i] === 'any') return 1;
  if (tok[i] === 'host') return isIp(tok[i + 1] ?? '') ? 2 : -1;
  if (isIp(tok[i] ?? '')) return isIp(tok[i + 1] ?? '') ? 2 : 1;
  return -1;
}

function validateStd(body: string): string | null {
  const t = body.split(/\s+/);
  if (t[0] !== 'permit' && t[0] !== 'deny') return ERR_INVALID(body);
  const n = validateAddr(t, 1);
  if (n < 0) return t.length < 2 ? ERR_INCOMPLETE : ERR_INVALID(body);
  if (t.length > 1 + n && t[1 + n] !== 'log') return ERR_INVALID(body);
  return null;
}

function validateExt(body: string): string | null {
  const t = body.split(/\s+/);
  if (t[0] !== 'permit' && t[0] !== 'deny') return ERR_INVALID(body);
  if (!['ip', 'tcp', 'udp', 'icmp', 'ospf', 'esp', 'gre', 'ahp'].includes(t[1] ?? '') && !/^\d+$/.test(t[1] ?? '')) return t[1] ? ERR_INVALID(body) : ERR_INCOMPLETE;
  let i = 2;
  const n1 = validateAddr(t, i); if (n1 < 0) return ERR_INCOMPLETE; i += n1;
  if (['tcp', 'udp'].includes(t[1]) && ['eq', 'gt', 'lt', 'neq'].includes(t[i])) i += 2;
  if (['tcp', 'udp'].includes(t[1]) && t[i] === 'range') i += 3;
  const n2 = validateAddr(t, i); if (n2 < 0) return ERR_INCOMPLETE; i += n2;
  if (['tcp', 'udp'].includes(t[1]) && ['eq', 'gt', 'lt', 'neq'].includes(t[i])) { if (!t[i + 1]) return ERR_INCOMPLETE; i += 2; }
  else if (['tcp', 'udp'].includes(t[1]) && t[i] === 'range') i += 3;
  if (t[1] === 'icmp' && t[i] && ['echo', 'echo-reply', 'unreachable', 'time-exceeded'].includes(t[i])) i++;
  while (i < t.length && ['log', 'established'].includes(t[i])) i++;
  if (i < t.length) return ERR_INVALID(body);
  return null;
}

function execGlobalIp(d: Device, s: Session, t: string[], neg: boolean, line: string): ExecResult {
  const w = t.map((x) => x.toLowerCase());
  const ok = { out: '' };
  if (kw(w[1], 'routing', 3)) { if (d.kind === 'switch') return { out: ERR_INVALID(line) }; d.ipRouting = !neg; return ok; }
  if (kw(w[1], 'domain-name') || (kw(w[1], 'domain') && kw(w[2], 'name'))) {
    const v = kw(w[1], 'domain-name') ? t[2] : t[3];
    if (neg) { d.domain = undefined; return ok; }
    if (!v) return { out: ERR_INCOMPLETE }; d.domain = v; return ok;
  }
  if (kw(w[1], 'default-gateway')) { if (neg) { d.defaultGateway = undefined; return ok; } if (!isIp(t[2] ?? '')) return { out: ERR_INCOMPLETE }; d.defaultGateway = t[2]; return ok; }
  if (kw(w[1], 'route')) {
    const net = t[2], mask = t[3];
    if (!net || !mask) return { out: ERR_INCOMPLETE };
    if (!isIp(net)) return { out: ERR_INVALID(line, d.hostname.length + 9 + 9) };
    if (!isMask(mask)) return { out: '%Inconsistent address and mask' };
    const len = maskToLen(ipToInt(mask))!;
    if (networkOf(net, len) !== net) return { out: '%Inconsistent address and mask' };
    let k = 4, intf: string | undefined, nh: string | undefined;
    const [n, used] = takeIntf(t, k);
    if (n) { if (!d.intfs[n]) return { out: ERR_INVALID(line) }; intf = n; k += used; }
    if (t[k] && isIp(t[k])) { nh = t[k]; k++; }
    let ad = 1;
    if (t[k] && /^\d+$/.test(t[k])) { ad = +t[k]; if (ad < 1 || ad > 255) return { out: ERR_INVALID(line) }; k++; }
    if (kw(w[k], 'permanent') || kw(w[k], 'name')) k = t.length;
    if (k < t.length) return { out: ERR_INVALID(line) };
    if (!intf && !nh) { if (neg) { d.routes = d.routes.filter((r) => !(r.net === net && r.mask === mask)); return ok; } return { out: ERR_INCOMPLETE }; }
    if (neg) { d.routes = d.routes.filter((r) => !(r.net === net && r.mask === mask && r.nh === nh && r.intf === intf)); return ok; }
    d.routes = d.routes.filter((r) => !(r.net === net && r.mask === mask && r.nh === nh && r.intf === intf));
    d.routes.push({ net, mask, nh, intf, ad });
    const note = intf && !nh && /^(Gig|Fast|Ten)/.test(intf) ? '%Default route without gateway, if not a point-to-point interface, may impact performance' : '';
    return { out: len === 0 && note ? note : '' };
  }
  if (kw(w[1], 'access-list')) {
    const type = kw(w[2], 'standard') ? 'standard' : kw(w[2], 'extended') ? 'extended' : null;
    const name = t[3];
    if (!type || !name) return { out: ERR_INCOMPLETE };
    if (neg) { delete d.acls[name]; return ok; }
    if (d.acls[name] && d.acls[name].type !== type) return { out: `% A named ${d.acls[name].type} IP access list with this name already exists` };
    d.acls[name] ??= { type, named: !/^\d+$/.test(name), lines: [] };
    s.mode = 'acl'; s.ctx = [name];
    return ok;
  }
  if (kw(w[1], 'dhcp')) {
    if (kw(w[2], 'excluded-address')) {
      if (!isIp(t[3] ?? '')) return { out: ERR_INCOMPLETE };
      const b = t[4] && isIp(t[4]) ? t[4] : t[3];
      if (neg) { d.dhcpExcluded = d.dhcpExcluded.filter(([x, y]) => !(x === t[3] && y === b)); return ok; }
      d.dhcpExcluded.push([t[3], b]); return ok;
    }
    if (kw(w[2], 'pool')) {
      if (!t[3]) return { out: ERR_INCOMPLETE };
      if (neg) { delete d.pools[t[3]]; return ok; }
      d.pools[t[3]] ??= { dns: [] };
      s.mode = 'dhcp'; s.ctx = [t[3]];
      return ok;
    }
    return { out: ERR_INVALID(line) };
  }
  if (kw(w[1], 'nat')) {
    const txt = t.join(' ');
    let m = /^ip nat inside source static (\S+) (\S+)$/i.exec(txt);
    if (m && isIp(m[1]) && isIp(m[2])) { const v = `ip nat inside source static ${m[1]} ${m[2]}`; d.nat = d.nat.filter((x) => x !== v); if (!neg) d.nat.push(v); return ok; }
    m = /^ip nat inside source list (\S+) interface (.+?)( overload)?$/i.exec(txt);
    if (m) {
      const [n] = takeIntf(m[2].split(/\s+/), 0);
      if (!n || !d.intfs[n]) return { out: ERR_INVALID(line) };
      const v = `ip nat inside source list ${m[1]} interface ${n}${m[3] ? ' overload' : ''}`;
      d.nat = d.nat.filter((x) => !x.startsWith(`ip nat inside source list ${m![1]} `));
      if (!neg) d.nat.push(v);
      return ok;
    }
    m = /^ip nat inside source list (\S+) pool (\S+)( overload)?$/i.exec(txt);
    if (m) { const v = `ip nat inside source list ${m[1]} pool ${m[2]}${m[3] ? ' overload' : ''}`; d.nat = d.nat.filter((x) => !x.startsWith(`ip nat inside source list ${m![1]} `)); if (!neg) d.nat.push(v); return { out: d.natPools[m[2]] || neg ? '' : `%Pool ${m[2]} not found` }; }
    m = /^ip nat pool (\S+) (\S+) (\S+) (netmask (\S+)|prefix-length (\d+))$/i.exec(txt);
    if (m && isIp(m[2]) && isIp(m[3])) { if (neg) delete d.natPools[m[1]]; else d.natPools[m[1]] = { start: m[2], end: m[3], mask: m[5] ?? '255.255.255.' + (256 - 2 ** (32 - +m[6])) }; return ok; }
    return { out: ERR_INVALID(line) };
  }
  if (kw(w[1], 'name-server')) { const v = `ip name-server ${t.slice(2).join(' ')}`; d.extraGlobal = d.extraGlobal.filter((x) => !x.startsWith('ip name-server')); if (!neg) d.extraGlobal.push(v); return ok; }
  if (kw(w[1], 'domain-lookup') || (kw(w[1], 'domain') && kw(w[2], 'lookup'))) { d.extraGlobal = d.extraGlobal.filter((x) => x !== 'no ip domain lookup'); if (neg) d.extraGlobal.push('no ip domain lookup'); return ok; }
  return { out: ERR_INVALID(line) };
}

// ---------- interface config ----------

function execIf(d: Device, s: Session, t: string[], neg: boolean, line: string): ExecResult {
  const outs: string[] = [];
  for (const n of s.ctx) {
    const i = d.intfs[n];
    if (!i) continue;
    const r = execIfOne(d, i, t, neg, line);
    if (r.out && !outs.includes(r.out)) outs.push(r.out);
  }
  return { out: outs.join('\n') };
}

function execIfOne(d: Device, i: Intf, t: string[], neg: boolean, line: string): ExecResult {
  const c = t[0];
  const w = t.map((x) => x.toLowerCase());
  const ok = { out: '' };
  const isSwitchPhys = d.kind !== 'router' && /^(Gigabit|Fast|TenGig)/.test(i.name);
  switch (c) {
    case 'description': i.desc = neg ? undefined : t.slice(1).join(' '); return ok;
    case 'shutdown': {
      const was = i.shutdown;
      i.shutdown = !neg;
      if (was && !i.shutdown) {
        const [st, pr] = intfStatus(d, i);
        return { out: `%LINK-5-CHANGED: Interface ${i.name}, changed state to ${st === 'up' ? 'up' : 'down'}${pr === 'up' ? `\n%LINEPROTO-5-UPDOWN: Line protocol on Interface ${i.name}, changed state to up` : ''}` };
      }
      if (!was && i.shutdown) return { out: `%LINK-5-CHANGED: Interface ${i.name}, changed state to administratively down` };
      return ok;
    }
    case 'speed': if (neg) { i.speed = undefined; return ok; } if (!['10', '100', '1000', 'auto'].includes(w[1] ?? '')) return { out: ERR_INCOMPLETE }; i.speed = w[1] === 'auto' ? undefined : w[1]; return ok;
    case 'duplex': if (neg) { i.duplex = undefined; return ok; } if (!['full', 'half', 'auto'].includes(w[1] ?? '')) return { out: ERR_INCOMPLETE }; i.duplex = w[1] === 'auto' ? undefined : w[1]; return ok;
    case 'encapsulation': {
      if (!i.name.includes('.')) return { out: ERR_INVALID(line) };
      if (!kw(w[1], 'dot1q')) return { out: ERR_INCOMPLETE };
      const v = +t[2];
      if (!v || v > 4094) return { out: ERR_INCOMPLETE };
      i.encapVlan = neg ? undefined : v; i.encapNative = !neg && kw(w[3], 'native');
      return ok;
    }
    case 'switchport': {
      if (!isSwitchPhys && !i.name.startsWith('Port-channel')) return { out: ERR_INVALID(line) };
      if (!t[1]) { // switchport / no switchport
        if (d.kind === 'switch') return { out: ERR_INVALID(line) };
        i.switchport = !neg;
        if (neg) { i.mode = 'dynamic auto'; } else { i.ip = undefined; i.mask = undefined; }
        return ok;
      }
      if (!i.switchport) return { out: `% Interface ${i.name} is not a switchport. Use "switchport" first.` };
      if (kw(w[1], 'mode')) {
        if (neg) { i.mode = 'dynamic auto'; return ok; }
        if (kw(w[2], 'access')) { i.mode = 'access'; return ok; }
        if (kw(w[2], 'trunk')) {
          if (d.kind === 'l3switch' && !i.trunkEncap) return { out: `Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode.` };
          i.mode = 'trunk'; return ok;
        }
        if (kw(w[2], 'dynamic')) { i.mode = 'dynamic auto'; return { out: kw(w[3], 'desirable') ? '[Simulator] dynamic desirable is accepted but modelled as dynamic auto. DTP is explained in the trunking lesson.' : '' }; }
        return { out: ERR_INCOMPLETE };
      }
      if (kw(w[1], 'nonegotiate')) {
        if (i.mode === 'dynamic auto' && !neg) return { out: 'Command rejected: Conflict between \'nonegotiate\' and \'dynamic\' status.' };
        i.extra = i.extra.filter((x) => x !== 'switchport nonegotiate');
        if (!neg) i.extra.push('switchport nonegotiate');
        return ok;
      }
      if (kw(w[1], 'access') && kw(w[2], 'vlan')) {
        if (neg) { i.accessVlan = 1; return ok; }
        const v = +t[3];
        if (!v || v > 4094) return { out: ERR_INCOMPLETE };
        let msg = '';
        if (!d.vlans[v]) { d.vlans[v] = 'VLAN' + String(v).padStart(4, '0'); msg = `% Access VLAN does not exist. Creating vlan ${v}`; }
        i.accessVlan = v;
        return { out: msg };
      }
      if (kw(w[1], 'voice') && kw(w[2], 'vlan')) {
        if (neg) { i.voiceVlan = undefined; return ok; }
        const v = +t[3]; if (!v) return { out: ERR_INCOMPLETE };
        let msg = '';
        if (!d.vlans[v]) { d.vlans[v] = 'VLAN' + String(v).padStart(4, '0'); msg = `% Voice VLAN does not exist. Creating vlan ${v}`; }
        i.voiceVlan = v; return { out: msg };
      }
      if (kw(w[1], 'trunk')) {
        if (kw(w[2], 'encapsulation')) {
          if (d.kind !== 'l3switch') return { out: ERR_INVALID(line) };
          if (!kw(w[3], 'dot1q')) return { out: ERR_INCOMPLETE };
          i.trunkEncap = neg ? undefined : 'dot1q'; return ok;
        }
        if (kw(w[2], 'native') && kw(w[3], 'vlan')) { i.nativeVlan = neg ? 1 : +t[4] || 1; return ok; }
        if (kw(w[2], 'allowed') && kw(w[3], 'vlan')) {
          if (neg) { i.allowed = 'ALL'; return ok; }
          const op = w[4];
          if (op === 'all') { i.allowed = 'ALL'; return ok; }
          if (op === 'none') { i.allowed = 'none'; return ok; }
          const cur = i.allowed === 'ALL' ? Array.from({ length: 4094 }, (_, k) => k + 1) : i.allowed === 'none' ? [] : parseVlanList(i.allowed) ?? [];
          if (op === 'add' || op === 'remove' || op === 'except') {
            const l = parseVlanList(t[5] ?? ''); if (!l) return { out: ERR_INCOMPLETE };
            let next: number[];
            if (op === 'add') next = [...cur, ...l];
            else if (op === 'remove') next = cur.filter((v) => !l.includes(v));
            else next = Array.from({ length: 4094 }, (_, k) => k + 1).filter((v) => !l.includes(v));
            i.allowed = next.length === 4094 ? 'ALL' : compressVlans(next) || 'none';
            return ok;
          }
          const l = parseVlanList(t[4] ?? '');
          if (!l) return { out: ERR_INCOMPLETE };
          i.allowed = compressVlans(l);
          return { out: '' };
        }
        return { out: ERR_INCOMPLETE };
      }
      if (kw(w[1], 'port-security')) {
        if (i.mode === 'dynamic auto') return { out: `Command rejected: ${i.name} is a dynamic port.` };
        if (!t[2]) { i.psec = !neg; return ok; }
        if (kw(w[2], 'maximum')) { i.psecMax = neg ? 1 : +t[3] || 1; return ok; }
        if (kw(w[2], 'violation')) { const v = w[3]; if (neg) { i.psecViolation = 'shutdown'; return ok; } if (kw(v, 'shutdown')) i.psecViolation = 'shutdown'; else if (kw(v, 'restrict')) i.psecViolation = 'restrict'; else if (kw(v, 'protect')) i.psecViolation = 'protect'; else return { out: ERR_INCOMPLETE }; return ok; }
        if (kw(w[2], 'mac-address') && kw(w[3], 'sticky')) { i.psecSticky = !neg; return ok; }
        return { out: ERR_INVALID(line) };
      }
      return { out: ERR_INVALID(line) };
    }
    case 'ip': {
      if (kw(w[1], 'address')) {
        if (i.switchport) return { out: d.kind === 'switch' ? ERR_INVALID(line) : '% IP addresses may not be configured on L2 links.' };
        if (neg) { i.ip = undefined; i.mask = undefined; return ok; }
        if (kw(w[2], 'dhcp')) return { out: '[Simulator] "ip address dhcp" is valid IOS but DHCP client operation is not simulated here.' };
        const a = t[2], m = t[3];
        if (!a || !m) return { out: ERR_INCOMPLETE };
        if (!isIp(a)) return { out: ERR_INVALID(line) };
        if (!isMask(m)) return { out: ERR_INVALID(line) };
        const len = maskToLen(ipToInt(m))!;
        if (len < 31 && (ipToInt(a) === ipToInt(networkOf(a, len)) || ipToInt(a) === ((ipToInt(networkOf(a, len)) | (~lenToMask(len) >>> 0)) >>> 0)))
          return { out: `Bad mask /${len} for address ${a}` };
        const overlap = Object.values(d.intfs).find((o) => o !== i && o.ip && o.mask && (inSubnet(a, o.ip, maskToLen(ipToInt(o.mask))!) || inSubnet(o.ip, a, len)));
        if (overlap) return { out: `% ${networkOf(a, len)} overlaps with ${overlap.name}` };
        i.ip = a; i.mask = m;
        return ok;
      }
      if (kw(w[1], 'helper-address')) {
        if (neg) { i.helper = t[2] ? i.helper.filter((h) => h !== t[2]) : []; return ok; }
        if (!isIp(t[2] ?? '')) return { out: ERR_INCOMPLETE };
        if (!i.helper.includes(t[2])) i.helper.push(t[2]); return ok;
      }
      if (kw(w[1], 'access-group')) {
        const name = t[2], dir = w[3];
        if (neg) { if (dir === 'in' || !dir) i.aclIn = undefined; if (dir === 'out' || !dir) i.aclOut = undefined; return ok; }
        if (!name || (dir !== 'in' && dir !== 'out')) return { out: ERR_INCOMPLETE };
        if (dir === 'in') i.aclIn = name; else i.aclOut = name;
        return { out: d.acls[name] ? '' : '[Simulator] Note: ACL ' + name + ' does not exist yet. On IOS an empty/undefined ACL applied to an interface permits all traffic.' };
      }
      if (kw(w[1], 'nat')) { if (neg) { i.nat = undefined; return ok; } if (kw(w[2], 'inside')) i.nat = 'inside'; else if (kw(w[2], 'outside')) i.nat = 'outside'; else return { out: ERR_INCOMPLETE }; return ok; }
      if (kw(w[1], 'ospf')) {
        if (kw(w[2], 'cost')) { i.ospfCost = neg ? undefined : +t[3] || undefined; return ok; }
        if (kw(w[2], 'priority')) { i.ospfPriority = neg ? undefined : +t[3]; if (!neg && (isNaN(+t[3]) || +t[3] > 255)) return { out: ERR_INCOMPLETE }; return ok; }
        if (kw(w[2], 'network')) { if (neg) { i.ospfNet = undefined; return ok; } if (kw(w[3], 'point-to-point')) i.ospfNet = 'point-to-point'; else if (kw(w[3], 'broadcast')) i.ospfNet = 'broadcast'; else return { out: ERR_INCOMPLETE }; return ok; }
        if (/^\d+$/.test(t[2] ?? '') && kw(w[3], 'area')) { if (neg) { i.ospfArea = undefined; return ok; } if (!t[4]) return { out: ERR_INCOMPLETE }; i.ospfArea = { pid: +t[2], area: isIp(t[4]) ? String(ipToInt(t[4])) : t[4] }; if (!d.ospf) d.ospf = { pid: +t[2], networks: [], passive: [], defaultOrig: false }; return ok; }
        return { out: ERR_INCOMPLETE };
      }
      if (kw(w[1], 'dhcp') && kw(w[2], 'snooping')) {
        const v = 'ip dhcp snooping ' + t.slice(3).join(' ');
        if (!(kw(w[3], 'trust') || (kw(w[3], 'limit') && kw(w[4], 'rate') && +t[5]))) return { out: ERR_INCOMPLETE };
        i.extra = i.extra.filter((x) => !x.startsWith('ip dhcp snooping ' + (w[3].startsWith('t') ? 'trust' : 'limit')));
        if (!neg) i.extra.push(v.replace(/ trust$/, ' trust'));
        return ok;
      }
      if (kw(w[1], 'arp') && kw(w[2], 'inspection') && kw(w[3], 'trust')) { i.extra = i.extra.filter((x) => x !== 'ip arp inspection trust'); if (!neg) i.extra.push('ip arp inspection trust'); return ok; }
      return { out: ERR_INVALID(line) };
    }
    case 'ipv6': {
      if (kw(w[1], 'address')) {
        if (neg) { i.ipv6 = []; i.ipv6ll = undefined; return ok; }
        const a = t[2];
        if (!a) return { out: ERR_INCOMPLETE };
        if (kw(w[3], 'link-local')) { if (!expandV6(a)) return { out: ERR_INVALID(line) }; i.ipv6ll = a.toUpperCase(); return ok; }
        const [addr, len] = a.split('/');
        if (!expandV6(addr) || !len || +len > 128) return { out: ERR_INVALID(line) };
        if (kw(w[3], 'eui-64')) {
          const prefix = v6net(addr, +len);
          const ex = expandV6(prefix.replace(/::$/, '::0'))!;
          const idx = d.order.indexOf(i.name);
          const iid = ['5054', '00ff', 'fe12', '34' + idx.toString(16).padStart(2, '0')];
          i.ipv6.push(compressV6([...ex.slice(0, 4), ...iid]) + '/' + len);
          return { out: `[Simulator] EUI-64 address built from MAC 5254.0012.34${idx.toString(16).padStart(2, '0')}: split → 5254.00|FF.FE|12.34xx, flip U/L bit (52→50).` };
        }
        i.ipv6.push(a.toUpperCase());
        return ok;
      }
      if (kw(w[1], 'enable')) { if (!i.ipv6ll) i.ipv6ll = undefined; return ok; }
      if (kw(w[1], 'ospf') && /^\d+$/.test(t[2] ?? '') && kw(w[3], 'area')) { i.ospf6Area = neg ? undefined : { pid: +t[2], area: t[4] ?? '0' }; return ok; }
      if (kw(w[1], 'nd') && kw(w[2], 'raguard')) { const v = 'ipv6 nd raguard' + (t[3] ? ' ' + t.slice(3).join(' ') : ''); i.extra = i.extra.filter((x) => !x.startsWith('ipv6 nd raguard')); if (!neg) i.extra.push(v); return ok; }
      return { out: ERR_INVALID(line) };
    }
    case 'channel-group': {
      if (!isSwitchPhys) return { out: ERR_INVALID(line) };
      if (neg) { i.channelGroup = undefined; i.channelMode = undefined; return ok; }
      const g = +t[1];
      if (!g || !kw(w[2], 'mode')) return { out: ERR_INCOMPLETE };
      const m = ['active', 'passive', 'on', 'desirable', 'auto'].find((x) => kw(w[3], x, 2));
      if (!m) return { out: ERR_INCOMPLETE };
      if (i.channelGroup !== undefined && i.channelGroup !== g) return { out: `Command rejected (Port-channel${g}, ${i.name}): Interface already part of channel-group ${i.channelGroup}` };
      const others = Object.values(d.intfs).filter((x) => x.channelGroup === g && x !== i);
      if (others.length) {
        const om = others[0].channelMode!;
        const fam = (x: string) => (['active', 'passive'].includes(x) ? 'lacp' : ['desirable', 'auto'].includes(x) ? 'pagp' : 'on');
        if (fam(om) !== fam(m)) return { out: `Command rejected (Port-channel${g}, ${i.name}): Invalid etherchnl mode of the interface` };
      }
      i.channelGroup = g; i.channelMode = m;
      const po = 'Port-channel' + g;
      let msg = '';
      if (!d.intfs[po]) { const p = addIntf(d, po); p.shutdown = false; p.switchport = i.switchport; p.mode = i.mode; p.accessVlan = i.accessVlan; p.nativeVlan = i.nativeVlan; p.allowed = i.allowed; p.trunkEncap = i.trunkEncap; msg = `Creating a port-channel interface Port-channel ${g}`; }
      return { out: msg };
    }
    case 'spanning-tree':
      if (!isSwitchPhys && !i.name.startsWith('Port')) return { out: ERR_INVALID(line) };
      if (kw(w[1], 'portfast')) {
        if (kw(w[2], 'disable')) { i.portfast = false; return ok; }
        i.portfast = !neg;
        if (neg) return ok;
        return { out: i.mode === 'trunk' && !kw(w[2], 'trunk') ? '%Warning: portfast should only be enabled on ports connected to a single\n host. Connecting hubs, concentrators, switches, bridges, etc... to this\n interface  when portfast is enabled, can cause temporary bridging loops.\n Use with CAUTION\n\n%Portfast has been configured on ' + i.name + ' but will only\n have effect when the interface is in a non-trunking mode.' : '%Warning: portfast should only be enabled on ports connected to a single\n host. Connecting hubs, concentrators, switches, bridges, etc... to this\n interface  when portfast is enabled, can cause temporary bridging loops.\n Use with CAUTION' };
      }
      if (kw(w[1], 'bpduguard')) { i.bpduguard = !neg && !kw(w[2], 'disable'); return ok; }
      if (kw(w[1], 'guard')) { if (kw(w[2], 'root')) i.rootguard = !neg; else if (kw(w[2], 'loop')) i.loopguard = !neg; else if (kw(w[2], 'none')) { i.rootguard = false; i.loopguard = false; } else return { out: ERR_INCOMPLETE }; return ok; }
      if (kw(w[1], 'cost') || kw(w[1], 'port-priority') || kw(w[1], 'vlan')) { const v = 'spanning-tree ' + t.slice(1).join(' '); i.extra = i.extra.filter((x) => !x.startsWith('spanning-tree ' + t[1])); if (!neg) i.extra.push(v); return ok; }
      return { out: ERR_INVALID(line) };
    case 'storm-control': {
      const txt = t.join(' ');
      const m = /^storm-control (broadcast|multicast|unicast) level (\d+(?:\.\d+)?)( \d+(?:\.\d+)?)?$/i.exec(txt);
      const a = /^storm-control action (shutdown|trap)$/i.exec(txt);
      if (!m && !a) return { out: ERR_INCOMPLETE };
      const key = m ? `storm-control ${m[1]}` : `storm-control action ${a![1]}`;
      i.extra = i.extra.filter((x) => !x.startsWith(key));
      if (!neg) i.extra.push(m ? `storm-control ${m[1].toLowerCase()} level ${(+m[2]).toFixed(2)}${m[3] ? ' ' + (+m[3]).toFixed(2) : ''}` : `storm-control action ${a![1].toLowerCase()}`);
      return ok;
    }
    case 'standby': {
      const g = /^\d+$/.test(t[1] ?? '') ? +t[1] : 0;
      const k = /^\d+$/.test(t[1] ?? '') ? 2 : 1;
      if (kw(w[1], 'version')) { i.hsrp = { ...(i.hsrp ?? { group: 0, priority: 100, preempt: false }), version: +t[2] }; return ok; }
      i.hsrp = i.hsrp ?? { group: g, priority: 100, preempt: false };
      i.hsrp.group = g;
      if (kw(w[k], 'ip')) { if (neg) { i.hsrp = undefined; return ok; } if (t[k + 1] && !isIp(t[k + 1])) return { out: ERR_INVALID(line) }; i.hsrp.ip = t[k + 1]; return ok; }
      if (kw(w[k], 'priority')) { i.hsrp.priority = neg ? 100 : +t[k + 1] || 100; return ok; }
      if (kw(w[k], 'preempt')) { i.hsrp.preempt = !neg; return ok; }
      return { out: ERR_INCOMPLETE };
    }
  }
  return { out: ERR_INVALID(line) };
}

// ---------- other modes ----------

function execRouter(d: Device, s: Session, t: string[], neg: boolean, line: string): ExecResult {
  const o = d.ospf!;
  const w = t.map((x) => x.toLowerCase());
  const ok = { out: '' };
  switch (t[0]) {
    case 'router-id':
      if (neg) { o.rid = undefined; return ok; }
      if (!isIp(t[1] ?? '')) return { out: ERR_INCOMPLETE };
      { const had = o.rid; o.rid = t[1]; return { out: had || ospfNeighbors(d).length ? '% OSPF: Reload or use "clear ip ospf process" command, for this to take effect' : '' }; }
    case 'network': {
      const [ip, wild] = [t[1], t[2]];
      if (!isIp(ip ?? '') || !isIp(wild ?? '') || !kw(w[3], 'area') || !t[4]) return { out: ERR_INCOMPLETE };
      if (neg) { o.networks = o.networks.filter((n) => !(n.ip === ip && n.wild === wild)); return ok; }
      o.networks = o.networks.filter((n) => !(n.ip === ip && n.wild === wild));
      o.networks.push({ ip, wild, area: isIp(t[4]) ? String(ipToInt(t[4])) : t[4] });
      return { out: isMask(wild) && wild !== '0.0.0.0' && wild !== '255.255.255.255' ? `[Simulator] Hint: "${wild}" looks like a subnet mask. OSPF network statements use a WILDCARD mask (e.g. 0.0.0.255 for a /24).` : '' };
    }
    case 'passive-interface': {
      if (kw(w[1], 'default')) { if (neg) o.passive = []; else o.passive = d.order.filter((n) => !d.intfs[n].switchport); return ok; }
      const [n] = takeIntf(t, 1);
      if (!n || !d.intfs[n]) return { out: ERR_INVALID(line) };
      o.passive = o.passive.filter((x) => x !== n);
      if (!neg) o.passive.push(n);
      return ok;
    }
    case 'default-information': o.defaultOrig = !neg && kw(w[1], 'originate'); return ok;
    case 'auto-cost':
      if (kw(w[1], 'reference-bandwidth')) { o.refBw = neg ? undefined : +t[2]; return { out: neg ? '' : '% OSPF: Reference bandwidth is changed.\n        Please ensure reference bandwidth is consistent across all routers.' }; }
      return { out: ERR_INCOMPLETE };
  }
  return { out: ERR_INVALID(line) };
}

function execLine(d: Device, s: Session, t: string[], neg: boolean, line: string): ExecResult {
  const w = t.map((x) => x.toLowerCase());
  for (const key of s.ctx) {
    const l = d.lines[key];
    switch (t[0]) {
      case 'password': if (neg) l.password = undefined; else { if (!t[1]) return { out: ERR_INCOMPLETE }; l.password = t[1]; } break;
      case 'login':
        if (neg) l.login = '';
        else if (kw(w[1], 'local')) l.login = 'login local';
        else if (!t[1]) { l.login = 'login'; if (!l.password) return { out: '% Login disabled on line, until \'password\' is set' }; }
        else return { out: ERR_INVALID(line) };
        break;
      case 'transport':
        if (!kw(w[1], 'input')) return { out: ERR_INCOMPLETE };
        if (neg) { l.transport = undefined; break; }
        { const v = t.slice(2).map((x) => x.toLowerCase()); if (!v.length || !v.every((x) => ['ssh', 'telnet', 'none', 'all'].includes(x))) return { out: ERR_INCOMPLETE }; l.transport = v.join(' '); }
        if (key.startsWith('con')) return { out: ERR_INVALID(line) };
        break;
      case 'exec-timeout': l.execTimeout = neg ? undefined : `${t[1] ?? 10} ${t[2] ?? 0}`; break;
      case 'logging': if (!kw(w[1], 'synchronous')) return { out: ERR_INCOMPLETE }; l.logsync = !neg; break;
      case 'access-class': if (neg) l.accessClass = undefined; else { if (!t[1] || w[2] !== 'in') return { out: ERR_INCOMPLETE }; l.accessClass = t[1]; } break;
      default: return { out: ERR_INVALID(line) };
    }
  }
  return { out: '' };
}

function execDhcp(d: Device, s: Session, t: string[], neg: boolean, line: string): ExecResult {
  const p = d.pools[s.ctx[0]];
  switch (t[0]) {
    case 'network': {
      if (neg) { p.network = undefined; p.mask = undefined; return { out: '' }; }
      const a = t[1]; let m = t[2];
      if (!isIp(a ?? '')) return { out: ERR_INCOMPLETE };
      if (m && m.startsWith('/')) m = intToIp(lenToMask(+m.slice(1)));
      if (!m || !isMask(m)) return { out: ERR_INCOMPLETE };
      p.network = a; p.mask = m; return { out: '' };
    }
    case 'default-router': if (neg) p.router = undefined; else { if (!isIp(t[1] ?? '')) return { out: ERR_INCOMPLETE }; p.router = t[1]; } return { out: '' };
    case 'dns-server': if (neg) p.dns = []; else { const v = t.slice(1); if (!v.length || !v.every(isIp)) return { out: ERR_INCOMPLETE }; p.dns = v; } return { out: '' };
    case 'domain-name': p.domain = neg ? undefined : t[1]; return { out: '' };
    case 'lease': p.lease = neg ? undefined : t.slice(1).join(' '); return { out: '' };
  }
  return { out: ERR_INVALID(line) };
}

function execAclMode(d: Device, s: Session, t: string[], neg: boolean, line: string): ExecResult {
  const name = s.ctx[0];
  const a = d.acls[name];
  let tt = t;
  let seq: number | undefined;
  if (neg && /^\d+$/.test(t[0])) { a.lines = a.lines.filter((l) => l.seq !== +t[0]); return { out: '' }; }
  if (/^\d+$/.test(tt[0])) { seq = +tt[0]; tt = tt.slice(1); }
  const body = tt.join(' ');
  if (tt[0] === 'remark') { addAcl(d, name, a.type, a.named, body, seq); return { out: '' }; }
  const err = a.type === 'standard' ? validateStd(body) : validateExt(body);
  if (err) return { out: err };
  if (neg) { a.lines = a.lines.filter((l) => l.text !== normAce(body)); return { out: '' }; }
  addAcl(d, name, a.type, a.named, normAce(body), seq);
  return { out: '' };
}

export const SUPPORTED = `EXEC: enable, disable, exit, configure terminal, show ..., ping, traceroute, copy running-config startup-config, copy startup-config running-config, write memory, reload, clear
SHOW: running-config [interface X], startup-config, version, history, vlan brief, interfaces [X] [switchport], interfaces trunk, interfaces status, ip interface brief, ip interface X, ip route [static|ospf|connected|A.B.C.D], ip protocols, ip ospf neighbor, ip ospf interface brief, ip nat translations, ip dhcp binding, ip dhcp pool, ip ssh, ip arp, ipv6 interface brief, ipv6 route, spanning-tree [vlan N], etherchannel summary, access-lists, mac address-table, cdp neighbors, lldp neighbors, standby brief, port-security [interface X], logging, clock
GLOBAL: hostname, interface X | interface range ..., vlan N, enable secret/password, username U [privilege N] secret P, service password-encryption, ip domain name/ip domain-name, crypto key generate rsa [modulus N], ip ssh version 2, ip routing, ipv6 unicast-routing, ip default-gateway, ip route (network/host/default/floating, next-hop and/or exit interface), ipv6 route, router ospf N, ipv6 router ospf N, spanning-tree mode rapid-pvst|pvst, spanning-tree vlan N priority P | root primary|secondary, spanning-tree portfast default, spanning-tree portfast bpduguard default, access-list (standard/extended numbered), ip access-list standard|extended NAME, ip dhcp excluded-address, ip dhcp pool, ip nat inside source static|list ... interface ... overload|pool, ip nat pool, ip name-server, no ip domain lookup, ip dhcp snooping [vlan], ip arp inspection vlan, aaa new-model, aaa authentication/authorization/accounting ..., tacacs server NAME, radius server NAME, cdp run, lldp run, logging host/trap/buffered, snmp-server community/host/location/contact, ntp server, ip scp server enable, banner motd #text#, line con 0 | line vty 0 4 (or 0 15)
INTERFACE: description, shutdown, speed, duplex, switchport mode access|trunk, switchport access vlan, switchport voice vlan, switchport trunk encapsulation dot1q (L3 switch), switchport trunk native vlan, switchport trunk allowed vlan [add|remove|except] list, switchport nonegotiate, (no) switchport (L3 switch), switchport port-security [maximum|violation|mac-address sticky], ip address A M, ip helper-address, ip access-group, ip nat inside|outside, ip ospf PID area A, ip ospf cost|priority|network point-to-point, ipv6 address X/len [eui-64|link-local], ipv6 ospf PID area A, ipv6 nd raguard, encapsulation dot1Q N [native] (sub-interfaces), channel-group N mode active|passive|on|desirable|auto, spanning-tree portfast|bpduguard enable|guard root|guard loop, storm-control broadcast|multicast|unicast level X [Y], storm-control action shutdown|trap, ip dhcp snooping trust|limit rate N, ip arp inspection trust, standby G ip|priority|preempt
OTHER MODES: vlan → name; router ospf → network W.X.Y.Z wildcard area A, router-id, passive-interface, default-information originate, auto-cost reference-bandwidth; line → password, login [local], transport input ssh|telnet|none, exec-timeout, logging synchronous, access-class; dhcp pool → network, default-router, dns-server, domain-name, lease; named ACL → [seq] permit|deny ..., remark, no seq; tacacs/radius server → address ipv4 A, key K
FEATURES: abbreviations (e.g. "sh ip int br", "conf t", "int g0/1"), "do" in config modes, "no" forms, "?" lists commands for the current mode, Tab completes the first keyword, ↑/↓ history.`;
