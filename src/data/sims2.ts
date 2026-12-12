import type { Sim, SimStep } from '../types';
import { BCAST, ethIp, mv, P, T } from './simkit';

// ======================= 6. ROUTING =======================
const ip = (sip: string, dip: string, ttl: number, extra: [string, string][] = []) =>
  [['Src IP', sip], ['Dst IP', dip], ['TTL', String(ttl)], ['Protocol', 'ICMP (1)'], ...extra] as [string, string][];
const pk = (label: string, sip: string, dip: string, ttl: number, changed = ['TTL'], kind: 'packet' | 'reply' | 'error' = 'packet', extra: [string, string][] = []) =>
  P(label, kind, ip(sip, dip, ttl, extra), changed);

const r1Static = (hl?: number[]) => T('R1 routing table', ['Code', 'Prefix', 'AD/Metric', 'Next hop'], [
  ['C', '10.1.1.0/24', '0/0', 'G0/0'], ['S', '10.4.0.0/16', '1/0', 'via 10.0.12.2 (R2)'], ['S', '10.4.4.0/24', '1/0', 'via 10.0.13.2 (R3)'], ['S*', '0.0.0.0/0', '1/0', 'via 10.0.12.2 (R2)'],
  ['C', '10.0.12.0/30', '0/0', 'G0/1'], ['C', '10.0.13.0/30', '0/0', 'G0/2'],
], hl);

const lpm: SimStep[] = [
  { title: 'A packet arrives at R1', active: ['R1'], tables: [r1Static()], moves: [mv('PCA', 'R1', pk('to 10.4.4.80', '10.1.1.10', '10.4.4.80', 128, []))],
    text: 'PC-A sends a packet to the server **10.4.4.80**. Its default gateway is R1. R1 now has to choose an exit using its routing table (static routes in this scenario).' },
  { title: 'Longest Prefix Match', active: ['R1'], tables: [r1Static([1, 2, 3])],
    text: 'Three entries match 10.4.4.80:\n\n| Route | Prefix length |\n|---|---|\n| 0.0.0.0/0 | 0 bits |\n| 10.4.0.0/16 | 16 bits |\n| **10.4.4.0/24** | **24 bits ← most specific** |\n\nThe router **always** chooses the **longest (most specific) prefix**, regardless of administrative distance or metric. AD and metric only compare routes **to the same prefix**. → exit via R3.' },
  { title: 'R1 forwards to R3, TTL −1', active: ['R1', 'R3'], tables: [r1Static([2])], moves: [mv('R1', 'R3', pk('to 10.4.4.80', '10.1.1.10', '10.4.4.80', 127))],
    text: 'TTL 128 → 127. The Ethernet frame is rebuilt with R1 G0/2 as source MAC and R3\'s MAC (resolved by ARP for **10.0.13.2**, the next hop — not the server!) as destination.' },
  { title: 'R3 looks up its own table', active: ['R3'], tables: [T('R3 routing table', ['Code', 'Prefix', 'Next hop'], [['C', '10.0.13.0/30', 'G0/1'], ['C', '10.0.34.0/30', 'G0/2'], ['S', '10.4.4.0/24', 'via 10.0.34.2 (R4)'], ['S', '10.1.1.0/24', 'via 10.0.13.1 (R1)']], [2])],
    moves: [mv('R3', 'R4', pk('to 10.4.4.80', '10.1.1.10', '10.4.4.80', 126))],
    text: 'Each router decides **independently, hop by hop**. R3 matches 10.4.4.0/24 via R4. TTL → 126. Every router on the path also needs a route **back** to 10.1.1.0/24, or replies will be dropped.' },
  { title: 'R4 delivers on a connected network', active: ['R4', 'Server'], tables: [T('R4 routing table', ['Code', 'Prefix', 'Next hop'], [['C', '10.4.4.0/24', 'G0/2 (connected)'], ['L', '10.4.4.1/32', 'local'], ['S*', '0.0.0.0/0', 'via 203.0.113.1 (ISP)']], [0])],
    moves: [mv('R4', 'Server', pk('to 10.4.4.80', '10.1.1.10', '10.4.4.80', 125))],
    text: '10.4.4.0/24 is directly connected, so R4 ARPs for the server itself and delivers. TTL arrives as 125 → the reply will show «TTL=…» reduced by the number of routers crossed.' },
  { title: 'Static route types used here', active: [],
    text: '| Type | Example on R1 |\n|---|---|\n| **Network route** | «ip route 10.4.0.0 255.255.0.0 10.0.12.2» |\n| More specific network route | «ip route 10.4.4.0 255.255.255.0 10.0.13.2» |\n| **Host route** (/32) | «ip route 10.4.4.80 255.255.255.255 10.0.13.2» |\n| **Default route** | «ip route 0.0.0.0 0.0.0.0 10.0.12.2» |\n| **Floating static** (backup, AD > routing protocol) | «ip route 10.4.4.0 255.255.255.0 10.0.12.2 130» |' },
];

const def: SimStep[] = [
  { title: 'Destination on the Internet', active: ['PCA', 'R1'], tables: [r1Static([3])], moves: [mv('PCA', 'R1', pk('to 8.8.8.8', '10.1.1.10', '8.8.8.8', 128, []))],
    text: 'PC-A pings 8.8.8.8. Nothing in R1\'s table matches except the **default route 0.0.0.0/0** (0 bits must match → matches everything). "Gateway of last resort is 10.0.12.2".' },
  { title: 'R1 → R2', active: ['R2'], moves: [mv('R1', 'R2', pk('to 8.8.8.8', '10.1.1.10', '8.8.8.8', 127))], tables: [T('R2 routing table', ['Code', 'Prefix', 'Next hop'], [['S*', '0.0.0.0/0', 'via 10.0.24.2 (R4)'], ['S', '10.1.1.0/24', 'via 10.0.12.1']], [0])], text: 'R2 also only has a default route for this destination.' },
  { title: 'R2 → R4', active: ['R4'], moves: [mv('R2', 'R4', pk('to 8.8.8.8', '10.1.1.10', '8.8.8.8', 126))], text: 'R4 is the edge router.' },
  { title: 'R4 → ISP', active: ['ISP'], moves: [mv('R4', 'ISP', pk('to 8.8.8.8', '10.1.1.10', '8.8.8.8', 125))],
    text: 'R4\'s default route points to the ISP. (In real life R4 would also perform **NAT/PAT** here because 10.0.0.0/8 is private and not routable on the Internet — see the NAT simulation.)' },
  { title: 'Why default routes matter', active: [], text: 'Without the default route on R1, the lookup would fail and R1 would return **ICMP Destination Unreachable**. A stub network (one exit) usually needs only a default route toward the edge. Edge routers often **originate** the default into OSPF with «default-information originate».' },
];

const hello = (from: string, rid: string) => P('OSPF Hello', 'control', [['Dst IP', '224.0.0.5 (AllSPFRouters)'], ['IP protocol', '89 (OSPF)'], ['TTL', '1'], ['Router ID', rid], ['Area', '0'], ['Hello / Dead', '10 s / 40 s'], ['Neighbors seen', from]]);
const ospf: SimStep[] = [
  { title: 'OSPF enabled on all routers (area 0)', active: ['R1', 'R2', 'R3', 'R4'], tables: [T('Router IDs', ['Router', 'RID', 'Interfaces'], [['R1', '1.1.1.1', 'G0/0, G0/1, G0/2'], ['R2', '2.2.2.2', 'G0/0, G0/1'], ['R3', '3.3.3.3', 'G0/0, G0/1'], ['R4', '4.4.4.4', 'all']]), T('Interface costs', ['Link', 'OSPF cost'], [['R1–R2', '1'], ['R2–R4', '1'], ['R1–R3', '10 (ip ospf cost 10)'], ['R3–R4', '1'], ['R4 LAN', '1']])],
    text: 'Static routes are replaced by **OSPFv2**. Each router has a unique **router ID** (set manually, or highest loopback IP, or highest active interface IP). The R1–R3 link has been given cost 10 to make it a backup.' },
  { title: 'Hellos discover neighbours', active: ['R1', 'R2', 'R3', 'R4'], moves: [mv('R1', 'R2', hello('—', '1.1.1.1')), mv('R2', 'R1', hello('1.1.1.1', '2.2.2.2')), mv('R1', 'R3', hello('—', '1.1.1.1')), mv('R3', 'R1', hello('1.1.1.1', '3.3.3.3')), mv('R2', 'R4', hello('—', '2.2.2.2')), mv('R3', 'R4', hello('—', '3.3.3.3'))],
    text: 'Hellos go to multicast **224.0.0.5** every 10 s. To become neighbours, both sides must agree on: **area ID, subnet/mask, hello & dead timers, authentication, stub flags, MTU** (MTU checked during DBD exchange). Router IDs must be **unique**.' },
  { title: 'Adjacencies reach FULL', active: ['R1', 'R2', 'R3', 'R4'], tables: [T('R1 show ip ospf neighbor', ['Neighbor ID', 'State', 'Address', 'Interface'], [['2.2.2.2', 'FULL/DR', '10.0.12.2', 'G0/1'], ['3.3.3.3', 'FULL/DR', '10.0.13.2', 'G0/2']])],
    text: 'States: **Down → Init → 2-Way → ExStart → Exchange → Loading → Full**. On Ethernet (broadcast network type) a DR/BDR is elected per segment; with only two routers that just means one is DR and one is BDR. Using «ip ospf network point-to-point» skips the election (state shows «FULL/  -»).' },
  { title: 'R4 floods its LSA', active: ['R4'], moves: [mv('R4', 'R2', P('LSU (Type 1 LSA)', 'control', [['Dst IP', '224.0.0.5'], ['LSA type', '1 (Router LSA)'], ['Advertising router', '4.4.4.4'], ['Links', '10.4.4.0/24 cost 1; transit links to R2, R3']])), mv('R4', 'R3', P('LSU (Type 1 LSA)', 'control', [['LSA type', '1 (Router LSA)'], ['Advertising router', '4.4.4.4']]))],
    text: 'Each router describes its own links in a **Router LSA (Type 1)**; DRs generate **Network LSAs (Type 2)**. LSAs are flooded unchanged to every router in the area, so every router builds an **identical link-state database (LSDB)**.' },
  { title: 'Flooding continues to R1', active: ['R2', 'R3', 'R1'], moves: [mv('R2', 'R1', P('LSU', 'control', [['LSA', 'R4 Router LSA (relayed)']])), mv('R3', 'R1', P('LSU', 'control', [['LSA', 'R4 Router LSA (relayed)']]))],
    text: 'R1 receives the same LSA via both neighbours and acknowledges with LSAcks.' },
  { title: 'R1 runs SPF (Dijkstra)', active: ['R1'], tables: [T('R1 SPF to 10.4.4.0/24', ['Path', 'Cost'], [['R1→R2→R4→LAN', '1 + 1 + 1 = 3 ✓'], ['R1→R3→R4→LAN', '10 + 1 + 1 = 12']], [0]), T('R1 routing table', ['Code', 'Prefix', 'AD/Metric', 'Next hop'], [['O', '10.4.4.0/24', '110/3', 'via 10.0.12.2, G0/1'], ['O', '10.0.24.0/30', '110/2', 'via 10.0.12.2'], ['O', '10.0.34.0/30', '110/11', 'via 10.0.13.2']], [0])],
    text: 'Each router computes a **shortest-path tree** with itself as root. The lowest **total cost** wins. The route appears as «O 10.4.4.0/24 [110/3] via 10.0.12.2» — **110** is OSPF\'s administrative distance, **3** is the metric (cost). Cost = reference bandwidth (100 Mbps default) ÷ interface bandwidth, minimum 1.' },
  { title: 'Packets follow the best path', active: ['R1', 'R2'], moves: [mv('R1', 'R2', pk('to 10.4.4.80', '10.1.1.10', '10.4.4.80', 127))], text: 'Traffic to the server now goes R1 → R2 → R4.' },
];

const fail: SimStep[] = [
  { title: 'Steady state', links: { L24: 'normal' }, tables: [T('R1 routing table', ['Code', 'Prefix', 'AD/Metric', 'Next hop'], [['O', '10.4.4.0/24', '110/3', 'via 10.0.12.2 (R2)']], [0])], moves: [mv('R1', 'R2', pk('to 10.4.4.80', '10.1.1.10', '10.4.4.80', 127))], text: 'Traffic uses the cost-3 path through R2.' },
  { title: 'The R2–R4 link fails', active: ['R2', 'R4'], links: { L24: 'down' }, text: 'R2 and R4 detect the interface going down immediately (or, if the failure is invisible to them, after the **40 s dead interval** with no Hellos). The adjacency drops.' },
  { title: 'New LSAs are flooded', active: ['R2', 'R4'], moves: [mv('R2', 'R1', P('LSU', 'control', [['LSA', 'R2 Router LSA — link to R4 removed'], ['Sequence', 'incremented']])), mv('R4', 'R3', P('LSU', 'control', [['LSA', 'R4 Router LSA — link to R2 removed']]))],
    text: 'Both routers originate updated Router LSAs with a higher sequence number; they flood through the area.' },
  { title: 'SPF re-runs; best path changes', active: ['R1'], tables: [T('R1 routing table', ['Code', 'Prefix', 'AD/Metric', 'Next hop'], [['O', '10.4.4.0/24', '110/12', 'via 10.0.13.2 (R3)']], [0])],
    text: 'R1 recalculates: the only remaining path costs 12 via R3, so the route changes to «[110/12] via 10.0.13.2». This automatic **reconvergence** is the main advantage of dynamic routing over static routes.' },
  { title: 'Traffic takes the backup path', active: ['R1', 'R3', 'R4'], moves: [mv('R1', 'R3', pk('to 10.4.4.80', '10.1.1.10', '10.4.4.80', 127))],
    text: 'With static routing you would need a **floating static route** (AD higher than the primary) to achieve a similar backup: «ip route 10.4.4.0 255.255.255.0 10.0.13.2 5».' },
];

export const simRouting: Sim = {
  id: 'routing', title: 'Routing: lookup, longest prefix match, default routes and OSPF', lesson: 'd3-routing-table',
  blurb: 'Follow packets router by router: table lookup, longest-prefix match, TTL decrement, default routing, OSPF neighbour/LSA/SPF and reconvergence after a failure.',
  objectives: ['3.1', '3.2', '3.3'], w: 840, h: 420,
  nodes: [
    { id: 'PCA', label: 'PC-A', kind: 'pc', x: 50, y: 210, sub: '10.1.1.10', info: { IP: '10.1.1.10/24', Gateway: '10.1.1.1' } },
    { id: 'R1', label: 'R1', kind: 'router', x: 190, y: 210, sub: 'RID 1.1.1.1' },
    { id: 'R2', label: 'R2', kind: 'router', x: 400, y: 80, sub: 'RID 2.2.2.2' },
    { id: 'R3', label: 'R3', kind: 'router', x: 400, y: 340, sub: 'RID 3.3.3.3' },
    { id: 'R4', label: 'R4', kind: 'router', x: 600, y: 210, sub: 'RID 4.4.4.4' },
    { id: 'Server', label: 'Server', kind: 'server', x: 770, y: 110, sub: '10.4.4.80' },
    { id: 'ISP', label: 'ISP / Internet', kind: 'cloud', x: 770, y: 320, sub: '203.0.113.1' },
  ],
  links: [
    { id: 'L0', a: 'PCA', b: 'R1', bPort: 'G0/0' },
    { id: 'L12', a: 'R1', b: 'R2', aPort: 'G0/1', bPort: 'G0/0', label: '10.0.12.0/30' },
    { id: 'L13', a: 'R1', b: 'R3', aPort: 'G0/2', bPort: 'G0/0', label: '10.0.13.0/30' },
    { id: 'L24', a: 'R2', b: 'R4', aPort: 'G0/1', bPort: 'G0/0', label: '10.0.24.0/30' },
    { id: 'L34', a: 'R3', b: 'R4', aPort: 'G0/1', bPort: 'G0/1', label: '10.0.34.0/30' },
    { id: 'L4s', a: 'R4', b: 'Server', aPort: 'G0/2' },
    { id: 'L4i', a: 'R4', b: 'ISP', aPort: 'G0/3', style: 'wan' },
  ],
  variants: [
    { id: 'lpm', label: 'Static routes & LPM', steps: lpm },
    { id: 'def', label: 'Default route to Internet', steps: def },
    { id: 'ospf', label: 'OSPF route learning', steps: ospf },
    { id: 'fail', label: 'Link failure & reconvergence', steps: fail },
  ],
};

// ======================= 7. NAT / PAT =======================
const tp = (sip: string, sp: number, dip: string, dp: number, changed: string[] = [], kind: 'packet' | 'reply' | 'error' = 'packet', label = 'TCP') =>
  P(label, kind, [['Src IP', sip], ['Src port', String(sp)], ['Dst IP', dip], ['Dst port', String(dp)], ['Protocol', 'TCP (6)']], changed);
const natT = (rows: string[][], hl?: number[]) => T('R1 show ip nat translations', ['Pro', 'Inside global', 'Inside local', 'Outside global'], rows, hl);
const WEB = '198.51.100.80';

const pat: SimStep[] = [
  { title: 'Private addresses cannot cross the Internet', tables: [natT([])], text: 'PC1–PC3 use **RFC 1918 private** addresses (192.168.1.0/24). R1 has a single public address **203.0.113.2** on its outside interface and is configured for **PAT (NAT overload)**:\n\n~~~ios\naccess-list 1 permit 192.168.1.0 0.0.0.255\nip nat inside source list 1 interface g0/1 overload\ninterface g0/0\n ip nat inside\ninterface g0/1\n ip nat outside\n~~~' },
  { title: 'PC1 opens a web connection', active: ['PC1', 'R1'], moves: [mv('PC1', 'SW', tp('192.168.1.10', 51000, WEB, 443))], text: 'Inside local 192.168.1.10:51000 → 198.51.100.80:443.' },
  { title: 'R1 translates the source', active: ['R1'], tables: [natT([['tcp', '203.0.113.2:51000', '192.168.1.10:51000', WEB + ':443']], [0])],
    moves: [mv('SW', 'R1', tp('192.168.1.10', 51000, WEB, 443)), mv('R1', 'Internet', tp('203.0.113.2', 51000, WEB, 443, ['Src IP']))],
    text: 'The packet enters an **inside** interface, matches ACL 1, and leaves an **outside** interface, so R1 rewrites the **source IP** to the interface address. The port 51000 is free, so it is kept. An entry is created in the translation table.\n\nTerminology: **inside local** = the private address; **inside global** = the public address that represents it.' },
  { title: 'PC2 happens to use the same source port', active: ['PC2', 'R1'], tables: [natT([['tcp', '203.0.113.2:51000', '192.168.1.10:51000', WEB + ':443'], ['tcp', '203.0.113.2:1024', '192.168.1.20:51000', WEB + ':443']], [1])],
    moves: [mv('PC2', 'SW', tp('192.168.1.20', 51000, WEB, 443)), mv('R1', 'Internet', tp('203.0.113.2', 1024, WEB, 443, ['Src IP', 'Src port']))],
    text: '203.0.113.2:51000 is already taken by PC1, so R1 also **changes the source port** (here to 1024). That is the "port" in **Port Address Translation**: one public IP can represent tens of thousands of inside sessions because each is identified by IP **and** port.' },
  { title: 'PC3 connects too', active: ['PC3', 'R1'], tables: [natT([['tcp', '203.0.113.2:51000', '192.168.1.10:51000', WEB + ':443'], ['tcp', '203.0.113.2:1024', '192.168.1.20:51000', WEB + ':443'], ['tcp', '203.0.113.2:52000', '192.168.1.30:52000', WEB + ':443']], [2])],
    moves: [mv('PC3', 'SW', tp('192.168.1.30', 52000, WEB, 443)), mv('R1', 'Internet', tp('203.0.113.2', 52000, WEB, 443, ['Src IP']))],
    text: 'Three hosts, one public address.' },
  { title: 'Return traffic is mapped back', active: ['R1'], tables: [natT([['tcp', '203.0.113.2:51000', '192.168.1.10:51000', WEB + ':443'], ['tcp', '203.0.113.2:1024', '192.168.1.20:51000', WEB + ':443'], ['tcp', '203.0.113.2:52000', '192.168.1.30:52000', WEB + ':443']], [1])],
    moves: [mv('Internet', 'R1', tp(WEB, 443, '203.0.113.2', 1024, [], 'reply', 'reply')), mv('R1', 'SW', tp(WEB, 443, '192.168.1.20', 51000, ['Dst IP', 'Dst port'], 'reply', 'reply'))],
    text: 'The web server replies to **203.0.113.2:1024**. R1 finds that inside global in the table and rewrites the **destination** back to **192.168.1.20:51000**, delivering it to PC2 — not PC1, even though both used port 51000.' },
  { title: 'Delivered to PC2', active: ['PC2'], moves: [mv('SW', 'PC2', tp(WEB, 443, '192.168.1.20', 51000, [], 'reply', 'reply'))],
    text: 'Dynamic entries time out when idle (TCP sessions after their configured timeout). Verify with «show ip nat translations» and «show ip nat statistics»; clear with «clear ip nat translation *».' },
];

const stat: SimStep[] = [
  { title: 'Publishing an inside server', tables: [natT([['---', '203.0.113.10', '192.168.1.100', '---']], [0])],
    text: 'The web server 192.168.1.100 must be reachable from the Internet. **Static NAT** creates a permanent **one-to-one** mapping:\n\n~~~ios\nip nat inside source static 192.168.1.100 203.0.113.10\n~~~\n\nThe entry exists even before any traffic flows (no ports shown).' },
  { title: 'Outside client connects to the public address', active: ['Internet', 'R1'], moves: [mv('Internet', 'R1', tp('192.0.2.55', 60001, '203.0.113.10', 443))], text: 'A client on the Internet sends to 203.0.113.10:443 — it never sees the private address.' },
  { title: 'R1 translates the destination', active: ['R1', 'Srv'], tables: [natT([['---', '203.0.113.10', '192.168.1.100', '---'], ['tcp', '203.0.113.10:443', '192.168.1.100:443', '192.0.2.55:60001']], [1])],
    moves: [mv('R1', 'SW', tp('192.0.2.55', 60001, '192.168.1.100', 443, ['Dst IP']))],
    text: 'Traffic arriving on the **outside** interface for the inside global 203.0.113.10 has its **destination** rewritten to the inside local 192.168.1.100.' },
  { title: 'To the server', active: ['Srv'], moves: [mv('SW', 'Srv', tp('192.0.2.55', 60001, '192.168.1.100', 443))], text: 'The server receives the request.' },
  { title: 'Reply: source rewritten on the way out', active: ['Srv', 'R1'], moves: [mv('Srv', 'SW', tp('192.168.1.100', 443, '192.0.2.55', 60001, [], 'reply', 'reply')), mv('R1', 'Internet', tp('203.0.113.10', 443, '192.0.2.55', 60001, ['Src IP'], 'reply', 'reply'))],
    text: 'Going out, the source 192.168.1.100 becomes 203.0.113.10. Static NAT uses one public address per inside host — it does not conserve addresses, but it allows **inbound** connections, which dynamic NAT/PAT do not.' },
];

const dyn: SimStep[] = [
  { title: 'Dynamic NAT with a small pool', tables: [natT([])], text: 'Dynamic NAT maps inside hosts to addresses from a **pool**, one-to-one, on demand — **without** port translation:\n\n~~~ios\nip nat pool PUB 203.0.113.20 203.0.113.21 netmask 255.255.255.0\nip nat inside source list 1 pool PUB\n~~~\n\nOnly **two** public addresses are available.' },
  { title: 'PC1 gets the first address', active: ['R1'], tables: [natT([['tcp', '203.0.113.20:51000', '192.168.1.10:51000', WEB + ':443']], [0])], moves: [mv('PC1', 'SW', tp('192.168.1.10', 51000, WEB, 443)), mv('R1', 'Internet', tp('203.0.113.20', 51000, WEB, 443, ['Src IP']))], text: '203.0.113.20 is assigned to PC1.' },
  { title: 'PC2 gets the second', active: ['R1'], tables: [natT([['tcp', '203.0.113.20:51000', '192.168.1.10:51000', WEB + ':443'], ['tcp', '203.0.113.21:51000', '192.168.1.20:51000', WEB + ':443']], [1])], moves: [mv('PC2', 'SW', tp('192.168.1.20', 51000, WEB, 443)), mv('R1', 'Internet', tp('203.0.113.21', 51000, WEB, 443, ['Src IP']))], text: 'The pool is now exhausted.' },
  { title: 'PC3 is dropped', active: ['R1'], moves: [mv('PC3', 'SW', tp('192.168.1.30', 52000, WEB, 443)), mv('SW', 'R1', tp('192.168.1.30', 52000, WEB, 443, [], 'error', 'TCP SYN'), { drop: true })],
    text: 'No free address → the packet is **dropped** («show ip nat statistics» counts "misses"/failures). Fixes: a larger pool, or add the keyword **overload** to the rule so the pool addresses are shared using ports (PAT).' },
];

export const simNat: Sim = {
  id: 'nat-pat', title: 'NAT and PAT: one public address for many hosts', lesson: 'd4-nat',
  blurb: 'Watch private sources being translated, the translation table filling up, ports being remapped on conflicts, and return traffic finding the right host.',
  objectives: ['4.3'], w: 820, h: 420,
  nodes: [
    { id: 'PC1', label: 'PC1', kind: 'pc', x: 60, y: 70, sub: '192.168.1.10' },
    { id: 'PC2', label: 'PC2', kind: 'pc', x: 60, y: 200, sub: '192.168.1.20' },
    { id: 'PC3', label: 'PC3', kind: 'pc', x: 60, y: 330, sub: '192.168.1.30' },
    { id: 'Srv', label: 'Web Srv', kind: 'server', x: 260, y: 360, sub: '192.168.1.100' },
    { id: 'SW', label: 'SW1', kind: 'switch', x: 240, y: 200 },
    { id: 'R1', label: 'R1 (NAT)', kind: 'router', x: 430, y: 200, sub: 'in G0/0 · out G0/1', info: { 'G0/0 (ip nat inside)': '192.168.1.1/24', 'G0/1 (ip nat outside)': '203.0.113.2/24' } },
    { id: 'Internet', label: 'Internet', kind: 'cloud', x: 620, y: 200 },
    { id: 'Web', label: 'Web server', kind: 'server', x: 770, y: 200, sub: WEB },
  ],
  links: [
    { id: 'a', a: 'PC1', b: 'SW' }, { id: 'b', a: 'PC2', b: 'SW' }, { id: 'c', a: 'PC3', b: 'SW' }, { id: 's', a: 'SW', b: 'Srv' },
    { id: 'd', a: 'SW', b: 'R1', bPort: 'G0/0', label: 'inside' }, { id: 'e', a: 'R1', b: 'Internet', aPort: 'G0/1', label: 'outside', style: 'wan' }, { id: 'f', a: 'Internet', b: 'Web', style: 'wan' },
  ],
  variants: [
    { id: 'pat', label: 'PAT (overload)', steps: pat },
    { id: 'static', label: 'Static NAT (inbound)', steps: stat },
    { id: 'dyn', label: 'Dynamic NAT pool exhaustion', steps: dyn },
  ],
};

// ======================= 8. DHCP & DNS =======================
const dh = (label: string, kind: 'broadcast' | 'reply' | 'frame', fields: [string, string][]) => P(label, kind, fields);
const PCMAC = '0050.7966.4242';
const dora = (server: 'R1' | 'Srv'): SimStep[] => {
  const relay = server === 'Srv';
  const sid = relay ? '10.99.0.10' : '192.168.1.1';
  const steps: SimStep[] = [
    { title: relay ? 'DHCP server is on another subnet' : 'R1 is the DHCP server', tables: [T('PC IP configuration', ['Setting', 'Value'], [['IP', '0.0.0.0 (none yet)'], ['Gateway', '—'], ['DNS', '—']])],
      text: relay
        ? 'The DHCP server 10.99.0.10 is **not** on the PC\'s subnet. DHCP Discover is a **broadcast**, and routers **do not forward broadcasts**, so R1\'s G0/0 is configured as a **DHCP relay agent**: «ip helper-address 10.99.0.10».'
        : 'R1 runs an IOS DHCP server:\n\n~~~ios\nip dhcp excluded-address 192.168.1.1 192.168.1.10\nip dhcp pool LAN\n network 192.168.1.0 255.255.255.0\n default-router 192.168.1.1\n dns-server 10.99.0.53\n~~~' },
    { title: 'D — Discover (broadcast)', active: ['PC', 'SW'], moves: [mv('PC', 'SW', dh('DHCPDISCOVER', 'broadcast', [['Dst MAC', BCAST], ['Src MAC', PCMAC], ['Src IP', '0.0.0.0'], ['Dst IP', '255.255.255.255'], ['UDP ports', '68 → 67'], ['Client MAC (chaddr)', PCMAC]]))],
      text: 'The client has no address, so it sends from **0.0.0.0** to **255.255.255.255**, UDP source port **68** (client) → destination **67** (server).' },
    { title: relay ? 'Relay agent converts it to unicast' : 'Switch floods; R1 receives it', active: ['R1'],
      moves: relay ? [mv('SW', 'R1', dh('DHCPDISCOVER', 'broadcast', [['Dst IP', '255.255.255.255']])), mv('R1', 'Srv', dh('DISCOVER (relayed)', 'frame', [['Src IP', '192.168.1.1 (relay)'], ['Dst IP', '10.99.0.10 (unicast)'], ['giaddr', '192.168.1.1'], ['UDP ports', '67 → 67']]))]
        : [mv('SW', 'R1', dh('DHCPDISCOVER', 'broadcast', [['Dst IP', '255.255.255.255']]))],
      text: relay
        ? 'R1 receives the broadcast on G0/0, fills in the **giaddr** (gateway IP address) field with **192.168.1.1**, and forwards it as a **unicast** to 10.99.0.10. The server uses giaddr to choose the matching pool (192.168.1.0/24).'
        : 'The broadcast reaches every host in the VLAN, including R1.' },
    { title: 'O — Offer', active: [server], moves: relay
      ? [mv('Srv', 'R1', dh('DHCPOFFER', 'reply', [['Dst IP', '192.168.1.1 (relay)'], ['yiaddr (your IP)', '192.168.1.11'], ['Server ID', sid]])), mv('R1', 'SW', dh('DHCPOFFER', 'reply', [['Dst MAC', PCMAC + ' or broadcast'], ['yiaddr', '192.168.1.11'], ['Mask', '255.255.255.0'], ['Router', '192.168.1.1'], ['DNS', '10.99.0.53'], ['Lease', '86400 s']]))]
      : [mv('R1', 'SW', dh('DHCPOFFER', 'reply', [['Src IP', '192.168.1.1'], ['yiaddr (your IP)', '192.168.1.11'], ['Mask', '255.255.255.0'], ['Router', '192.168.1.1'], ['DNS', '10.99.0.53'], ['Lease', '1 day']]))],
      text: 'The server offers **192.168.1.11** (the first address not excluded and not in use) plus options: mask, default gateway, DNS server, lease time. IOS servers usually ping the address first to avoid conflicts.' },
    { title: 'Offer reaches the client', active: ['PC'], moves: [mv('SW', 'PC', dh('DHCPOFFER', 'reply', [['yiaddr', '192.168.1.11']]))], text: 'If several servers answer, the client picks one offer (usually the first).' },
    { title: 'R — Request (broadcast)', active: ['PC'], moves: [mv('PC', 'SW', dh('DHCPREQUEST', 'broadcast', [['Src IP', '0.0.0.0'], ['Dst IP', '255.255.255.255'], ['Requested IP', '192.168.1.11'], ['Server ID', sid]]))],
      text: 'The Request is **still broadcast**: it tells the chosen server "yes, I take it" and tells any other servers that their offers were declined.' },
    { title: 'Request delivered to the server', active: [server], moves: relay ? [mv('SW', 'R1', dh('DHCPREQUEST', 'broadcast', [])), mv('R1', 'Srv', dh('REQUEST (relayed)', 'frame', [['giaddr', '192.168.1.1']]))] : [mv('SW', 'R1', dh('DHCPREQUEST', 'broadcast', []))], text: relay ? 'Relayed again as unicast.' : 'R1 receives it.' },
    { title: 'A — Acknowledge', active: [server], tables: [T('DHCP binding (server)', ['IP', 'Client MAC', 'Lease'], [['192.168.1.11', PCMAC, '24 h']], [0])],
      moves: relay ? [mv('Srv', 'R1', dh('DHCPACK', 'reply', [['yiaddr', '192.168.1.11']])), mv('R1', 'SW', dh('DHCPACK', 'reply', [['yiaddr', '192.168.1.11']]))] : [mv('R1', 'SW', dh('DHCPACK', 'reply', [['yiaddr', '192.168.1.11'], ['Lease', '1 day']]))],
      text: 'The server records the **binding** («show ip dhcp binding») and confirms.' },
    { title: 'Client configured', active: ['PC'], tables: [T('PC IP configuration', ['Setting', 'Value'], [['IP', '192.168.1.11/24'], ['Gateway', '192.168.1.1'], ['DNS', '10.99.0.53'], ['Lease', 'renew at 50 % (T1), rebind at 87.5 % (T2)']], [0])], moves: [mv('SW', 'PC', dh('DHCPACK', 'reply', [['yiaddr', '192.168.1.11']]))],
      text: 'The client may send a **gratuitous ARP** to check nobody else uses the address. If DHCP fails entirely, Windows falls back to an **APIPA** address **169.254.x.x** — a classic troubleshooting clue.' },
  ];
  return steps;
};

const dnsStep = (label: string, kind: 'frame' | 'reply', f: [string, string][]) => P(label, kind, f);
const dns: SimStep[] = [
  { title: 'User types www.example.com', active: ['PC'], tables: [T('PC DNS cache', ['Name', 'Type', 'Value', 'TTL'], [])],
    text: 'Before any web traffic, the PC must translate the name into an IP address. It checks its local cache (and hosts file) — empty. It sends the query to the DNS server it learned from DHCP: **10.99.0.53**, a **recursive resolver**.' },
  { title: 'Query to the resolver (UDP 53)', active: ['PC', 'DNS'], moves: [mv('PC', 'SW', dnsStep('DNS query', 'frame', [['Dst IP', '10.99.0.53'], ['UDP', 'src 53011 → dst 53'], ['Question', 'www.example.com, type A'], ['RD (recursion desired)', '1']])), mv('R1', 'DNS', dnsStep('DNS query', 'frame', [['Question', 'www.example.com A']]))],
    text: 'Routed via R1 like any other packet. DNS uses **UDP 53** for normal queries and **TCP 53** for zone transfers or large responses.' },
  { title: 'Resolver asks a root server', active: ['DNS', 'Root'], moves: [mv('DNS', 'Cloud', dnsStep('query', 'frame', [['Question', 'www.example.com A']])), mv('Cloud', 'Root', dnsStep('query', 'frame', [['To', 'a root server']]))],
    text: 'Cache miss. The resolver starts at the top of the hierarchy: one of the 13 root server identities (anycast).' },
  { title: 'Referral to .com', active: ['Root'], moves: [mv('Root', 'Cloud', dnsStep('referral', 'reply', [['Answer', '(none)'], ['Authority', 'com. NS a.gtld-servers.net'], ['Additional', 'glue A records']]))], text: 'The root does not know the answer but **refers** the resolver to the **.com TLD** name servers (NS records).' },
  { title: 'Ask the .com TLD', active: ['TLD'], moves: [mv('Cloud', 'TLD', dnsStep('query', 'frame', [['Question', 'www.example.com A']])), mv('TLD', 'Cloud', dnsStep('referral', 'reply', [['Authority', 'example.com. NS ns1.example.com']]))], text: 'The TLD refers the resolver to the **authoritative** servers for example.com.' },
  { title: 'Ask the authoritative server', active: ['Auth'], moves: [mv('Cloud', 'Auth', dnsStep('query', 'frame', [['Question', 'www.example.com A']])), mv('Auth', 'Cloud', dnsStep('answer', 'reply', [['Answer', 'www.example.com. 300 IN A 93.184.215.14'], ['AA (authoritative)', '1']]))],
    text: 'The authoritative server answers with the **A record** (IPv4). An **AAAA** query would return the IPv6 address. If www were an alias, it would return a **CNAME** first, then the A record of the canonical name.' },
  { title: 'Resolver caches and answers the PC', active: ['DNS', 'PC'], tables: [T('Resolver cache', ['Name', 'Type', 'Value', 'TTL'], [['www.example.com', 'A', '93.184.215.14', '300 s']], [0])],
    moves: [mv('DNS', 'R1', dnsStep('DNS response', 'reply', [['Answer', 'www.example.com A 93.184.215.14'], ['TTL', '300']])), mv('SW', 'PC', dnsStep('DNS response', 'reply', [['Answer', '93.184.215.14']]))],
    text: 'The resolver caches the answer for its **TTL** (300 s), so the next user is answered instantly.' },
  { title: 'Now the web connection can start', active: ['PC'], tables: [T('PC DNS cache', ['Name', 'Type', 'Value', 'TTL'], [['www.example.com', 'A', '93.184.215.14', '300 s']], [0])],
    text: 'The browser opens TCP to 93.184.215.14:443. Troubleshoot with «nslookup www.example.com», «ping www.example.com», «ipconfig /displaydns» and «ipconfig /flushdns». If «ping 93.184.215.14» works but «ping www.example.com» fails, the problem is **DNS**, not connectivity.' },
];

export const simDhcpDns: Sim = {
  id: 'dhcp-dns', title: 'DHCP DORA, DHCP relay and DNS resolution', lesson: 'd1-dhcp',
  blurb: 'Animate Discover → Offer → Request → Acknowledge locally and through a relay agent, then follow a DNS lookup through root, TLD and authoritative servers.',
  objectives: ['1.7', '4.4'], w: 840, h: 420,
  nodes: [
    { id: 'PC', label: 'PC', kind: 'pc', x: 50, y: 230, sub: PCMAC },
    { id: 'SW', label: 'SW1', kind: 'switch', x: 180, y: 230 },
    { id: 'R1', label: 'R1', kind: 'router', x: 330, y: 230, sub: 'G0/0 192.168.1.1', info: { 'G0/0': '192.168.1.1/24 (ip helper-address 10.99.0.10 in relay scenario)', 'G0/1': '10.99.0.1/24' } },
    { id: 'Srv', label: 'DHCP server', kind: 'server', x: 330, y: 80, sub: '10.99.0.10' },
    { id: 'DNS', label: 'DNS resolver', kind: 'server', x: 480, y: 80, sub: '10.99.0.53' },
    { id: 'Cloud', label: 'Internet', kind: 'cloud', x: 540, y: 260 },
    { id: 'Root', label: 'Root (.)', kind: 'server', x: 760, y: 90 },
    { id: 'TLD', label: '.com TLD', kind: 'server', x: 760, y: 230 },
    { id: 'Auth', label: 'example.com NS', kind: 'server', x: 760, y: 360 },
  ],
  links: [
    { id: 'a', a: 'PC', b: 'SW' }, { id: 'b', a: 'SW', b: 'R1', bPort: 'G0/0' }, { id: 'c', a: 'R1', b: 'Srv', aPort: 'G0/1' }, { id: 'd', a: 'R1', b: 'DNS', aPort: 'G0/1' },
    { id: 'e', a: 'DNS', b: 'Cloud', style: 'wan' }, { id: 'f', a: 'Cloud', b: 'Root', style: 'wan' }, { id: 'g', a: 'Cloud', b: 'TLD', style: 'wan' }, { id: 'h', a: 'Cloud', b: 'Auth', style: 'wan' },
  ],
  variants: [
    { id: 'dora', label: 'DHCP DORA (router as server)', steps: dora('R1') },
    { id: 'relay', label: 'DHCP relay (ip helper-address)', steps: dora('Srv') },
    { id: 'dns', label: 'DNS resolution', steps: dns },
  ],
};

// ======================= 9. TCP vs UDP =======================
const seg = (label: string, kind: 'frame' | 'reply' | 'control', f: [string, string][]) => P(label, kind, f);
const tcp: SimStep[] = [
  { title: 'TCP is connection-oriented', text: 'Before sending data, TCP builds a connection with a **three-way handshake** so both sides agree on initial sequence numbers (ISNs). Sequence numbers let TCP **order, acknowledge and retransmit** data.' },
  { title: '1. SYN', active: ['C'], moves: [mv('C', 'R', seg('SYN', 'frame', [['Src port', '50500'], ['Dst port', '443'], ['Flags', 'SYN'], ['Seq', '1000 (client ISN)'], ['Ack', '0'], ['Window', '64240'], ['MSS option', '1460']]))], text: 'The client picks a random ISN (1000 here, simplified) and an ephemeral source port.' },
  { title: 'Router forwards the SYN', active: ['R'], moves: [mv('R', 'S', seg('SYN', 'frame', [['Flags', 'SYN'], ['Seq', '1000']]))], text: 'The router forwards it (TTL − 1, new MACs; the TCP header is untouched).' },
  { title: '2. SYN-ACK', active: ['S'], moves: [mv('S', 'R', seg('SYN-ACK', 'reply', [['Src port', '443'], ['Dst port', '50500'], ['Flags', 'SYN, ACK'], ['Seq', '5000 (server ISN)'], ['Ack', '1001 (= client ISN + 1)']])), ], text: 'The server acknowledges the client\'s SYN (ack = 1001 means "next byte I expect is 1001") and sends its own ISN.' },
  { title: 'SYN-ACK forwarded to the client', moves: [mv('R', 'C', seg('SYN-ACK', 'reply', [['Seq', '5000'], ['Ack', '1001']]))], text: 'Forwarded unchanged at Layer 4.' },
  { title: '3. ACK — connection established', active: ['C'], moves: [mv('C', 'R', seg('ACK', 'frame', [['Flags', 'ACK'], ['Seq', '1001'], ['Ack', '5001']])), ], text: 'Both directions are now synchronised: ESTABLISHED.' },
  { title: 'Data with acknowledgements', active: ['C', 'S'], moves: [mv('R', 'S', seg('ACK', 'frame', [['Ack', '5001']])), mv('C', 'R', seg('Data 500 B', 'frame', [['Flags', 'PSH, ACK'], ['Seq', '1001'], ['Len', '500']]))], text: 'The client sends 500 bytes starting at sequence 1001.' },
  { title: 'Server acknowledges', active: ['S'], moves: [mv('R', 'S', seg('Data 500 B', 'frame', [['Seq', '1001'], ['Len', '500']])), mv('S', 'R', seg('ACK', 'reply', [['Flags', 'ACK'], ['Ack', '1501']]))], text: 'Ack 1501 = 1001 + 500. If an ACK does not arrive in time, the sender **retransmits**. The **window** limits how much unacknowledged data may be in flight (**flow control**).' },
  { title: 'Graceful close: FIN / ACK', moves: [mv('C', 'R', seg('FIN', 'control', [['Flags', 'FIN, ACK']])), mv('S', 'R', seg('FIN', 'control', [['Flags', 'FIN, ACK']]))], text: 'Each side closes its direction with FIN, acknowledged by the other (a four-way close). An abrupt close uses RST.' },
];
const udp: SimStep[] = [
  { title: 'UDP is connectionless', text: 'UDP has **no handshake, no sequence numbers, no acknowledgements, no retransmission** — just ports, a length and a checksum (8-byte header vs TCP\'s 20+ bytes).' },
  { title: 'A DNS query: one datagram', active: ['C'], moves: [mv('C', 'R', seg('UDP 53', 'frame', [['Src port', '53011'], ['Dst port', '53'], ['Length', '45'], ['Checksum', '0x1c2b']]))], text: 'The query is sent immediately.' },
  { title: 'Router forwards the datagram', moves: [mv('R', 'S', seg('UDP 53', 'frame', [['Dst port', '53']]))], text: 'Forwarded unchanged at Layer 4.' },
  { title: 'One datagram back', active: ['S'], moves: [mv('S', 'R', seg('UDP reply', 'reply', [['Src port', '53'], ['Dst port', '53011']]))], text: 'If either datagram were lost, UDP itself would do nothing — the **application** (here the DNS client) times out and retries.' },
  { title: 'When to use which', moves: [mv('R', 'C', seg('UDP reply', 'reply', []))], text: '| TCP | UDP |\n|---|---|\n| Reliable, ordered, flow control | Best-effort, low overhead, low latency |\n| Web (HTTP/HTTPS), SSH, SMTP, file transfer | VoIP/video (RTP), DNS queries, DHCP, SNMP, Syslog, TFTP, NTP |' },
];
export const simTcp: Sim = {
  id: 'tcp', title: 'TCP three-way handshake vs UDP', lesson: 'f-transport',
  blurb: 'Watch SYN, SYN-ACK, ACK with real sequence/ack numbers, data acknowledgement and FIN, then compare with a single UDP exchange.',
  objectives: ['F'], w: 720, h: 260,
  nodes: [
    { id: 'C', label: 'Client', kind: 'pc', x: 80, y: 130, sub: '10.1.1.10' },
    { id: 'R', label: 'Router', kind: 'router', x: 360, y: 130 },
    { id: 'S', label: 'Server', kind: 'server', x: 640, y: 130, sub: '172.16.50.80' },
  ],
  links: [{ id: 'a', a: 'C', b: 'R' }, { id: 'b', a: 'R', b: 'S' }],
  variants: [{ id: 'tcp', label: 'TCP session', steps: tcp }, { id: 'udp', label: 'UDP exchange', steps: udp }],
};

// ======================= 10. HSRP =======================
const hh = (from: string, pri: number, state: string) => P('HSRP Hello', 'control', [['Dst IP', '224.0.0.2 (v1) / 224.0.0.102 (v2)'], ['UDP port', '1985'], ['Group', '1'], ['Priority', String(pri)], ['State', state], ['Virtual IP', '192.168.1.254'], ['Hello / Hold', '3 s / 10 s'], ['From', from]]);
const hsrpTbl = (r1: string, r2: string) => T('show standby brief', ['Router', 'Grp', 'Pri', 'P', 'State', 'Virtual IP'], [['R1 (.2)', '1', '110', 'P', r1, '192.168.1.254'], ['R2 (.3)', '1', '100', 'P', r2, '192.168.1.254']]);
const hsrpNorm: SimStep[] = [
  { title: 'Two gateways, one virtual IP', tables: [hsrpTbl('Active', 'Standby')], text: 'Hosts can only have **one** default gateway. **HSRP** (Cisco) lets R1 and R2 share a **virtual IP 192.168.1.254** and a virtual MAC **0000.0C07.AC01** (group 1). Hosts use .254 as their gateway. R1 has priority 110 (higher wins) and preempt enabled → **Active**; R2 is **Standby**.' },
  { title: 'Hellos every 3 seconds', active: ['R1', 'R2'], moves: [mv('R1', 'SW', hh('R1', 110, 'Active')), mv('R2', 'SW', hh('R2', 100, 'Standby'))], text: 'Routers exchange Hellos to multicast. If the standby misses Hellos for the **hold time (10 s)**, it takes over.' },
  { title: 'Host sends to the virtual MAC', active: ['PC', 'SW'], moves: [mv('PC', 'SW', P('to Internet', 'frame', ethIp({ smac: '0050.7966.1111', dmac: '0000.0C07.AC01 (virtual)', sip: '192.168.1.50', dip: '8.8.8.8', ttl: 128, proto: 'ICMP (1)' })))], text: 'The PC ARPed for 192.168.1.254 and the **Active** router answered with the virtual MAC.' },
  { title: 'Only the Active router forwards', active: ['R1'], moves: [mv('SW', 'R1', P('to Internet', 'frame', ethIp({ smac: '0050.7966.1111', dmac: '0000.0C07.AC01', sip: '192.168.1.50', dip: '8.8.8.8', ttl: 128 }))), mv('R1', 'Core', P('routed', 'packet', ethIp({ smac: 'R1', dmac: 'core', sip: '192.168.1.50', dip: '8.8.8.8', ttl: 127 }), ['TTL']))], text: 'The switch has learned the virtual MAC on R1\'s port. R2 stays idle for this group (load sharing is possible with multiple groups / VLANs).' },
];
const hsrpFail: SimStep[] = [
  { title: 'R1 fails', down: ['R1'], links: { r1: 'down' }, tables: [hsrpTbl('—', 'Standby')], text: 'R1 loses power. Hosts keep sending to the virtual MAC — they know nothing about R1 or R2.' },
  { title: 'R2 stops hearing Hellos', active: ['R2'], text: 'After the **hold time (10 s)** with no Hello from the Active router, R2 transitions **Standby → Active**. (HSRP can be tuned to sub-second timers.)' },
  { title: 'R2 takes over the virtual MAC', active: ['R2'], tables: [hsrpTbl('Init (down)', 'Active')], moves: [mv('R2', 'SW', P('Gratuitous ARP', 'broadcast', [['Dst MAC', BCAST], ['Src MAC', '0000.0C07.AC01'], ['Sender IP', '192.168.1.254'], ['Purpose', 'update switch MAC tables']]))],
    text: 'R2 sends a **gratuitous ARP** from the virtual MAC so the switch moves 0000.0C07.AC01 to R2\'s port.' },
  { title: 'Traffic resumes through R2', active: ['R2'], moves: [mv('PC', 'SW', P('to Internet', 'frame', ethIp({ smac: '0050.7966.1111', dmac: '0000.0C07.AC01', sip: '192.168.1.50', dip: '8.8.8.8' }))), mv('SW', 'R2', P('to Internet', 'frame', ethIp({ smac: '0050.7966.1111', dmac: '0000.0C07.AC01', sip: '192.168.1.50', dip: '8.8.8.8' })))],
    text: 'No host reconfiguration needed. When R1 returns with higher priority **and preempt**, it reclaims the Active role; **without preempt** R2 would remain Active.\n\n**VRRP** (open standard, RFC 5798) works the same way: Master/Backup, virtual MAC 0000.5E00.01xx, preemption on by default, and the virtual IP may be a real router address.' },
];
export const simHsrp: Sim = {
  id: 'hsrp', title: 'First Hop Redundancy: HSRP failover', lesson: 'd3-fhrp',
  blurb: 'Two routers share a virtual gateway. See Hellos, Active/Standby roles, forwarding via the virtual MAC, and failover when the Active router dies.',
  objectives: ['3.4'], w: 720, h: 380,
  nodes: [
    { id: 'PC', label: 'PC', kind: 'pc', x: 70, y: 190, sub: 'GW 192.168.1.254' },
    { id: 'SW', label: 'SW1', kind: 'switch', x: 240, y: 190 },
    { id: 'R1', label: 'R1 (pri 110)', kind: 'router', x: 430, y: 80, sub: '192.168.1.2' },
    { id: 'R2', label: 'R2 (pri 100)', kind: 'router', x: 430, y: 300, sub: '192.168.1.3' },
    { id: 'Core', label: 'Core / WAN', kind: 'cloud', x: 630, y: 190 },
  ],
  links: [{ id: 'a', a: 'PC', b: 'SW' }, { id: 'r1', a: 'SW', b: 'R1' }, { id: 'r2', a: 'SW', b: 'R2' }, { id: 'c1', a: 'R1', b: 'Core', style: 'wan' }, { id: 'c2', a: 'R2', b: 'Core', style: 'wan' }],
  variants: [{ id: 'norm', label: 'Normal operation', steps: hsrpNorm }, { id: 'fail', label: 'Active router failure', steps: hsrpFail }],
};
