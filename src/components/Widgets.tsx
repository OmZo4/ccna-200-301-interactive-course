import React, { useMemo, useState } from 'react';
import { intToIp, ipToBin, ipToInt, isIp, lenToMask, subnet, toBin, wildcardOf } from '../engine/ip';
import { compressV6, expandV6 } from '../engine/ios';

// ---------- OSI / TCP-IP stack with encapsulation ----------
const OSI = [
  { n: 7, name: 'Application', pdu: 'Data', ex: 'HTTP, DNS, DHCP, SSH, SNMP, Syslog', dev: 'Hosts, servers', tcp: 'Application' },
  { n: 6, name: 'Presentation', pdu: 'Data', ex: 'TLS encryption, JPEG, UTF-8 encoding', dev: 'Hosts', tcp: 'Application' },
  { n: 5, name: 'Session', pdu: 'Data', ex: 'Session setup/teardown, dialog control', dev: 'Hosts', tcp: 'Application' },
  { n: 4, name: 'Transport', pdu: 'Segment (TCP) / Datagram (UDP)', ex: 'TCP, UDP — ports, reliability, flow control', dev: 'Hosts, firewalls', tcp: 'Transport' },
  { n: 3, name: 'Network', pdu: 'Packet', ex: 'IPv4, IPv6, ICMP, OSPF — logical addressing & routing', dev: 'Routers, L3 switches', tcp: 'Internet' },
  { n: 2, name: 'Data Link', pdu: 'Frame', ex: 'Ethernet (802.3), 802.11, MAC addresses, 802.1Q', dev: 'Switches, APs, NICs', tcp: 'Link' },
  { n: 1, name: 'Physical', pdu: 'Bits', ex: 'Cables, connectors, voltages, light, radio', dev: 'Cables, hubs, transceivers', tcp: 'Link' },
];

export function OsiWidget() {
  const [sel, setSel] = useState(3);
  const [dir, setDir] = useState<'down' | 'up'>('down');
  const L = OSI[sel];
  const headers: Record<number, string> = { 4: 'TCP hdr', 3: 'IP hdr', 2: 'Eth hdr' };
  const blocks: { t: string; c: string }[] = [];
  const depth = L.n;
  if (depth <= 2) blocks.push({ t: 'Eth hdr', c: 'bg-cyan-600' });
  if (depth <= 3) blocks.push({ t: 'IP hdr', c: 'bg-blue-600' });
  if (depth <= 4) blocks.push({ t: 'TCP hdr', c: 'bg-violet-600' });
  blocks.push({ t: 'Data', c: 'bg-slate-600' });
  if (depth <= 2) blocks.push({ t: 'FCS', c: 'bg-cyan-800' });
  void headers;
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="label">Interactive OSI model</span>
        <button className="btn-ghost !py-0.5 !text-xs ml-auto" onClick={() => setDir(dir === 'down' ? 'up' : 'down')}>{dir === 'down' ? 'Sending (encapsulation ↓)' : 'Receiving (decapsulation ↑)'}</button>
      </div>
      <div className="grid md:grid-cols-[1fr_1fr] gap-4">
        <div className="space-y-1">
          {OSI.map((l, i) => (
            <button key={l.n} onClick={() => setSel(i)} className={`w-full flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-left transition ${sel === i ? 'border-cyan-500 bg-cyan-500/10' : 'border-slate-200 dark:border-ink-700 hover:border-cyan-500/50'}`}>
              <span className="font-mono text-xs w-5 text-cyan-500">L{l.n}</span>
              <span className="text-sm font-medium flex-1">{l.name}</span>
              <span className="text-[11px] text-slate-500">{l.tcp}</span>
            </button>
          ))}
          <div className="text-[11px] text-slate-500 pt-1">Right column: TCP/IP model layer. Mnemonic (top-down): All People Seem To Need Data Processing.</div>
        </div>
        <div>
          <div className="text-lg font-semibold text-slate-900 dark:text-white">Layer {L.n}: {L.name}</div>
          <div className="text-sm mt-1"><b>PDU:</b> {L.pdu}</div>
          <div className="text-sm"><b>Examples:</b> {L.ex}</div>
          <div className="text-sm"><b>Devices:</b> {L.dev}</div>
          <div className="label mt-4 mb-1.5">What the PDU looks like at this layer</div>
          <div className={`flex ${dir === 'up' ? 'opacity-90' : ''}`}>
            {blocks.map((b, i) => (
              <div key={i} className={`${b.c} text-white text-[11px] font-mono font-semibold px-2 py-2 border-r border-black/30 fade-in ${b.t === 'Data' ? 'flex-1 text-center' : ''}`}>{b.t}</div>
            ))}
          </div>
          <p className="text-[13px] mt-2 text-slate-600 dark:text-slate-400">
            {dir === 'down'
              ? `On the way down, each layer adds its own header (Layer 2 also adds a trailer, the FCS). Layer ${L.n} receives the PDU from the layer above and wraps it.`
              : `On the way up, each layer reads and removes its own header, then hands the payload to the layer above (identified by EtherType, IP Protocol number, or port).`}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------- Binary converter ----------
export function BinaryWidget() {
  const [val, setVal] = useState(172);
  const bits = toBin(val).split('').map(Number);
  const weights = [128, 64, 32, 16, 8, 4, 2, 1];
  return (
    <div className="card p-4">
      <div className="label mb-2">Binary ↔ decimal (tap bits to flip)</div>
      <div className="grid grid-cols-8 gap-1.5 max-w-lg">
        {weights.map((w, i) => (
          <button key={w} onClick={() => setVal(val ^ w)} className={`rounded-lg border py-2 text-center transition ${bits[i] ? 'border-cyan-400 bg-cyan-500/20' : 'border-slate-300 dark:border-ink-600'}`}>
            <div className="text-[10px] text-slate-500">{w}</div>
            <div className={`text-xl font-mono font-bold ${bits[i] ? 'text-cyan-500' : 'text-slate-400'}`}>{bits[i]}</div>
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="text-sm">Decimal: <input type="number" min={0} max={255} value={val} onChange={(e) => setVal(Math.max(0, Math.min(255, +e.target.value || 0)))} className="ml-1 w-20 rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1 font-mono" /></label>
        <span className="font-mono text-sm">= {weights.filter((_, i) => bits[i]).join(' + ') || '0'} = <b className="text-cyan-500">{val}</b></span>
      </div>
    </div>
  );
}

// ---------- Subnet calculator ----------
export function SubnetCalc() {
  const [ip, setIp] = useState('192.168.10.77');
  const [len, setLen] = useState(26);
  const valid = isIp(ip);
  const s = valid ? subnet(ip, len) : null;
  const bin = valid ? ipToBin(ip).replace(/\./g, '') : '';
  return (
    <div className="card p-4">
      <div className="label mb-2">Subnet calculator</div>
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-sm">IPv4 address<br /><input value={ip} onChange={(e) => setIp(e.target.value.trim())} className={`mt-1 w-44 rounded border bg-transparent px-2 py-1 font-mono ${valid ? 'border-slate-300 dark:border-ink-600' : 'border-rose-500'}`} /></label>
        <label className="text-sm flex-1 min-w-[200px]">Prefix length: <b className="font-mono text-cyan-500">/{len}</b> ({intToIp(lenToMask(len))})<br /><input type="range" min={0} max={32} value={len} onChange={(e) => setLen(+e.target.value)} className="w-full mt-2 accent-cyan-500" /></label>
      </div>
      {s && (
        <>
          <div className="mt-4 font-mono text-[12px] overflow-x-auto">
            <div className="flex">
              {bin.split('').map((b, i) => (
                <span key={i} className={`w-[14px] text-center ${i < len ? 'text-cyan-500 bg-cyan-500/10' : 'text-amber-500 bg-amber-500/10'} ${i % 8 === 7 && i < 31 ? 'mr-1.5' : ''}`}>{b}</span>
              ))}
            </div>
            <div className="text-[11px] mt-1 text-slate-500"><span className="text-cyan-500">■ network bits ({len})</span>  <span className="text-amber-500">■ host bits ({32 - len})</span></div>
          </div>
          <div className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
            {[
              ['Network address', s.network], ['Broadcast address', s.broadcast], ['First usable host', s.first], ['Last usable host', s.last],
              ['Usable hosts', `${s.hosts.toLocaleString()}  (2^${32 - len}${len < 31 ? ' − 2' : ''})`], ['Subnet mask', s.mask], ['Wildcard mask', s.wildcard],
              ['Block size (interesting octet)', len === 0 ? '256 (octet 1)' : `${256 - +s.mask.split('.')[Math.min(3, Math.floor((len - 1) / 8))]} (octet ${Math.min(3, Math.floor((len - 1) / 8)) + 1})`],
              ['Address class (historic)', s.cls], ['Type', s.priv],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-slate-200 dark:border-ink-700 py-1"><span className="text-slate-500">{k}</span><span className="font-mono text-slate-900 dark:text-white">{v}</span></div>
            ))}
          </div>
          {len >= 31 && <div className="mt-2 text-xs text-amber-500">{len === 31 ? '/31: RFC 3021 point-to-point link — both addresses usable, no broadcast.' : '/32: a single host route (e.g. a loopback).'}</div>}
        </>
      )}
    </div>
  );
}

// ---------- Subnet practice generator ----------
type PType = 'network' | 'broadcast' | 'hosts' | 'last' | 'mask';
function rnd(n: number) { return Math.floor(Math.random() * n); }
function makeProblem(level: number): { ip: string; len: number; type: PType } {
  const types: PType[] = ['network', 'broadcast', 'hosts', 'last', 'mask'];
  const len = level === 1 ? [24, 25, 26, 27, 28][rnd(5)] : level === 2 ? 17 + rnd(14) : 9 + rnd(22);
  const ip = level === 1 ? `192.168.${rnd(256)}.${1 + rnd(254)}` : level === 2 ? `172.${16 + rnd(16)}.${rnd(256)}.${1 + rnd(254)}` : `10.${rnd(256)}.${rnd(256)}.${1 + rnd(254)}`;
  return { ip, len, type: types[rnd(types.length)] };
}

export function SubnetPractice() {
  const [level, setLevel] = useState(1);
  const [p, setP] = useState(() => makeProblem(1));
  const [ans, setAns] = useState('');
  const [res, setRes] = useState<null | boolean>(null);
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState({ r: 0, t: 0 });
  const s = subnet(p.ip, p.len);
  const expected = p.type === 'network' ? s.network : p.type === 'broadcast' ? s.broadcast : p.type === 'hosts' ? String(s.hosts) : p.type === 'last' ? s.last : s.mask;
  const qtext = {
    network: `What is the network (subnet) address of ${p.ip}/${p.len}?`,
    broadcast: `What is the broadcast address of the subnet containing ${p.ip}/${p.len}?`,
    hosts: `How many usable host addresses are in a /${p.len} subnet?`,
    last: `What is the last usable host address in the subnet of ${p.ip}/${p.len}?`,
    mask: `Write /${p.len} as a dotted-decimal subnet mask.`,
  }[p.type];
  const octet = Math.min(3, Math.floor((p.len - 1) / 8));
  const maskOct = +s.mask.split('.')[octet];
  const block = 256 - maskOct;
  const hint = p.type === 'hosts' ? `Host bits = 32 − ${p.len} = ${32 - p.len}. Usable = 2^${32 - p.len} − 2.`
    : p.type === 'mask' ? `Write ${p.len} ones then zeros. Full octets of ones are 255; the partial octet with ${p.len % 8 || 8} ones = ${maskOct}.`
      : `The "interesting" octet is octet ${octet + 1} (mask ${maskOct}). Block size = 256 − ${maskOct} = ${block}. Find the multiple of ${block} at or below ${p.ip.split('.')[octet]}.`;
  const check = () => {
    const ok = ans.trim() === expected;
    setRes(ok);
    setStreak((x) => ({ r: x.r + (ok ? 1 : 0), t: x.t + 1 }));
  };
  const next = (lv = level) => { setP(makeProblem(lv)); setAns(''); setRes(null); setShowHint(false); };
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="label">Subnetting practice (unlimited, randomly generated)</span>
        <div className="ml-auto flex gap-1">
          {[1, 2, 3].map((l) => <button key={l} onClick={() => { setLevel(l); next(l); }} className={`chip px-2 py-1 ${level === l ? 'bg-cyan-500 text-ink-950' : 'bg-slate-200 dark:bg-ink-700'}`}>{['', 'Level 1 · /24–/28', 'Level 2 · Class B', 'Level 3 · any'][l]}</button>)}
        </div>
      </div>
      <div className="text-[15px] font-medium text-slate-900 dark:text-white">{qtext}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={ans} onChange={(e) => setAns(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && check()} placeholder="your answer" className="w-48 rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1.5 font-mono" />
        <button className="btn-primary" onClick={check}>Check</button>
        <button className="btn-ghost" onClick={() => setShowHint(true)}>Hint</button>
        <button className="btn-ghost" onClick={() => next()}>Next ▸</button>
        <span className="text-xs text-slate-500 self-center ml-auto">Session: {streak.r}/{streak.t} correct</span>
      </div>
      {showHint && <div className="mt-2 text-[13px] text-amber-600 dark:text-amber-300">Hint: {hint}</div>}
      {res !== null && (
        <div className={`mt-3 rounded-lg border px-3 py-2 text-[13px] ${res ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-rose-500/50 bg-rose-500/10'}`}>
          <b>{res ? 'Correct!' : `Not quite. Answer: ${expected}`}</b>
          <div className="mt-1 font-mono text-[12px] leading-relaxed">
            {p.ip}/{p.len} → mask {s.mask}, block size {block} in octet {octet + 1}<br />
            network {s.network} · first {s.first} · last {s.last} · broadcast {s.broadcast} · {s.hosts} usable hosts
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- VLSM planner ----------
export function VlsmWidget() {
  const [base, setBase] = useState('192.168.1.0/24');
  const [reqs, setReqs] = useState('Sales:100, Engineering:50, Guests:25, Mgmt:10, WAN-1:2, WAN-2:2');
  const plan = useMemo(() => {
    const m = /^(\d+\.\d+\.\d+\.\d+)\/(\d+)$/.exec(base.trim());
    if (!m || !isIp(m[1])) return { err: 'Base must look like 192.168.1.0/24' };
    const blen = +m[2];
    const items = reqs.split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const [n, h] = x.split(':'); return { n: n.trim(), h: +h }; });
    if (items.some((x) => !x.h || x.h < 1)) return { err: 'Each requirement must be Name:hosts' };
    items.sort((a, b) => b.h - a.h);
    let cur = ipToInt(subnet(m[1], blen).network);
    const end = cur + 2 ** (32 - blen);
    const out: { n: string; h: number; len: number; net: string; range: string; bc: string; waste: number }[] = [];
    for (const it of items) {
      let hb = 2; while (2 ** hb - 2 < it.h) hb++;
      const len = 32 - hb;
      const size = 2 ** hb;
      if (cur % size) cur = Math.ceil(cur / size) * size;
      if (cur + size > end) return { err: `Not enough space for ${it.n} (needs /${len}).` };
      const s = subnet(intToIp(cur), len);
      out.push({ n: it.n, h: it.h, len, net: s.network, range: `${s.first} – ${s.last}`, bc: s.broadcast, waste: s.hosts - it.h });
      cur += size;
    }
    return { out, free: `${intToIp(cur)} onward (${end - cur} addresses left)` };
  }, [base, reqs]);
  return (
    <div className="card p-4">
      <div className="label mb-2">VLSM planner — largest requirement first</div>
      <div className="grid sm:grid-cols-[200px_1fr] gap-2">
        <input value={base} onChange={(e) => setBase(e.target.value)} className="rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1 font-mono text-sm" />
        <input value={reqs} onChange={(e) => setReqs(e.target.value)} className="rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1 font-mono text-sm" />
      </div>
      {'err' in plan ? <div className="mt-2 text-rose-500 text-sm">{plan.err}</div> : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-[12.5px] font-mono">
            <thead><tr className="text-left text-slate-500"><th className="py-1">Subnet</th><th>Hosts</th><th>Prefix</th><th>Network</th><th>Usable range</th><th>Broadcast</th><th>Unused</th></tr></thead>
            <tbody>{plan.out!.map((r) => <tr key={r.n} className="border-t border-slate-200 dark:border-ink-700"><td className="py-1 font-sans font-medium">{r.n}</td><td>{r.h}</td><td className="text-cyan-500">/{r.len}</td><td>{r.net}</td><td>{r.range}</td><td>{r.bc}</td><td>{r.waste}</td></tr>)}</tbody>
          </table>
          <div className="text-xs text-slate-500 mt-2">Free space: {plan.free}. Allocating largest first keeps every block aligned on its own boundary.</div>
        </div>
      )}
    </div>
  );
}

// ---------- Wildcard widget ----------
export function WildcardWidget() {
  const [net, setNet] = useState('10.20.0.0');
  const [len, setLen] = useState(22);
  const wc = wildcardOf(len);
  const s = isIp(net) ? subnet(net, len) : null;
  return (
    <div className="card p-4">
      <div className="label mb-2">Wildcard mask explorer</div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Network<br /><input value={net} onChange={(e) => setNet(e.target.value)} className="mt-1 w-36 rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1 font-mono" /></label>
        <label className="text-sm flex-1 min-w-[180px]">/{len}<br /><input type="range" min={8} max={32} value={len} onChange={(e) => setLen(+e.target.value)} className="w-full accent-cyan-500" /></label>
      </div>
      {s && (
        <div className="mt-3 font-mono text-[13px] space-y-1">
          <div>mask      {s.mask.padEnd(16)} {ipToBin(s.mask)}</div>
          <div className="text-cyan-500">wildcard  {wc.padEnd(16)} {ipToBin(wc)}</div>
          <div className="text-[12px] font-sans text-slate-600 dark:text-slate-400 mt-2">Wildcard = 255.255.255.255 − mask. A <b>0</b> bit means "must match", a <b>1</b> bit means "don't care". Matches {s.network} – {s.broadcast}.</div>
          <div className="text-[12px] mt-1">ACL: <span className="text-cyan-500">access-list 10 permit {s.network} {wc}</span></div>
          <div className="text-[12px]">OSPF: <span className="text-cyan-500">network {s.network} {wc} area 0</span></div>
        </div>
      )}
    </div>
  );
}

// ---------- IPv6 / EUI-64 widget ----------
export function Ipv6Widget() {
  const [addr, setAddr] = useState('2001:0db8:00a0:0000:0000:0000:0000:0010');
  const [mac, setMac] = useState('00:1A:2B:3C:4D:5E');
  const [prefix, setPrefix] = useState('2001:db8:acad:1::');
  const exp = expandV6(addr.trim());
  const macHex = mac.replace(/[^0-9a-fA-F]/g, '').toLowerCase();
  let eui = '';
  let steps: string[] = [];
  if (macHex.length === 12) {
    const a = macHex.slice(0, 6), b = macHex.slice(6);
    const first = parseInt(a.slice(0, 2), 16);
    const flipped = (first ^ 0x02).toString(16).padStart(2, '0');
    const iid = flipped + a.slice(2) + 'fffe' + b;
    steps = [
      `1. Split the MAC in half: ${a} | ${b}`,
      `2. Insert FFFE in the middle: ${a}fffe${b}`,
      `3. Flip the 7th bit (U/L bit) of the first byte: ${a.slice(0, 2)} (${toBin(first)}) → ${flipped} (${toBin(first ^ 2)})`,
      `4. Interface ID = ${iid.match(/.{4}/g)!.join(':')}`,
    ];
    const pe = expandV6(prefix.trim().replace(/::$/, '::0'));
    if (pe) eui = compressV6([...pe.slice(0, 4), ...iid.match(/.{4}/g)!]);
  }
  return (
    <div className="card p-4 space-y-4">
      <div>
        <div className="label mb-2">IPv6 address shortening</div>
        <input value={addr} onChange={(e) => setAddr(e.target.value)} className="w-full rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1 font-mono text-sm" />
        {exp ? (
          <div className="mt-2 font-mono text-[13px] space-y-0.5">
            <div>Full:       {exp.join(':')}</div>
            <div className="text-cyan-500">Compressed: {compressV6(exp)}</div>
            <div className="text-[12px] font-sans text-slate-500">Rule 1: drop leading zeros in each hextet. Rule 2: replace ONE longest run of all-zero hextets with "::" (only once per address).</div>
          </div>
        ) : <div className="text-rose-500 text-sm mt-1">Not a valid IPv6 address</div>}
      </div>
      <div>
        <div className="label mb-2">Modified EUI-64 builder</div>
        <div className="flex flex-wrap gap-2">
          <label className="text-sm">Prefix (/64)<br /><input value={prefix} onChange={(e) => setPrefix(e.target.value)} className="mt-1 w-48 rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1 font-mono text-sm" /></label>
          <label className="text-sm">MAC address<br /><input value={mac} onChange={(e) => setMac(e.target.value)} className="mt-1 w-44 rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-1 font-mono text-sm" /></label>
        </div>
        <div className="mt-2 font-mono text-[12.5px] space-y-0.5">{steps.map((s) => <div key={s}>{s}</div>)}</div>
        {eui && <div className="mt-1 font-mono text-[13px] text-cyan-500">Address: {eui}/64</div>}
      </div>
    </div>
  );
}

// ---------- 2.4 GHz channel widget ----------
export function RfWidget() {
  const [chans, setChans] = useState<number[]>([1, 6, 11]);
  const toggleC = (c: number) => setChans((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]));
  const overlaps = chans.flatMap((a) => chans.filter((b) => b > a && Math.abs(a - b) < 5).map((b) => `${a}↔${b}`));
  const W = 600, H = 150, x = (c: number) => 30 + (c - 1) * 40;
  const colors = ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24', '#fb7185', '#60a5fa'];
  return (
    <div className="card p-4">
      <div className="label mb-2">2.4 GHz channel overlap (each channel is ~22 MHz wide, centres 5 MHz apart)</div>
      <div className="flex flex-wrap gap-1 mb-2">
        {Array.from({ length: 13 }, (_, i) => i + 1).map((c) => (
          <button key={c} onClick={() => toggleC(c)} className={`chip px-2 py-1 ${chans.includes(c) ? 'bg-cyan-500 text-ink-950' : 'bg-slate-200 dark:bg-ink-700'}`}>{c}</button>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <line x1={20} y1={H - 25} x2={W - 10} y2={H - 25} stroke="#475569" />
        {Array.from({ length: 13 }, (_, i) => i + 1).map((c) => <text key={c} x={x(c)} y={H - 10} fontSize={10} fill="#94a3b8" textAnchor="middle">{c}</text>)}
        {chans.sort((a, b) => a - b).map((c, i) => (
          <path key={c} d={`M ${x(c) - 88} ${H - 25} Q ${x(c)} ${10} ${x(c) + 88} ${H - 25}`} fill={colors[i % colors.length]} fillOpacity={0.18} stroke={colors[i % colors.length]} strokeWidth={2} />
        ))}
      </svg>
      <div className={`text-sm mt-1 ${overlaps.length ? 'text-rose-500' : 'text-emerald-500'}`}>
        {overlaps.length ? `Overlapping (co-channel/adjacent interference): ${overlaps.join(', ')}` : 'No overlap — these channels can be used on neighbouring APs.'}
      </div>
      <div className="text-xs text-slate-500 mt-1">In the Americas only channels 1–11 are permitted for 2.4 GHz; 1, 6 and 11 are the only three non-overlapping choices.</div>
    </div>
  );
}

// ---------- Ethernet frame anatomy ----------
export function FrameWidget() {
  const fields = [
    { n: 'Preamble + SFD', b: '8 B', d: 'Alternating 1/0 pattern for clock sync; SFD (10101011) marks the start. Added by the PHY, not counted in frame size.' },
    { n: 'Destination MAC', b: '6 B', d: 'Who the frame is for. Switches read this first. FF:FF:FF:FF:FF:FF = broadcast.' },
    { n: 'Source MAC', b: '6 B', d: 'Who sent it. Switches LEARN this into the MAC address table.' },
    { n: '802.1Q tag', b: '4 B (optional)', d: 'Only on trunks: TPID 0x8100 + PCP (3 bits CoS) + DEI (1 bit) + VLAN ID (12 bits → 4094 usable VLANs).' },
    { n: 'EtherType', b: '2 B', d: 'Identifies the payload: 0x0800 IPv4, 0x86DD IPv6, 0x0806 ARP, 0x8100 means a VLAN tag follows.' },
    { n: 'Payload', b: '46–1500 B', d: 'The packet (e.g. IPv4). Minimum 46 B (padded); maximum 1500 B = the default MTU.' },
    { n: 'FCS', b: '4 B', d: 'CRC-32 trailer. The receiver recomputes it; a mismatch increments the CRC/input error counter and the frame is discarded.' },
  ];
  const [sel, setSel] = useState(1);
  return (
    <div className="card p-4">
      <div className="label mb-2">Ethernet II frame anatomy (tap a field)</div>
      <div className="flex flex-wrap gap-0.5">
        {fields.map((f, i) => (
          <button key={f.n} onClick={() => setSel(i)} className={`px-2 py-2 text-[11px] font-mono rounded border ${sel === i ? 'border-cyan-400 bg-cyan-500/20 text-cyan-700 dark:text-cyan-200' : 'border-slate-300 dark:border-ink-600'} ${f.n === 'Payload' ? 'flex-[3]' : 'flex-1'} min-w-[70px]`}>
            <div className="font-semibold">{f.n}</div><div className="text-slate-500">{f.b}</div>
          </button>
        ))}
      </div>
      <div className="mt-3 text-[13.5px]"><b>{fields[sel].n}:</b> {fields[sel].d}</div>
      <div className="text-xs text-slate-500 mt-1">Frame size without preamble: 64–1518 bytes (1522 with an 802.1Q tag).</div>
    </div>
  );
}

// ---------- TCP vs UDP / ports table quick quiz ----------
export function PortsWidget() {
  const ports: [string, string, string][] = [
    ['FTP data / control', '20 / 21', 'TCP'], ['SSH / SCP / SFTP', '22', 'TCP'], ['Telnet', '23', 'TCP'], ['SMTP', '25', 'TCP'], ['DNS', '53', 'UDP (queries) / TCP (zone transfers, large replies)'],
    ['DHCP server / client', '67 / 68', 'UDP'], ['TFTP', '69', 'UDP'], ['HTTP', '80', 'TCP'], ['POP3', '110', 'TCP'], ['NTP', '123', 'UDP'], ['IMAP', '143', 'TCP'],
    ['SNMP agent / traps', '161 / 162', 'UDP'], ['HTTPS', '443', 'TCP (QUIC/HTTP3 uses UDP 443)'], ['Syslog', '514', 'UDP'], ['RADIUS auth / acct', '1812 / 1813', 'UDP'], ['TACACS+', '49', 'TCP'], ['IKE (IPsec)', '500 / 4500 (NAT-T)', 'UDP'], ['RDP', '3389', 'TCP'],
  ];
  const [hide, setHide] = useState(false);
  const [q, setQ] = useState('');
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="label">Well-known ports</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="filter…" className="ml-auto w-32 rounded border border-slate-300 dark:border-ink-600 bg-transparent px-2 py-0.5 text-sm" />
        <button className="btn-ghost !py-0.5 !text-xs" onClick={() => setHide(!hide)}>{hide ? 'Show numbers' : 'Quiz me (hide numbers)'}</button>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-6 text-[13px]">
        {ports.filter((p) => p.join(' ').toLowerCase().includes(q.toLowerCase())).map(([n, p, t]) => (
          <div key={n} className="flex justify-between gap-2 border-b border-slate-200 dark:border-ink-700 py-1">
            <span>{n}</span>
            <HidePort hide={hide} text={`${p} · ${t}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
function HidePort({ hide, text }: { hide: boolean; text: string }) {
  const [rev, setRev] = useState(false);
  React.useEffect(() => setRev(false), [hide]);
  if (hide && !rev) return <button onClick={() => setRev(true)} className="text-xs text-cyan-500">reveal</button>;
  return <span className="font-mono text-right text-slate-900 dark:text-slate-200">{text}</span>;
}

export const WIDGETS: Record<string, () => JSX.Element> = {
  osi: OsiWidget, binary: BinaryWidget, subnetcalc: SubnetCalc, subnetpractice: SubnetPractice, vlsm: VlsmWidget,
  wildcard: WildcardWidget, ipv6: Ipv6Widget, rf: RfWidget, frame: FrameWidget, ports: PortsWidget,
};
