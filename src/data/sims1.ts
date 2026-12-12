import type { Sim, SimStep } from '../types';
import { BCAST, ethIp, mv, P, T } from './simkit';

// ======================= 1. PACKET JOURNEY =======================
const M = {
  PC1: '0050.7966.6801', PC2: '0050.7966.6802', R1a: '5254.00aa.0001', R1b: '5254.00aa.0002', SRV: '0c1a.2b00.0080',
};
const macT = (sw: string, rows: string[][], hl?: number[]) => T(`${sw} MAC address table`, ['VLAN', 'MAC', 'Port'], rows, hl);
const r1Rt = (hl?: number[]) => T('R1 routing table', ['Code', 'Prefix', 'Next hop / interface'], [
  ['C', '192.168.1.0/24', 'G0/0 (directly connected)'], ['L', '192.168.1.1/32', 'G0/0 (local)'],
  ['C', '172.16.50.0/24', 'G0/1 (directly connected)'], ['L', '172.16.50.1/32', 'G0/1 (local)'],
], hl);
const pcArp = T('PC1 ARP cache', ['IP address', 'MAC', 'Type'], [['192.168.1.1', M.R1a, 'dynamic'], ['192.168.1.20', M.PC2, 'dynamic']]);

const syn = (o: Partial<Parameters<typeof ethIp>[0]>) => ethIp({ smac: M.PC1, dmac: M.R1a, sip: '192.168.1.10', dip: '172.16.50.80', ttl: 128, proto: 'TCP (6)', sport: 49152, dport: 80, flags: 'SYN', ...o });

const journeyServer: SimStep[] = [
  { title: 'PC1 decides where to send', active: ['PC1'], tables: [pcArp, macT('SW1', []), macT('SW2', [])],
    text: `PC1 (192.168.1.10/24) opens «http://172.16.50.80».\n\n1. It ANDs the destination with its own mask: 172.16.50.80 is **not** in 192.168.1.0/24.\n2. So the packet must go to the **default gateway** 192.168.1.1 (R1).\n3. PC1 needs the gateway's MAC — it is already in the ARP cache (see the ARP simulation for how it got there).\n\nResult: **destination IP = the server**, but **destination MAC = R1's G0/0**.` },
  { title: 'Frame leaves PC1', active: ['PC1', 'SW1'], moves: [mv('PC1', 'SW1', P('TCP SYN', 'frame', syn({})))],
    text: 'The TCP SYN is wrapped in an IPv4 packet, then an Ethernet frame. Tap the packet to see every header field. PC1 is on an **access port**, so the frame is untagged.' },
  { title: 'SW1 learns, then floods (unknown unicast)', active: ['SW1'], tables: [pcArp, macT('SW1', [['1', M.PC1, 'Gi0/1']], [0]), macT('SW2', [])],
    moves: [mv('SW1', 'SW2', P('flood', 'broadcast', syn({}))) ],
    text: '**Learning:** SW1 records the *source* MAC (PC1) against the incoming port Gi0/1.\n\n**Forwarding:** it looks up the *destination* MAC (R1). It is not in the table yet, so this is an **unknown unicast** and SW1 **floods** it out every port in VLAN 1 except Gi0/1. The frame itself is unchanged — switches do not touch IP headers.' },
  { title: 'SW2 learns and floods', active: ['SW2'], tables: [pcArp, macT('SW1', [['1', M.PC1, 'Gi0/1']]), macT('SW2', [['1', M.PC1, 'Gi0/24']], [0])],
    moves: [mv('SW2', 'R1', P('flood', 'broadcast', syn({}))), mv('SW2', 'PC2', P('flood', 'broadcast', syn({})), { drop: true })],
    text: 'SW2 learns PC1 on **Gi0/24** (the inter-switch link) and also floods. PC2 receives a copy, sees the destination MAC is not its own, and its NIC **discards** it (✕). R1 accepts it because the destination MAC is R1\'s G0/0.' },
  { title: 'R1 routes the packet', active: ['R1'], tables: [r1Rt([2]), T('R1 ARP table', ['IP', 'MAC', 'Interface'], [['192.168.1.10', M.PC1, 'G0/0'], ['172.16.50.80', M.SRV, 'G0/1']], [1])],
    text: 'R1 is a Layer 3 device:\n\n1. It strips the Ethernet header (the frame\'s job ended at this hop).\n2. It looks up **172.16.50.80** in the routing table → longest match **172.16.50.0/24**, directly connected out **G0/1**.\n3. It **decrements TTL** 128 → 127 and recomputes the IP header checksum.\n4. It finds the server\'s MAC in its ARP table and builds a **brand-new frame**.' },
  { title: 'New frame to the server', active: ['R1', 'Server'], moves: [mv('R1', 'Server', P('TCP SYN', 'packet', syn({ smac: M.R1b, dmac: M.SRV, ttl: 127 }), ['Src MAC', 'Dst MAC', 'TTL']))],
    text: 'Compare with the first frame: **source and destination MAC changed** (R1 G0/1 → server) and **TTL dropped by 1**. Source/destination **IP addresses and TCP ports did not change** (no NAT here).' },
  { title: 'Server answers with SYN-ACK', active: ['Server'], moves: [mv('Server', 'R1', P('TCP SYN-ACK', 'reply', ethIp({ smac: M.SRV, dmac: M.R1b, sip: '172.16.50.80', dip: '192.168.1.10', ttl: 64, proto: 'TCP (6)', sport: 80, dport: 49152, flags: 'SYN, ACK' })))],
    text: 'The server replies to PC1\'s IP. PC1 is in a different subnet, so the server too sends the frame to **its** gateway (R1 G0/1). Linux servers typically start with TTL 64.' },
  { title: 'R1 routes the reply back', active: ['R1', 'SW2'], tables: [r1Rt([0])], moves: [mv('R1', 'SW2', P('TCP SYN-ACK', 'reply', ethIp({ smac: M.R1a, dmac: M.PC1, sip: '172.16.50.80', dip: '192.168.1.10', ttl: 63, proto: 'TCP (6)', sport: 80, dport: 49152, flags: 'SYN, ACK' }), ['Src MAC', 'Dst MAC', 'TTL']))],
    text: 'Lookup for 192.168.1.10 → **192.168.1.0/24** connected on G0/0. TTL 64 → 63, new frame with source R1 G0/0 and destination PC1.' },
  { title: 'SW2 forwards — no flooding this time', active: ['SW2'], tables: [macT('SW2', [['1', M.PC1, 'Gi0/24'], ['1', M.R1a, 'Gi0/1']], [1])], moves: [mv('SW2', 'SW1', P('SYN-ACK', 'reply', ethIp({ smac: M.R1a, dmac: M.PC1, sip: '172.16.50.80', dip: '192.168.1.10', ttl: 63, proto: 'TCP (6)', sport: 80, dport: 49152, flags: 'SYN, ACK' })))],
    text: 'SW2 learns R1\'s MAC on Gi0/1. The destination (PC1) **is** in its table on Gi0/24, so SW2 sends the frame **only** out Gi0/24 — a **known unicast** is forwarded, not flooded. PC2 never sees it.' },
  { title: 'SW1 delivers to PC1', active: ['SW1', 'PC1'], tables: [macT('SW1', [['1', M.PC1, 'Gi0/1'], ['1', M.R1a, 'Gi0/24']], [1]), macT('SW2', [['1', M.PC1, 'Gi0/24'], ['1', M.R1a, 'Gi0/1']])], moves: [mv('SW1', 'PC1', P('SYN-ACK', 'reply', ethIp({ smac: M.R1a, dmac: M.PC1, sip: '172.16.50.80', dip: '192.168.1.10', ttl: 63, proto: 'TCP (6)', sport: 80, dport: 49152, flags: 'SYN, ACK' })))],
    text: 'SW1 learns R1\'s MAC on Gi0/24 and forwards to Gi0/1. PC1 completes the handshake with an ACK and the HTTP request follows the same path.' },
  { title: 'What changed and what stayed the same', active: [],
    text: '| Field | Per hop? |\n|---|---|\n| Source / destination **MAC** | Rewritten by **every router** (Layer 2 is local to one link) |\n| Source / destination **IP** | Unchanged end-to-end (unless NAT) |\n| **TTL** | −1 at every router |\n| TCP/UDP **ports** | Unchanged (unless PAT) |\n| **802.1Q tag** | Added/removed only on trunks |\n\nSwitch MAC entries age out after **300 seconds** of silence by default.' },
];

const journeyPc2: SimStep[] = [
  { title: 'Same subnet: deliver directly', active: ['PC1'], tables: [pcArp, macT('SW1', []), macT('SW2', [])],
    text: 'PC1 pings 192.168.1.20. ANDing with /24 shows PC2 is in the **same subnet**, so **no router is involved**: the destination MAC is PC2\'s own MAC (from the ARP cache).' },
  { title: 'ICMP echo request leaves PC1', active: ['PC1', 'SW1'], moves: [mv('PC1', 'SW1', P('ICMP echo', 'frame', ethIp({ smac: M.PC1, dmac: M.PC2, sip: '192.168.1.10', dip: '192.168.1.20', ttl: 128, proto: 'ICMP (1)', extra: [['ICMP type', '8 (echo request)']] })))],
    text: 'ICMP has no ports; it is identified by the IP Protocol field value 1.' },
  { title: 'SW1 learns PC1 and floods', active: ['SW1'], tables: [macT('SW1', [['1', M.PC1, 'Gi0/1']], [0]), macT('SW2', [])], moves: [mv('SW1', 'SW2', P('flood', 'broadcast', ethIp({ smac: M.PC1, dmac: M.PC2, sip: '192.168.1.10', dip: '192.168.1.20', ttl: 128, proto: 'ICMP (1)' })))],
    text: 'PC2\'s MAC is unknown to SW1 → flood.' },
  { title: 'SW2 floods; PC2 accepts, R1 discards', active: ['SW2'], tables: [macT('SW1', [['1', M.PC1, 'Gi0/1']]), macT('SW2', [['1', M.PC1, 'Gi0/24']], [0])],
    moves: [mv('SW2', 'PC2', P('flood', 'broadcast', ethIp({ smac: M.PC1, dmac: M.PC2, sip: '192.168.1.10', dip: '192.168.1.20', ttl: 128, proto: 'ICMP (1)' }))), mv('SW2', 'R1', P('flood', 'broadcast', ethIp({ smac: M.PC1, dmac: M.PC2 })), { drop: true })],
    text: 'R1 receives a flooded copy but the destination MAC is not R1\'s, so it is dropped at the NIC. A router only processes frames addressed to it (or broadcasts/multicasts it listens to).' },
  { title: 'PC2 replies; switches now forward precisely', active: ['PC2', 'SW2'], tables: [macT('SW2', [['1', M.PC1, 'Gi0/24'], ['1', M.PC2, 'Gi0/2']], [1])],
    moves: [mv('PC2', 'SW2', P('ICMP reply', 'reply', ethIp({ smac: M.PC2, dmac: M.PC1, sip: '192.168.1.20', dip: '192.168.1.10', ttl: 128, proto: 'ICMP (1)', extra: [['ICMP type', '0 (echo reply)']] })))],
    text: 'SW2 learns PC2 on Gi0/2. PC1 is already known on Gi0/24.' },
  { title: 'Reply reaches PC1', active: ['SW1', 'PC1'], tables: [macT('SW1', [['1', M.PC1, 'Gi0/1'], ['1', M.PC2, 'Gi0/24']], [1]), macT('SW2', [['1', M.PC1, 'Gi0/24'], ['1', M.PC2, 'Gi0/2']])],
    moves: [mv('SW2', 'SW1', P('ICMP reply', 'reply', ethIp({ smac: M.PC2, dmac: M.PC1, sip: '192.168.1.20', dip: '192.168.1.10', ttl: 128, proto: 'ICMP (1)' }))), ],
    text: 'Known unicast → forwarded only toward PC1. Note **TTL stayed 128** the whole way: switches never decrement TTL because they never look at the IP header.' },
  { title: 'Delivered', active: ['PC1'], moves: [mv('SW1', 'PC1', P('ICMP reply', 'reply', ethIp({ smac: M.PC2, dmac: M.PC1, sip: '192.168.1.20', dip: '192.168.1.10', ttl: 128, proto: 'ICMP (1)' })))],
    text: '«Reply from 192.168.1.20: bytes=32 time<1ms TTL=128». The TTL in the reply tells you something: 128 = no routers crossed (Windows default).' },
];

const journeyNoRoute: SimStep[] = [
  { title: 'PC1 pings 8.8.8.8', active: ['PC1'], text: '8.8.8.8 is not local → send to the default gateway R1 (as before). Switches forward it exactly like the previous scenario.' },
  { title: 'Frame to R1', active: ['PC1', 'SW1', 'SW2', 'R1'], moves: [mv('PC1', 'SW1', P('ICMP echo', 'frame', ethIp({ smac: M.PC1, dmac: M.R1a, sip: '192.168.1.10', dip: '8.8.8.8', ttl: 128, proto: 'ICMP (1)' })))], text: '(Switch learning/forwarding is identical to scenario 1, so it is condensed here.)' },
  { title: 'Through SW1 and SW2', moves: [mv('SW1', 'SW2', P('ICMP echo', 'frame', ethIp({ smac: M.PC1, dmac: M.R1a, sip: '192.168.1.10', dip: '8.8.8.8', ttl: 128, proto: 'ICMP (1)' })))], text: 'SW1 already knows R1\'s MAC from earlier traffic, so it forwards without flooding.' },
  { title: 'Arrives at R1', moves: [mv('SW2', 'R1', P('ICMP echo', 'frame', ethIp({ smac: M.PC1, dmac: M.R1a, sip: '192.168.1.10', dip: '8.8.8.8', ttl: 128, proto: 'ICMP (1)' })))], text: 'R1 accepts the frame (destination MAC = G0/0).' },
  { title: 'Routing lookup fails', active: ['R1'], tables: [r1Rt()], text: 'R1 searches for the longest prefix matching 8.8.8.8. None of the entries match, and there is **no default route (0.0.0.0/0)** — "Gateway of last resort is not set". The packet is **dropped**.' },
  { title: 'R1 reports the problem', active: ['R1'], moves: [mv('R1', 'SW2', P('ICMP unreachable', 'error', ethIp({ smac: M.R1a, dmac: M.PC1, sip: '192.168.1.1', dip: '192.168.1.10', ttl: 255, proto: 'ICMP (1)', extra: [['ICMP type/code', '3/0 (net unreachable)']] })))],
    text: 'R1 sends an **ICMP Destination Unreachable** back to the source. On the PC this appears as «Reply from 192.168.1.1: Destination net unreachable.» Fix: add a default route on R1, e.g. «ip route 0.0.0.0 0.0.0.0 <ISP next hop>».' },
];

export const simJourney: Sim = {
  id: 'packet-journey', title: 'A packet\'s journey: PC1 → SW1 → SW2 → R1 → Server', lesson: 'f-encap',
  blurb: 'Watch MAC learning, flooding vs forwarding, routing, MAC rewrite and TTL decrement hop by hop. Change the destination to compare.',
  objectives: ['2.4', '3.1'], w: 820, h: 400,
  nodes: [
    { id: 'PC1', label: 'PC1', kind: 'pc', x: 60, y: 160, sub: '192.168.1.10', info: { IP: '192.168.1.10/24', MAC: M.PC1, Gateway: '192.168.1.1', Port: 'SW1 Gi0/1 (VLAN 1)' } },
    { id: 'SW1', label: 'SW1', kind: 'switch', x: 220, y: 160, info: { Role: 'Layer 2 access switch', 'MAC aging': '300 s', 'Looks at': 'Ethernet header only' } },
    { id: 'SW2', label: 'SW2', kind: 'switch', x: 400, y: 160, info: { Role: 'Layer 2 switch', 'Looks at': 'Ethernet header only' } },
    { id: 'R1', label: 'R1', kind: 'router', x: 580, y: 160, sub: 'G0/0 .1 | G0/1 .1', info: { 'G0/0': '192.168.1.1/24 — ' + M.R1a, 'G0/1': '172.16.50.1/24 — ' + M.R1b, 'Default route': 'none' } },
    { id: 'Server', label: 'Server', kind: 'server', x: 750, y: 160, sub: '172.16.50.80', info: { IP: '172.16.50.80/24', MAC: M.SRV, Gateway: '172.16.50.1', Service: 'HTTP (TCP 80)' } },
    { id: 'PC2', label: 'PC2', kind: 'pc', x: 400, y: 320, sub: '192.168.1.20', info: { IP: '192.168.1.20/24', MAC: M.PC2, Port: 'SW2 Gi0/2' } },
  ],
  links: [
    { id: 'a', a: 'PC1', b: 'SW1', bPort: 'Gi0/1' },
    { id: 'b', a: 'SW1', b: 'SW2', aPort: 'Gi0/24', bPort: 'Gi0/24' },
    { id: 'c', a: 'SW2', b: 'R1', aPort: 'Gi0/1', bPort: 'G0/0' },
    { id: 'd', a: 'R1', b: 'Server', aPort: 'G0/1' },
    { id: 'e', a: 'SW2', b: 'PC2', aPort: 'Gi0/2' },
  ],
  variants: [
    { id: 'srv', label: 'Destination: Server (routed)', steps: journeyServer },
    { id: 'pc2', label: 'Destination: PC2 (same subnet)', steps: journeyPc2 },
    { id: 'nr', label: 'Destination: 8.8.8.8 (no route)', steps: journeyNoRoute },
  ],
};

// ======================= 2. ARP =======================
const A = { PC1: '0050.7966.6801', PC2: '0050.7966.6802', PC3: '0050.7966.6803', PC4: '0050.7966.6804', R1: '5254.00aa.0001' };
const arpReq = (tip: string) => P('ARP request', 'broadcast', [
  ['Dst MAC', BCAST + ' (broadcast)'], ['Src MAC', A.PC1], ['EtherType', '0x0806 (ARP)'], ['Opcode', '1 (request)'],
  ['Sender MAC', A.PC1], ['Sender IP', '192.168.1.10'], ['Target MAC', '0000.0000.0000 (unknown)'], ['Target IP', tip],
]);
const arpRep = (smac: string, sip: string) => P('ARP reply', 'reply', [
  ['Dst MAC', A.PC1 + ' (unicast)'], ['Src MAC', smac], ['EtherType', '0x0806 (ARP)'], ['Opcode', '2 (reply)'],
  ['Sender MAC', smac], ['Sender IP', sip], ['Target MAC', A.PC1], ['Target IP', '192.168.1.10'],
]);
const arpCache = (rows: string[][], hl?: number[]) => T('PC1 ARP cache', ['IP address', 'MAC', 'Type'], rows, hl);

function arpSteps(tip: string, owner: 'PC2' | 'R1'): SimStep[] {
  const omac = owner === 'PC2' ? A.PC2 : A.R1;
  const remote = owner === 'R1';
  return [
    { title: '1. Check the ARP cache', active: ['PC1'], tables: [arpCache([]), macT('SW1', []), macT('SW2', [])],
      text: remote
        ? 'PC1 wants to reach **8.8.8.8**. It is not in 192.168.1.0/24, so PC1 needs the MAC of its **default gateway 192.168.1.1**, not of 8.8.8.8 — you never ARP for a remote IP. The ARP cache («arp -a») is empty.'
        : 'PC1 wants to ping **192.168.1.20** (same subnet). It needs PC2\'s MAC to build the frame. «arp -a» shows an empty cache, so the ping waits while ARP runs (this is why the first Cisco ping often shows «.!!!!»).' },
    { title: '2. ARP request is broadcast', active: ['PC1', 'SW1'], moves: [mv('PC1', 'SW1', arpReq(tip))],
      text: `"Who has ${tip}? Tell 192.168.1.10." The frame is sent to the broadcast MAC FFFF.FFFF.FFFF with EtherType 0x0806. Tap it to inspect.` },
    { title: '3. SW1 learns PC1 and floods the broadcast', active: ['SW1'], tables: [arpCache([]), macT('SW1', [['1', A.PC1, 'Gi0/1']], [0]), macT('SW2', [])],
      moves: [mv('SW1', 'PC3', arpReq(tip)), mv('SW1', 'SW2', arpReq(tip))],
      text: 'Broadcasts are **always flooded** out every port in the VLAN except the one they arrived on. SW1 still learns the source MAC.' },
    { title: '4. PC3 ignores it; SW2 floods it too', active: ['PC3', 'SW2'], tables: [arpCache([]), macT('SW1', [['1', A.PC1, 'Gi0/1']]), macT('SW2', [['1', A.PC1, 'Gi0/24']], [0])],
      moves: [mv('SW2', 'PC2', arpReq(tip)), mv('SW2', 'PC4', arpReq(tip)), mv('SW2', 'R1', arpReq(tip))],
      text: 'PC3 processes the broadcast but the Target IP is not its own, so it silently drops it. SW2 learns PC1 on Gi0/24 and floods out every other port. **Every device in the VLAN (broadcast domain) receives it.**' },
    { title: `5. ${owner} recognises its IP and replies`, active: [owner], tables: [arpCache([]), macT('SW2', [['1', A.PC1, 'Gi0/24'], ['1', omac, owner === 'PC2' ? 'Gi0/2' : 'Gi0/1']], [1])],
      moves: [mv(owner, 'SW2', arpRep(omac, tip))],
      text: `${owner} owns ${tip}. It first **adds PC1 to its own ARP cache** (it just learned PC1's IP and MAC from the request), then sends a **unicast** ARP reply straight to PC1's MAC. The others (PC2/PC4/R1 as applicable) drop the request.` },
    { title: '6. Reply is forwarded, not flooded', active: ['SW2', 'SW1'], tables: [macT('SW1', [['1', A.PC1, 'Gi0/1'], ['1', omac, 'Gi0/24']], [1]), macT('SW2', [['1', A.PC1, 'Gi0/24'], ['1', omac, owner === 'PC2' ? 'Gi0/2' : 'Gi0/1']])],
      moves: [mv('SW2', 'SW1', arpRep(omac, tip))],
      text: 'Both switches already know where PC1 is, so the unicast reply follows one path only. Both also learn the replier\'s MAC.' },
    { title: '7. PC1 updates its ARP cache', active: ['PC1'], tables: [arpCache([[tip, omac, 'dynamic']], [0])], moves: [mv('SW1', 'PC1', arpRep(omac, tip))],
      text: `PC1 stores **${tip} → ${omac}**. Windows keeps dynamic entries for a short time (tens of seconds to minutes); Cisco IOS keeps ARP entries for 4 hours by default.` },
    { title: '8. The real traffic is now a normal unicast frame', active: ['PC1', 'SW1'], tables: [arpCache([[tip, omac, 'dynamic']])],
      moves: [mv('PC1', 'SW1', P('ICMP echo', 'frame', ethIp({ smac: A.PC1, dmac: omac, sip: '192.168.1.10', dip: remote ? '8.8.8.8' : tip, ttl: 128, proto: 'ICMP (1)' })))],
      text: remote
        ? 'The echo request is addressed to **IP 8.8.8.8** but **MAC of R1**. R1 will route it onward. This split — IP = final destination, MAC = next hop — is the key idea of routing.'
        : 'The echo request now carries PC2\'s MAC, and both switches forward it directly without flooding.' },
  ];
}

export const simArp: Sim = {
  id: 'arp', title: 'ARP: resolving an IP address to a MAC address', lesson: 'f-ipv4',
  blurb: 'Animate the ARP cache check, broadcast request, flooding, unicast reply and cache update — for a local host and for the default gateway.',
  objectives: ['1.3', '2.4'], w: 820, h: 400,
  nodes: [
    { id: 'PC1', label: 'PC1', kind: 'pc', x: 70, y: 110, sub: '192.168.1.10', info: { IP: '192.168.1.10/24', MAC: A.PC1, Gateway: '192.168.1.1' } },
    { id: 'PC3', label: 'PC3', kind: 'pc', x: 70, y: 300, sub: '192.168.1.30', info: { IP: '192.168.1.30/24', MAC: A.PC3 } },
    { id: 'SW1', label: 'SW1', kind: 'switch', x: 250, y: 200 },
    { id: 'SW2', label: 'SW2', kind: 'switch', x: 470, y: 200 },
    { id: 'PC2', label: 'PC2', kind: 'pc', x: 650, y: 330, sub: '192.168.1.20', info: { IP: '192.168.1.20/24', MAC: A.PC2 } },
    { id: 'PC4', label: 'PC4', kind: 'pc', x: 470, y: 340, sub: '192.168.1.40', info: { IP: '192.168.1.40/24', MAC: A.PC4 } },
    { id: 'R1', label: 'R1', kind: 'router', x: 650, y: 90, sub: '192.168.1.1', info: { 'G0/0': '192.168.1.1/24', MAC: A.R1 } },
  ],
  links: [
    { id: 'a', a: 'PC1', b: 'SW1', bPort: 'Gi0/1' }, { id: 'b', a: 'PC3', b: 'SW1', bPort: 'Gi0/3' },
    { id: 'c', a: 'SW1', b: 'SW2', aPort: 'Gi0/24', bPort: 'Gi0/24' },
    { id: 'd', a: 'SW2', b: 'PC2', aPort: 'Gi0/2' }, { id: 'e', a: 'SW2', b: 'PC4', aPort: 'Gi0/4' }, { id: 'f', a: 'SW2', b: 'R1', aPort: 'Gi0/1', bPort: 'G0/0' },
  ],
  variants: [
    { id: 'local', label: 'Local host (PC2)', steps: arpSteps('192.168.1.20', 'PC2') },
    { id: 'gw', label: 'Remote host (ARP for gateway)', steps: arpSteps('192.168.1.1', 'R1') },
  ],
};

// ======================= 3. VLANs & TRUNKING =======================
const V = { A: '0050.7966.0a0a', B: '0050.7966.0b0b', C: '0050.7966.0c0c', D: '0050.7966.0d0d', R1: '5254.00bb.0001' };
const tag = (vid: number | string, rest: Parameters<typeof ethIp>[0]) => ethIp({ ...rest, vlan: `802.1Q tag: TPID 0x8100, PCP 0, VID ${vid}` });
const swMac = (sw: string, rows: string[][], hl?: number[]) => T(`${sw} MAC address table`, ['VLAN', 'MAC', 'Port'], rows, hl);

const vlanSame: SimStep[] = [
  { title: 'Access ports place hosts in VLANs', active: ['SW1', 'SW2'], tables: [T('SW1 VLAN membership', ['Port', 'Mode', 'VLAN'], [['Gi0/2 (PC-A)', 'access', '10 SALES'], ['Gi0/3 (PC-B)', 'access', '20 ENG'], ['Gi0/24', 'trunk', 'all, native 1'], ['Gi0/1 (R1)', 'trunk', 'all, native 1']])],
    text: 'Each switch is split into separate **virtual LANs**. PC-A and PC-C are in **VLAN 10**; PC-B and PC-D in **VLAN 20**. The link between the switches is an **802.1Q trunk**, which carries all VLANs. Hosts have no idea VLANs exist — their frames are untagged.' },
  { title: 'PC-A sends an ARP broadcast for PC-C', active: ['PCA', 'SW1'], moves: [mv('PCA', 'SW1', P('ARP req', 'broadcast', ethIp({ smac: V.A, dmac: BCAST, etype: '0x0806 (ARP)', extra: [['Target IP', '192.168.10.13']] })))],
    text: 'PC-A (192.168.10.11) wants PC-C (192.168.10.13) — same subnet, so it ARPs. The frame arrives **untagged** on access port Gi0/2, which belongs to VLAN 10.' },
  { title: 'SW1 floods ONLY within VLAN 10', active: ['SW1'], tables: [swMac('SW1', [['10', V.A, 'Gi0/2']], [0])],
    moves: [mv('SW1', 'SW2', P('VLAN 10', 'tagged', tag(10, { smac: V.A, dmac: BCAST, etype: '0x0806 (ARP)' }), ['VLAN'])), mv('SW1', 'R1', P('VLAN 10', 'tagged', tag(10, { smac: V.A, dmac: BCAST, etype: '0x0806 (ARP)' }), ['VLAN']))],
    text: 'The broadcast is flooded only to ports that carry VLAN 10: the two trunks. **PC-B (VLAN 20) does not get a copy** — that is the broadcast-domain isolation VLANs provide.\n\nOn each trunk, SW1 inserts a **4-byte 802.1Q tag** with VID 10 between the source MAC and the EtherType, so the far end knows which VLAN the frame belongs to. (R1 receives it on sub-interface G0/0.10 and ignores it — the target IP is not R1\'s.)' },
  { title: 'SW2 reads the tag, strips it, floods in VLAN 10', active: ['SW2'], tables: [swMac('SW2', [['10', V.A, 'Gi0/24']], [0])],
    moves: [mv('SW2', 'PCC', P('ARP req', 'broadcast', ethIp({ smac: V.A, dmac: BCAST, etype: '0x0806 (ARP)', extra: [['Target IP', '192.168.10.13']] }), ['VLAN']))],
    text: 'SW2 sees VID 10, learns PC-A in VLAN 10 on Gi0/24, removes the tag and floods out its VLAN 10 access ports only. PC-D (VLAN 20) is never touched.' },
  { title: 'PC-C replies; the reply is tagged on the trunk', active: ['PCC', 'SW2'], tables: [swMac('SW2', [['10', V.A, 'Gi0/24'], ['10', V.C, 'Gi0/2']], [1])],
    moves: [mv('PCC', 'SW2', P('ARP reply', 'reply', ethIp({ smac: V.C, dmac: V.A, etype: '0x0806 (ARP)' }))), mv('SW2', 'SW1', P('VLAN 10', 'tagged', tag(10, { smac: V.C, dmac: V.A, etype: '0x0806 (ARP)' }), ['VLAN']))],
    text: 'Unicast reply: SW2 knows PC-A is reachable via Gi0/24 in VLAN 10, so it tags the frame with VID 10 and forwards it only there.' },
  { title: 'Delivered untagged to PC-A', active: ['SW1', 'PCA'], tables: [swMac('SW1', [['10', V.A, 'Gi0/2'], ['10', V.C, 'Gi0/24']], [1])],
    moves: [mv('SW1', 'PCA', P('ARP reply', 'reply', ethIp({ smac: V.C, dmac: V.A, etype: '0x0806 (ARP)' }), ['VLAN']))],
    text: 'SW1 removes the tag before sending out the access port. Note the MAC table is **per VLAN**: the VLAN column is part of the lookup key.' },
];

const vlanIso: SimStep[] = [
  { title: 'Scenario: no router between VLANs', active: [], links: { r: 'down' },
    text: 'The router link is disconnected. PC-A (VLAN 10, 192.168.10.11/24) tries to reach PC-B (VLAN 20, 192.168.20.12/24), which is plugged into **the same physical switch**.' },
  { title: 'PC-A must use its gateway', active: ['PCA'], text: '192.168.20.12 is in another subnet, so PC-A ARPs for its default gateway 192.168.10.1. Even if someone misconfigured PC-A with a /16 mask and it ARPed for PC-B directly, the result below would be the same.' },
  { title: 'The broadcast stays inside VLAN 10', active: ['SW1'], moves: [mv('PCA', 'SW1', P('ARP req', 'broadcast', ethIp({ smac: V.A, dmac: BCAST, etype: '0x0806 (ARP)', extra: [['Target IP', '192.168.10.1']] })))],
    text: 'SW1 receives it on a VLAN 10 access port.' },
  { title: 'Flooded to VLAN 10 ports only', active: ['SW1', 'SW2'], moves: [mv('SW1', 'SW2', P('VLAN 10', 'tagged', tag(10, { smac: V.A, dmac: BCAST, etype: '0x0806 (ARP)' })))],
    text: 'The only other port carrying VLAN 10 is the trunk. PC-B, 2 cm away on Gi0/3, **never receives anything**: a switch never forwards a frame from one VLAN into another.' },
  { title: 'SW2 delivers to PC-C only', active: ['SW2'], moves: [mv('SW2', 'PCC', P('ARP req', 'broadcast', ethIp({ smac: V.A, dmac: BCAST, etype: '0x0806 (ARP)' })), { drop: true })],
    text: 'PC-C is not 192.168.10.1, so it ignores the request. Nobody answers. PC-A\'s ping fails with «Request timed out» / «Destination host unreachable».' },
  { title: 'Conclusion', active: [], text: 'Different VLANs = different **broadcast domains** = different **IP subnets**. Moving traffic between them is a **Layer 3** job: a router (router-on-a-stick), or a Layer 3 switch with SVIs. See the "Inter-VLAN routing" scenario.' },
];

const vlanRoute: SimStep[] = [
  { title: 'Router-on-a-stick', active: ['R1'], tables: [T('R1 sub-interfaces', ['Interface', 'Encapsulation', 'IP'], [['G0/0.10', 'dot1Q 10', '192.168.10.1/24'], ['G0/0.20', 'dot1Q 20', '192.168.20.1/24']])],
    text: 'R1 has one physical link to SW1, configured as a trunk on the switch side. On R1 the interface is split into **sub-interfaces**, one per VLAN, each with «encapsulation dot1Q <vlan>» and the gateway IP for that VLAN.' },
  { title: 'PC-A → gateway (untagged on access port)', active: ['PCA'], moves: [mv('PCA', 'SW1', P('ICMP to PC-D', 'frame', ethIp({ smac: V.A, dmac: V.R1, sip: '192.168.10.11', dip: '192.168.20.14', ttl: 128, proto: 'ICMP (1)' })))],
    text: 'Destination 192.168.20.14 (PC-D) is remote → frame addressed to R1\'s MAC.' },
  { title: 'SW1 tags VLAN 10 toward R1', active: ['SW1'], moves: [mv('SW1', 'R1', P('VLAN 10', 'tagged', tag(10, { smac: V.A, dmac: V.R1, sip: '192.168.10.11', dip: '192.168.20.14', ttl: 128, proto: 'ICMP (1)' }), ['VLAN']))],
    text: 'The trunk to R1 carries the frame with VID 10. R1 delivers it to **G0/0.10** because of the tag.' },
  { title: 'R1 routes 10 → 20 and re-tags', active: ['R1'], tables: [T('R1 routing table', ['Code', 'Prefix', 'Interface'], [['C', '192.168.10.0/24', 'G0/0.10'], ['C', '192.168.20.0/24', 'G0/0.20']], [1])],
    moves: [mv('R1', 'SW1', P('VLAN 20', 'tagged', tag(20, { smac: V.R1, dmac: V.D, sip: '192.168.10.11', dip: '192.168.20.14', ttl: 127, proto: 'ICMP (1)' }), ['VLAN', 'Src MAC', 'Dst MAC', 'TTL']))],
    text: 'Lookup: 192.168.20.0/24 is connected on G0/0.20. R1 decrements TTL, rewrites MACs and sends the frame **back down the same cable** tagged with **VID 20**. The packet "hairpins" through the router.' },
  { title: 'SW1 forwards VLAN 20 across the trunk', active: ['SW1'], moves: [mv('SW1', 'SW2', P('VLAN 20', 'tagged', tag(20, { smac: V.R1, dmac: V.D, sip: '192.168.10.11', dip: '192.168.20.14', ttl: 127, proto: 'ICMP (1)' })))],
    text: 'Now the frame belongs to VLAN 20, so it can reach VLAN 20 ports — including PC-D on SW2.' },
  { title: 'Delivered to PC-D', active: ['SW2', 'PCD'], moves: [mv('SW2', 'PCD', P('ICMP', 'frame', ethIp({ smac: V.R1, dmac: V.D, sip: '192.168.10.11', dip: '192.168.20.14', ttl: 127, proto: 'ICMP (1)' }), ['VLAN']))],
    text: 'Tag removed on the access port. Alternative design: a **Layer 3 switch** with SVIs «interface vlan 10» / «interface vlan 20» and «ip routing» routes in hardware without the hairpin.' },
];

const vlanNative: SimStep[] = [
  { title: 'Native VLAN = untagged on the trunk', active: ['SW1', 'SW2'], tables: [T('Trunk settings', ['Switch', 'Port', 'Native VLAN'], [['SW1', 'Gi0/24', '1'], ['SW2', 'Gi0/24', '99 (mismatch!)']], [1])],
    text: 'On an 802.1Q trunk, frames in the **native VLAN** are sent **without a tag**. Any untagged frame received on a trunk is assumed to belong to the receiver\'s native VLAN. Here an engineer set SW2\'s native VLAN to 99 but left SW1 at 1.' },
  { title: 'SW1 sends a VLAN 1 frame untagged', active: ['SW1'], moves: [mv('SW1', 'SW2', P('untagged', 'frame', ethIp({ smac: '5254.0011.0001', dmac: BCAST, sip: '192.168.1.2', dip: '192.168.1.255', vlan: 'none — native VLAN 1 is sent untagged', proto: 'UDP' })))],
    text: 'SW1\'s management traffic is in VLAN 1, its native VLAN, so it leaves the trunk with **no 802.1Q tag**.' },
  { title: 'SW2 puts it in VLAN 99', active: ['SW2'], tables: [T('SW2 log', ['Message'], [['%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/24 (99), with SW1 GigabitEthernet0/24 (1).']], [0])],
    text: 'SW2 receives an untagged frame and assigns it to **its** native VLAN, 99. Traffic has silently **leaked between VLANs** 1 and 99. CDP detects the mismatch and logs a warning; STP may also block the port for those VLANs (PVID inconsistency).' },
  { title: 'Best practice', active: [], text: '- Make the native VLAN **match on both ends** of every trunk.\n- Use an **unused VLAN** (e.g. 999) as native and keep user traffic out of it — this also mitigates VLAN-hopping (double-tagging) attacks.\n- Prune the trunk with «switchport trunk allowed vlan».\n- Verify with «show interfaces trunk».' },
];

export const simVlan: Sim = {
  id: 'vlan-trunk', title: 'VLANs, 802.1Q trunking and inter-VLAN routing', lesson: 'd2-vlans',
  blurb: 'See VLAN isolation, 802.1Q tags being added and removed on trunks, native VLAN behaviour, and router-on-a-stick routing.',
  objectives: ['2.1', '2.2'], w: 820, h: 420,
  nodes: [
    { id: 'R1', label: 'R1', kind: 'router', x: 230, y: 60, sub: '.10.1 / .20.1', info: { 'G0/0.10': 'dot1Q 10 — 192.168.10.1/24', 'G0/0.20': 'dot1Q 20 — 192.168.20.1/24', MAC: V.R1 } },
    { id: 'SW1', label: 'SW1', kind: 'switch', x: 230, y: 200 },
    { id: 'SW2', label: 'SW2', kind: 'switch', x: 590, y: 200 },
    { id: 'PCA', label: 'PC-A', kind: 'pc', x: 110, y: 340, sub: 'VLAN 10 · .10.11', info: { IP: '192.168.10.11/24', VLAN: '10 (SALES)', MAC: V.A, Gateway: '192.168.10.1' } },
    { id: 'PCB', label: 'PC-B', kind: 'pc', x: 330, y: 340, sub: 'VLAN 20 · .20.12', info: { IP: '192.168.20.12/24', VLAN: '20 (ENG)', MAC: V.B, Gateway: '192.168.20.1' } },
    { id: 'PCC', label: 'PC-C', kind: 'pc', x: 500, y: 340, sub: 'VLAN 10 · .10.13', info: { IP: '192.168.10.13/24', VLAN: '10 (SALES)', MAC: V.C } },
    { id: 'PCD', label: 'PC-D', kind: 'pc', x: 700, y: 340, sub: 'VLAN 20 · .20.14', info: { IP: '192.168.20.14/24', VLAN: '20 (ENG)', MAC: V.D } },
  ],
  links: [
    { id: 'r', a: 'R1', b: 'SW1', aPort: 'G0/0', bPort: 'Gi0/1', style: 'trunk', label: 'trunk' },
    { id: 't', a: 'SW1', b: 'SW2', aPort: 'Gi0/24', bPort: 'Gi0/24', style: 'trunk', label: '802.1Q trunk' },
    { id: 'a', a: 'SW1', b: 'PCA', aPort: 'Gi0/2' }, { id: 'b', a: 'SW1', b: 'PCB', aPort: 'Gi0/3' },
    { id: 'c', a: 'SW2', b: 'PCC', aPort: 'Gi0/2' }, { id: 'd', a: 'SW2', b: 'PCD', aPort: 'Gi0/3' },
  ],
  variants: [
    { id: 'same', label: 'Same VLAN across trunk', steps: vlanSame },
    { id: 'iso', label: 'VLAN isolation (no router)', steps: vlanIso },
    { id: 'route', label: 'Inter-VLAN routing (ROAS)', steps: vlanRoute },
    { id: 'native', label: 'Native VLAN mismatch', steps: vlanNative },
  ],
};

// ======================= 4. STP =======================
const bpdu = (root: string, sender: string, cost: number, port: string, flags = '') => P('BPDU', 'control', [
  ['Dst MAC', '0100.0CCC.CCCD (PVST+ multicast)'], ['Protocol', 'Rapid PVST+ (RSTP, 802.1w)'], ['Root bridge ID', root], ['Root path cost', String(cost)],
  ['Sender bridge ID', sender], ['Sender port ID', port], ['Flags', flags || 'proposal/agreement handshake'], ['Hello', '2 s'],
]);
const B1 = '32769.0000.1111.1111', B2 = '32769.0000.2222.2222', B3 = '32769.0000.3333.3333';
const stpRoles = T('Port roles (VLAN 1)', ['Switch', 'Port', 'Role', 'State'], [
  ['SW1', 'Gi0/1', 'Designated', 'Forwarding'], ['SW1', 'Gi0/2', 'Designated', 'Forwarding'],
  ['SW2', 'Gi0/1', 'Root', 'Forwarding'], ['SW2', 'Gi0/2', 'Designated', 'Forwarding'],
  ['SW3', 'Gi0/1', 'Root', 'Forwarding'], ['SW3', 'Gi0/2', 'Alternate', 'Discarding'],
]);
const loopFrame = (n: number) => P(`bcast #${n}`, 'broadcast', ethIp({ smac: '0050.7966.0001', dmac: BCAST, etype: '0x0806 (ARP)', extra: [['Copy', `#${n} — no TTL at Layer 2, it never expires`]] }));

const stpStorm: SimStep[] = [
  { title: 'Redundant links with STP disabled', links: { L12: 'normal', L13: 'normal', L23: 'normal' }, text: 'Three switches connected in a triangle give redundancy. Imagine spanning tree is **disabled** (never do this!). PC1 sends a single ARP broadcast.' },
  { title: 'SW2 floods the broadcast both ways', active: ['SW2'], moves: [mv('PC1', 'SW2', loopFrame(1))], text: 'PC1 → SW2.' },
  { title: 'Copies go around the loop in both directions', active: ['SW2'], moves: [mv('SW2', 'SW1', loopFrame(1)), mv('SW2', 'SW3', loopFrame(2))], text: 'SW2 floods out every port except the incoming one.' },
  { title: 'Each switch floods again…', active: ['SW1', 'SW3'], moves: [mv('SW1', 'SW3', loopFrame(1)), mv('SW3', 'SW1', loopFrame(2)), mv('SW3', 'PC2', loopFrame(2)), mv('SW1', 'SW3', loopFrame(1))],
    tables: [T('SW3 MAC address table', ['VLAN', 'MAC', 'Port'], [['1', '0050.7966.0001', 'Gi0/2 → Gi0/1 → Gi0/2 … (flapping)']], [0])],
    text: 'SW1 floods copy #1 to SW3; SW3 floods copy #2 to SW1 and PC2. SW3 now sees PC1\'s MAC arriving on **two different ports** alternately → **MAC address table instability (flapping)**.' },
  { title: '…and the copies never die', active: ['SW1', 'SW2', 'SW3'], moves: [mv('SW3', 'SW2', loopFrame(1)), mv('SW1', 'SW2', loopFrame(2)), mv('SW2', 'SW1', loopFrame(3)), mv('SW2', 'SW3', loopFrame(4))],
    text: 'Ethernet frames have **no TTL**, so they loop forever and multiply every time a switch floods them. Within seconds links hit 100 % utilisation: a **broadcast storm**. Hosts receive the same frame repeatedly (duplicate frames) and the CPU of every device suffers.' },
  { title: 'The three Layer 2 loop symptoms', active: [], text: '1. **Broadcast storms** — links and CPUs saturated.\n2. **MAC table instability** — the same MAC learned on different ports.\n3. **Duplicate unicast frames** delivered to hosts.\n\nThe cure is **Spanning Tree Protocol**, which logically blocks redundant paths while keeping them ready as backups. Switch to the next scenario.' },
];

const stpConverge: SimStep[] = [
  { title: 'Every switch boots claiming to be root', badges: {}, links: { L23: 'normal' }, tables: [T('Bridge IDs', ['Switch', 'Priority', 'MAC', 'Bridge ID'], [['SW1', '32768 + VLAN 1 = 32769', '0000.1111.1111', B1], ['SW2', '32769', '0000.2222.2222', B2], ['SW3', '32769', '0000.3333.3333', B3]])],
    text: 'The **bridge ID** (BID) = priority (default 32768) + **sys-id-ext** (the VLAN number, so 32769 for VLAN 1) + the switch MAC. **Lowest BID wins** the root election. Initially each switch believes it is the root and advertises itself.' },
  { title: 'BPDUs are exchanged on every link', active: ['SW1', 'SW2', 'SW3'], moves: [mv('SW1', 'SW2', bpdu(B1, B1, 0, '128.1')), mv('SW2', 'SW1', bpdu(B2, B2, 0, '128.1')), mv('SW1', 'SW3', bpdu(B1, B1, 0, '128.2')), mv('SW3', 'SW1', bpdu(B3, B3, 0, '128.1')), mv('SW2', 'SW3', bpdu(B2, B2, 0, '128.2')), mv('SW3', 'SW2', bpdu(B3, B3, 0, '128.2'))],
    text: 'Bridge Protocol Data Units are sent every 2 seconds. Tap any BPDU: it carries the **root BID** the sender believes in, its **root path cost**, its own **BID** and **port ID**.' },
  { title: 'Step 1 — Root bridge election', badges: { SW1: 'ROOT' }, active: ['SW1'],
    text: 'Priorities tie (32769), so the **lowest MAC** decides: **SW1 (0000.1111.1111) becomes root bridge**. SW2 and SW3 stop advertising themselves and relay SW1\'s superior BPDUs. All ports on the root bridge become **designated** ports.\n\nTip: never leave root election to chance — set it with «spanning-tree vlan 1 root primary».' },
  { title: 'Step 2 — Root port on each non-root switch', active: ['SW2', 'SW3'], ports: { 'L12:SW2': 'Root', 'L13:SW3': 'Root', 'L12:SW1': 'Desg', 'L13:SW1': 'Desg' },
    moves: [mv('SW1', 'SW2', bpdu(B1, B1, 0, '128.1')), mv('SW1', 'SW3', bpdu(B1, B1, 0, '128.2'))],
    text: 'Each non-root switch picks ONE **root port**: the port with the **lowest cost path to the root**. Cost of a 1 Gbps link = 4 (short method).\n\n- SW2: via Gi0/1 = 4, via SW3 = 4 + 4 = 8 → **Gi0/1 is root port**.\n- SW3: via Gi0/1 = 4 → **Gi0/1 is root port**.\n\nTie-breakers (in order): lowest root path cost → lowest neighbour BID → lowest neighbour port ID.' },
  { title: 'Step 3 — Designated port on each segment', active: ['SW2', 'SW3'], ports: { 'L23:SW2': 'Desg' }, moves: [mv('SW2', 'SW3', bpdu(B1, B2, 4, '128.2')), mv('SW3', 'SW2', bpdu(B1, B3, 4, '128.2'))],
    text: 'Every link needs exactly one **designated port** (the side closest to the root). On the SW2–SW3 link both switches advertise cost 4 — a tie. Next tie-breaker: **lowest sender BID** → SW2 (…2222) beats SW3 (…3333). **SW2 Gi0/2 = designated**.' },
  { title: 'Step 4 — Everything else is blocked', active: ['SW3'], ports: { 'L23:SW3': 'Alt' }, links: { L23: 'blocked' }, tables: [stpRoles],
    text: 'SW3 Gi0/2 is neither root nor designated, so it becomes an **alternate port** in the **discarding** state. It still *receives* BPDUs (so it can take over instantly) but does not forward user frames. The loop is broken; the network is a loop-free tree.' },
  { title: 'User traffic follows the tree', active: ['SW2', 'SW1', 'SW3'], moves: [mv('PC1', 'SW2', P('ARP bcast', 'broadcast', ethIp({ smac: '0050.7966.0001', dmac: BCAST, etype: '0x0806 (ARP)' })))],
    text: 'PC1 sends the same broadcast as in the storm scenario.' },
  { title: 'No loop, no storm', active: ['SW1', 'SW3'], moves: [mv('SW2', 'SW1', P('ARP bcast', 'broadcast', ethIp({ smac: '0050.7966.0001', dmac: BCAST, etype: '0x0806 (ARP)' })))],
    text: 'SW2 floods out its forwarding ports. It does send to SW3 Gi0/2 too, but SW3\'s alternate port discards it — so only one copy circulates.' },
  { title: 'Delivered once', active: ['SW3', 'PC2'], moves: [mv('SW1', 'SW3', P('ARP bcast', 'broadcast', ethIp({ smac: '0050.7966.0001', dmac: BCAST, etype: '0x0806 (ARP)' }))), mv('SW3', 'PC2', P('ARP bcast', 'broadcast', ethIp({ smac: '0050.7966.0001', dmac: BCAST, etype: '0x0806 (ARP)' })))],
    text: 'Exactly one copy reaches PC2. Verify on a real switch with «show spanning-tree vlan 1».' },
];

const stpFail: SimStep[] = [
  { title: 'Converged topology', badges: { SW1: 'ROOT' }, ports: { 'L12:SW2': 'Root', 'L13:SW3': 'Root', 'L12:SW1': 'Desg', 'L13:SW1': 'Desg', 'L23:SW2': 'Desg', 'L23:SW3': 'Alt' }, links: { L23: 'blocked', L13: 'normal' }, tables: [stpRoles],
    text: 'Starting point: SW1 is root, SW3 Gi0/2 is the alternate (discarding) port.' },
  { title: 'The SW1–SW3 link fails', active: ['SW3'], links: { L13: 'down' }, ports: { 'L13:SW3': '', 'L13:SW1': '' }, tables: [T('SW3 log', ['Message'], [['%LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down'], ['%SPANTREE-... root port lost on VLAN0001']], [0, 1])],
    text: 'SW3 loses its root port. With classic 802.1D it would wait up to 50 s (max age 20 s + listening 15 s + learning 15 s).' },
  { title: 'Rapid PVST+: the alternate port takes over immediately', active: ['SW3'], links: { L23: 'normal' }, ports: { 'L23:SW3': 'Root' },
    tables: [T('Port roles (VLAN 1) after failure', ['Switch', 'Port', 'Role', 'State'], [['SW1', 'Gi0/1', 'Designated', 'Forwarding'], ['SW1', 'Gi0/2', '(down)', '—'], ['SW2', 'Gi0/1', 'Root', 'Forwarding'], ['SW2', 'Gi0/2', 'Designated', 'Forwarding'], ['SW3', 'Gi0/1', '(down)', '—'], ['SW3', 'Gi0/2', 'Root', 'Forwarding']], [5])],
    moves: [mv('SW2', 'SW3', bpdu(B1, B2, 4, '128.2', 'TC (topology change)'))],
    text: 'Because SW3 Gi0/2 was an **alternate port** (a pre-computed backup root port), RSTP moves it straight to **root port / forwarding** — typically in well under a second. A **topology change** is propagated so switches flush MAC entries learned on affected ports.' },
  { title: 'Traffic uses the new path', active: ['SW3', 'SW2', 'SW1'], moves: [mv('PC2', 'SW3', P('data', 'frame', ethIp({ smac: '0050.7966.0002', dmac: '0050.7966.0001' }))), mv('SW3', 'SW2', P('data', 'frame', ethIp({ smac: '0050.7966.0002', dmac: '0050.7966.0001' })))],
    text: 'PC2 → SW3 → SW2 → PC1. When the failed link returns, SW3 will again prefer cost 4 via Gi0/1 and Gi0/2 returns to alternate/discarding.' },
];

const stpPri: SimStep[] = [
  { title: 'Engineer makes SW2 the root', active: ['SW2'], badges: { SW1: '' }, links: { L23: 'normal', L13: 'normal' }, tables: [T('SW2 config', ['Command'], [['spanning-tree vlan 1 root primary']])],
    text: 'SW2 is the distribution switch, so the engineer wants it to be root. «spanning-tree vlan 1 root primary» lowers SW2\'s priority to **24576** (or 4096 below the current root if that is already lower). SW2\'s BID becomes 24577.0000.2222.2222.' },
  { title: 'Superior BPDUs from SW2', active: ['SW2'], badges: { SW2: 'ROOT' }, moves: [mv('SW2', 'SW1', bpdu('24577.0000.2222.2222', '24577.0000.2222.2222', 0, '128.1')), mv('SW2', 'SW3', bpdu('24577.0000.2222.2222', '24577.0000.2222.2222', 0, '128.2'))],
    text: '24577 < 32769, so SW2 now wins on priority alone — the MAC is no longer consulted.' },
  { title: 'New root ports', ports: { 'L12:SW1': 'Root', 'L23:SW3': 'Root', 'L12:SW2': 'Desg', 'L23:SW2': 'Desg' },
    text: 'SW1\'s best path to root is Gi0/1 (cost 4). SW3\'s best path is Gi0/2 (cost 4).' },
  { title: 'New blocked port', links: { L13: 'blocked' }, ports: { 'L13:SW1': 'Desg', 'L13:SW3': 'Alt' },
    tables: [T('Port roles (VLAN 1)', ['Switch', 'Port', 'Role'], [['SW2', 'Gi0/1, Gi0/2', 'Designated'], ['SW1', 'Gi0/1', 'Root'], ['SW1', 'Gi0/2', 'Designated'], ['SW3', 'Gi0/2', 'Root'], ['SW3', 'Gi0/1', 'Alternate (discarding)']], [4])],
    text: 'On the SW1–SW3 link both have cost 4; SW1\'s BID (32769.…1111) is lower than SW3\'s, so **SW1 Gi0/2 is designated** and **SW3 Gi0/1 becomes alternate**. A different link is now blocked — root placement decides which paths traffic uses.' },
];

export const simStp: Sim = {
  id: 'stp', title: 'Spanning Tree: loops, elections and failover', lesson: 'd2-stp',
  blurb: 'See a broadcast storm, then watch BPDUs elect a root bridge, root ports and designated ports, block a link and recover after a failure.',
  objectives: ['2.5'], w: 760, h: 440,
  nodes: [
    { id: 'SW1', label: 'SW1', kind: 'switch', x: 380, y: 70, sub: 'MAC 0000.1111.1111', info: { 'Bridge priority': '32768 (default)', 'Bridge ID (VLAN 1)': B1 } },
    { id: 'SW2', label: 'SW2', kind: 'switch', x: 170, y: 290, sub: 'MAC 0000.2222.2222', info: { 'Bridge ID (VLAN 1)': B2 } },
    { id: 'SW3', label: 'SW3', kind: 'switch', x: 590, y: 290, sub: 'MAC 0000.3333.3333', info: { 'Bridge ID (VLAN 1)': B3 } },
    { id: 'PC1', label: 'PC1', kind: 'pc', x: 60, y: 400 },
    { id: 'PC2', label: 'PC2', kind: 'pc', x: 700, y: 400 },
  ],
  links: [
    { id: 'L12', a: 'SW1', b: 'SW2', aPort: 'Gi0/1', bPort: 'Gi0/1' },
    { id: 'L13', a: 'SW1', b: 'SW3', aPort: 'Gi0/2', bPort: 'Gi0/1' },
    { id: 'L23', a: 'SW2', b: 'SW3', aPort: 'Gi0/2', bPort: 'Gi0/2' },
    { id: 'p1', a: 'PC1', b: 'SW2' }, { id: 'p2', a: 'SW3', b: 'PC2' },
  ],
  variants: [
    { id: 'storm', label: 'No STP: broadcast storm', steps: stpStorm },
    { id: 'conv', label: 'STP convergence', steps: stpConverge },
    { id: 'fail', label: 'Link failure recovery', steps: stpFail },
    { id: 'pri', label: 'Changing the root', steps: stpPri },
  ],
};

// ======================= 5. EtherChannel =======================
const flow = (src: string, dst: string, lane: number, from = 'SW1', to = 'SW2') =>
  mv(from, to, P(`${src}→${dst}`, 'frame', ethIp({ smac: '—', dmac: '—', sip: src, dip: dst, extra: [['Hash input', 'src-dst-ip (XOR of address bits)'], ['Member link chosen', `Gi0/${lane + 1}`]] })), { lane });
const poTable = (st: string[]) => T('SW1 show etherchannel summary', ['Group', 'Port-channel', 'Protocol', 'Ports'], [['1', st.includes('D') && st.every((x) => x === 'D') ? 'Po1(SD)' : 'Po1(SU)', 'LACP', st.map((s, i) => `Gi0/${i + 1}(${s})`).join(' ')]]);

const ecLb: SimStep[] = [
  { title: 'Four links, one logical interface', tables: [poTable(['P', 'P', 'P', 'P'])], text: 'SW1 and SW2 are connected by four 1 Gbps links bundled into **Port-channel 1**. STP sees **one** logical link, so nothing is blocked: 4 Gbps of usable capacity and instant redundancy.' },
  { title: 'Each flow is hashed onto one member link', active: ['SW1'], moves: [flow('10.1.1.11', '10.2.2.50', 0), flow('10.1.1.12', '10.2.2.50', 2), flow('10.1.1.13', '10.2.2.51', 1)],
    text: 'The switch computes a **hash** of chosen header fields (on many Catalysts the default is source/destination **MAC** or **IP**; it is set with «port-channel load-balance»). All frames of the same flow use the same link, so packets are never reordered. Different flows spread over different links.' },
  { title: 'Load balancing is per flow, not per packet', active: ['SW1'], moves: [flow('10.1.1.11', '10.2.2.50', 0), flow('10.1.1.11', '10.2.2.51', 3), flow('10.1.1.13', '10.2.2.51', 1)],
    text: 'PC1 → S1 keeps using Gi0/1. A single large flow can never exceed **one** member\'s speed (1 Gbps). With unlucky hashing, some links carry more than others — choose hash inputs that vary in your traffic.' },
];

const ecFail: SimStep[] = [
  { title: 'Bundle up, traffic spread', tables: [poTable(['P', 'P', 'P', 'P'])], moves: [flow('10.1.1.11', '10.2.2.50', 0), flow('10.1.1.12', '10.2.2.50', 1), flow('10.1.1.13', '10.2.2.51', 2)], text: 'Three flows on three different member links.' },
  { title: 'Gi0/2 is unplugged', active: ['SW1'], lanes: { po: { 1: 'down' } }, tables: [poTable(['P', 'D', 'P', 'P'])], text: '«%LINK-3-UPDOWN: Interface GigabitEthernet0/2, changed state to down». The member shows **(D)** but **Po1 stays up (SU)** — the logical interface, its STP state and its MAC/route entries do not change.' },
  { title: 'Flows are re-hashed over the remaining links', active: ['SW1'], moves: [flow('10.1.1.11', '10.2.2.50', 0), flow('10.1.1.12', '10.2.2.50', 3), flow('10.1.1.13', '10.2.2.51', 2)],
    text: 'Only the flow that used Gi0/2 moves (to Gi0/4). No STP reconvergence, no routing change, typically sub-second. Capacity drops to 3 Gbps.' },
  { title: 'Link restored', lanes: { po: { 1: 'normal' } }, tables: [poTable(['P', 'P', 'P', 'P'])], text: 'When Gi0/2 returns, LACP re-adds it to the bundle and the hash distributes flows over 4 links again.' },
];

const ecNo: SimStep[] = [
  { title: 'Four separate links, no EtherChannel', lanes: { po: { 1: 'blocked', 2: 'blocked', 3: 'blocked' } }, tables: [T('SW2 spanning-tree (VLAN 1)', ['Port', 'Role', 'State'], [['Gi0/1', 'Root', 'FWD'], ['Gi0/2', 'Alternate', 'BLK'], ['Gi0/3', 'Alternate', 'BLK'], ['Gi0/4', 'Alternate', 'BLK']], [1, 2, 3])],
    text: 'Without bundling, four parallel links form loops. STP keeps **one** forwarding and blocks the other three (dashed red): you paid for 4 Gbps but can use 1 Gbps.' },
  { title: 'All traffic on one link', moves: [flow('10.1.1.11', '10.2.2.50', 0), flow('10.1.1.12', '10.2.2.50', 0), flow('10.1.1.13', '10.2.2.51', 0)], text: 'Every flow crosses Gi0/1. EtherChannel solves this by making the four links look like one to STP.' },
];

const ecLacp: SimStep[] = [
  { title: 'Configuration', lanes: { po: { 0: 'down', 1: 'down', 2: 'down', 3: 'down' } }, tables: [T('Modes', ['SW1', 'SW2', 'Result'], [['active', 'active', 'Bundle (both initiate)'], ['active', 'passive', 'Bundle'], ['passive', 'passive', 'NO bundle (nobody initiates)'], ['on', 'on', 'Bundle without LACP (no checks)'], ['on', 'active', 'NO bundle']], [1])],
    text: 'SW1: «channel-group 1 mode active». SW2: «channel-group 1 mode passive». **LACP (IEEE 802.3ad / 802.1AX)** negotiates the bundle. PAgP is the Cisco-proprietary alternative (desirable/auto).' },
  { title: 'SW1 (active) sends LACPDUs', active: ['SW1'], moves: [0, 1, 2, 3].map((l) => mv('SW1', 'SW2', P('LACPDU', 'control', [['Dst MAC', '0180.C200.0002 (Slow Protocols)'], ['Actor system', '32768, SW1 MAC'], ['Actor key', '1 (Po1)'], ['Actor state', 'Active, Aggregatable'], ['Interval', 'slow (30 s) by default']]), { lane: l })),
    text: 'An **active** port initiates LACP negotiation. A **passive** port only responds.' },
  { title: 'SW2 (passive) responds', active: ['SW2'], moves: [0, 1, 2, 3].map((l) => mv('SW2', 'SW1', P('LACPDU', 'control', [['Actor system', '32768, SW2 MAC'], ['Partner system', 'SW1'], ['Actor state', 'Passive, Aggregatable, In-sync']]), { lane: l })),
    text: 'Both sides check that member ports agree on **speed, duplex, access VLAN or trunk mode, allowed VLANs and native VLAN**. Any mismatch → the port is suspended (s) or stand-alone (I).' },
  { title: 'Bundle formed', lanes: { po: { 0: 'normal', 1: 'normal', 2: 'normal', 3: 'normal' } }, tables: [poTable(['P', 'P', 'P', 'P'])], text: 'All four members show **(P)** = bundled. Verify with «show etherchannel summary» and «show lacp neighbor».' },
];

export const simEtherchannel: Sim = {
  id: 'etherchannel', title: 'EtherChannel: bundling links with LACP', lesson: 'd2-etherchannel',
  blurb: 'Four physical links become one logical interface. Watch LACP negotiate, flows hash across members, and the bundle survive a link failure.',
  objectives: ['2.1'], w: 760, h: 380,
  nodes: [
    { id: 'PC1', label: 'PC1', kind: 'pc', x: 60, y: 80, sub: '10.1.1.11' }, { id: 'PC2', label: 'PC2', kind: 'pc', x: 60, y: 190, sub: '10.1.1.12' }, { id: 'PC3', label: 'PC3', kind: 'pc', x: 60, y: 300, sub: '10.1.1.13' },
    { id: 'SW1', label: 'SW1', kind: 'switch', x: 220, y: 190, info: { 'Po1 members': 'Gi0/1–Gi0/4', Mode: 'LACP active' } },
    { id: 'SW2', label: 'SW2', kind: 'switch', x: 540, y: 190, info: { 'Po1 members': 'Gi0/1–Gi0/4', Mode: 'LACP passive' } },
    { id: 'S1', label: 'S1', kind: 'server', x: 700, y: 120, sub: '10.2.2.50' }, { id: 'S2', label: 'S2', kind: 'server', x: 700, y: 270, sub: '10.2.2.51' },
  ],
  links: [
    { id: 'p1', a: 'PC1', b: 'SW1' }, { id: 'p2', a: 'PC2', b: 'SW1' }, { id: 'p3', a: 'PC3', b: 'SW1' },
    { id: 'po', a: 'SW1', b: 'SW2', lanes: 4, label: 'Po1 = Gi0/1-4' },
    { id: 's1', a: 'SW2', b: 'S1' }, { id: 's2', a: 'SW2', b: 'S2' },
  ],
  variants: [
    { id: 'lacp', label: 'LACP negotiation', steps: ecLacp },
    { id: 'lb', label: 'Load distribution', steps: ecLb },
    { id: 'fail', label: 'Member link failure', steps: ecFail },
    { id: 'none', label: 'Without EtherChannel', steps: ecNo },
  ],
};
