import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const d3: Lesson[] = [
  {
    id: 'd3-routing-table', domain: '3', title: 'Interpreting the routing table: codes, prefix, AD, metric, next hop, LPM', objectives: ['3.1'], scope: 'exam', minutes: 50,
    learn: ['Explain what routing means and how a router decides', 'Read every part of a show ip route entry', 'Apply longest prefix match, then administrative distance, then metric', 'Know default AD values', 'Identify the gateway of last resort'],
    intuition: `
      A routing table is a **signpost** at every junction. Each sign says "for these destinations, take this road". If several signs match, follow the **most specific** one ("Downtown, 5th Avenue" beats "Downtown" beats "All destinations"). If two signs are equally specific but came from different sources, trust the more **believable source** (administrative distance). If they came from the same source, take the **shorter road** (metric).
    `,
    technical: `
      ### Route sources
      - **Connected (C)**: networks on up/up interfaces with an IP address.
      - **Local (L)**: the router's own interface address as a /32 (IOS 15+).
      - **Static (S)**: configured manually; **S*** = candidate default.
      - **Dynamic**: learned from a routing protocol — **O** OSPF, **D** EIGRP, **R** RIP, **B** BGP; **O IA** inter-area, **O E1/E2** external.

      ### Anatomy of an entry
      ~~~text
      O        10.4.4.0/24 [110/3] via 10.0.12.2, 00:05:21, GigabitEthernet0/1
      │        │            │   │   │            │          └ outgoing interface
      │        │            │   │   │            └ age (time since learned)
      │        │            │   │   └ next-hop IP address
      │        │            │   └ metric (OSPF cost = 3)
      │        │            └ administrative distance (110)
      │        └ destination prefix / prefix length
      └ route source code
      ~~~
      Grouping lines like «10.0.0.0/8 is variably subnetted, 6 subnets, 3 masks» are headers, not routes.

      ### How the router chooses (in this order)
      1. **Longest prefix match (LPM)** — among all entries that match the destination, the one with the **longest prefix length** wins. Always first.
      2. **Administrative distance (AD)** — only when *the same prefix* (same network and length) is offered by different sources: the **lowest AD** is installed in the routing table.
      3. **Metric** — when the same protocol offers several paths to the same prefix: lowest metric wins; equal metrics → **ECMP** (load sharing, up to 4 paths by default in OSPF).

      ### Default administrative distances
      | Source | AD |
      |---|---|
      | Connected | **0** |
      | Static | **1** |
      | eBGP | 20 |
      | EIGRP (internal) | 90 |
      | **OSPF** | **110** |
      | IS-IS | 115 |
      | RIP | 120 |
      | EIGRP external | 170 |
      | iBGP | 200 |
      | DHCP default route | 254 |
      | Unusable | 255 (never installed) |

      ### Metrics (per protocol)
      OSPF: **cost** (reference bandwidth / interface bandwidth). RIP: hop count. EIGRP: composite of bandwidth and delay. Metrics are **not comparable** between protocols — that is why AD exists.

      ### Default route and gateway of last resort
      **0.0.0.0/0** matches every destination with 0 bits, so it is used only when nothing more specific matches. «Gateway of last resort is 10.0.12.2 to network 0.0.0.0». If there is no default and no match, the packet is **dropped** and an ICMP unreachable is sent.

      ### Control plane vs data plane (again)
      The routing table (RIB) is the control-plane result; CEF builds the FIB and adjacency table used by the data plane to forward each packet.
    `,
    visual: { sim: 'routing', caption: 'Start with "Static routes & LPM": see three matching entries and why the /24 wins.' },
    realWorld: `
      Engineers read routing tables daily: "why is traffic to 10.4.4.0 going via the backup link?" → maybe a more specific static route was left behind, or OSPF learned a lower cost. Floating static routes (higher AD) and summary routes interact with LPM in ways that are easy to get wrong — the exam tests exactly this.
    `,
    packet: `
      For each packet the router extracts the destination IP, finds the longest matching prefix in the FIB, decrements TTL, and uses the adjacency (next-hop MAC + outgoing interface) to build the new frame. If the next hop is not directly connected (recursive static route), the router looks up the next hop itself to find the exit interface.
    `,
    config: `
      Inspecting the table:
      ~~~ios
      R1# show ip route
      R1# show ip route 10.4.4.80          ! which entry matches this address (LPM result)
      R1# show ip route 10.4.4.0 255.255.255.0
      R1# show ip route ospf | static | connected
      R1# show ip route summary
      R1# show ip cef 10.4.4.80 detail
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show ip route
      Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP
             D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area ...
      Gateway of last resort is 10.0.12.2 to network 0.0.0.0

      S*    0.0.0.0/0 [1/0] via 10.0.12.2
            10.0.0.0/8 is variably subnetted, 7 subnets, 4 masks
      C        10.0.12.0/30 is directly connected, GigabitEthernet0/1
      L        10.0.12.1/32 is directly connected, GigabitEthernet0/1
      S        10.4.0.0/16 [1/0] via 10.0.12.2
      O        10.4.4.0/24 [110/3] via 10.0.13.2, 00:01:12, GigabitEthernet0/2
      O        10.4.4.80/32 [110/4] via 10.0.12.2, 00:01:12, GigabitEthernet0/1
      ~~~
      Exercise: a packet to **10.4.4.80** uses the /32 via 10.0.12.2; to **10.4.4.81** the /24 via 10.0.13.2; to **10.4.9.1** the /16 static via 10.0.12.2; to **8.8.8.8** the default.
    `,
    troubleshoot: `
      - Unexpected path → look for a **more specific** route (LPM beats AD).
      - Route missing even though configured → next hop unreachable (static) or adjacency down (OSPF); a lower-AD route to the same prefix may hide it (check «show ip route X» and «show ip ospf database»).
      - "% Network not in table" → no match except perhaps the default.
      - Return traffic failing → the far router lacks a route back.
    `,
    traps: [
      'Order of decision: **LPM first**, then AD, then metric.',
      'AD compares **routes to the same prefix** from different sources only.',
      'In «[110/3]» the first number is **AD**, the second is **metric**.',
      'Connected 0, static 1, OSPF 110, EIGRP 90, RIP 120, eBGP 20, iBGP 200.',
      'L routes are /32 host routes for the router\'s own interface addresses.',
    ],
    quiz: [
      q('drt1', '3.1', 'A router has «S 10.0.0.0/8 [1/0] via A», «O 10.1.0.0/16 [110/20] via B» and «O 10.1.1.0/24 [110/50] via C». Where is a packet to 10.1.1.7 sent?', [['A — static has the lowest AD', 'AD is only compared for the same prefix; LPM comes first.'], ['B — the /16 has the lowest OSPF metric', 'Metric only compares the same prefix.'], ['C — the /24 is the longest match', 'Correct.'], ['Load-balanced across all three', 'Different prefixes are never load-balanced together.']], 2),
      q('drt2', '3.1', 'In «O 172.16.5.0/24 [110/65] via 10.0.0.2, 00:12:33, Serial0/0/0», what is 65?', [['Administrative distance', '110 is the AD.'], ['OSPF cost (metric)', 'Correct.'], ['Hop count', 'OSPF does not use hop count.'], ['Age in seconds', 'Age is 00:12:33.']], 1),
      q('drt3', '3.1', 'OSPF and a static route both offer 192.168.50.0/24. The static route is configured with AD 1. Which is installed?', [['OSPF, because it is dynamic', 'AD decides; 1 < 110.'], ['The static route', 'Correct.'], ['Both, load balancing', 'Only the lowest AD is installed for the same prefix.'], ['Neither', 'No.']], 1),
      q('drt4', '3.1', 'What is the default AD of OSPF?', [['90', 'EIGRP.'], ['100', 'Not a default AD for these protocols.'], ['110', 'Correct.'], ['120', 'RIP.']], 2),
    ],
    drag: [match('drtd1', '3.1', 'Match each route source to its default administrative distance.', [['Connected', '0'], ['Static', '1'], ['eBGP', '20'], ['EIGRP', '90'], ['OSPF', '110'], ['RIP', '120']], 'Lower AD = more trusted.'), order('drtd2', '3.1', 'Order the criteria a router uses to choose a route.', ['Longest prefix match', 'Lowest administrative distance (same prefix)', 'Lowest metric (same prefix, same protocol)', 'Equal metrics → load balance (ECMP)'], 'Prefix length is always the first and most important criterion.')],
    lab: { task: 'Using the routing table shown in Verification, state the next hop for 10.4.4.80, 10.4.4.81, 10.4.200.1, 10.0.12.1 and 9.9.9.9, and justify each.', solution: '10.4.4.80 → 10.0.12.2 (/32 OSPF host route). 10.4.4.81 → 10.0.13.2 (/24 OSPF). 10.4.200.1 → 10.0.12.2 (/16 static). 10.0.12.1 → local (L route, the router itself). 9.9.9.9 → 10.0.12.2 (default route).', link: { label: 'Open the routing simulation', to: '#sim-routing' } },
    summary: ['Codes: C, L, S, S*, O, D, R, B.', 'Entry = prefix/len [AD/metric] via next hop, age, interface.', 'Choose: LPM → AD → metric → ECMP.', 'AD: 0, 1, 20, 90, 110, 115, 120, 170, 200, 254.', 'Default route 0.0.0.0/0 = gateway of last resort.'],
    cards: [['First criterion in route selection', 'Longest prefix match.'], ['In [110/20], which is the AD?', '110.'], ['AD of a static route', '1.'], ['AD of RIP', '120.']],
    refs: [BLUEPRINT, rfc(1812, 'Requirements for IP Version 4 Routers')],
  },
  {
    id: 'd3-static', domain: '3', title: 'IPv4 and IPv6 static routing: default, network, host and floating routes', objectives: ['3.2'], scope: 'exam', minutes: 50,
    learn: ['Configure static routes with next hop, exit interface, or both', 'Configure default, network, host and floating static routes', 'Configure IPv6 static routes including link-local next hops', 'Troubleshoot static routes that do not install or do not work'],
    intuition: `
      Static routes are directions you write on a card for the router: "to reach the warehouse, go via the north gate". They never change by themselves — perfect for simple, stable paths, dangerous if the road closes, unless you also write a **backup card** with lower priority (floating static).
    `,
    technical: `
      ### Syntax
      ~~~text
      ip route <network> <mask> {<next-hop-ip> | <exit-interface> [<next-hop-ip>]} [<AD>] [permanent] [name <text>]
      ipv6 route <prefix>/<len> {<next-hop> | <exit-interface> [<next-hop>]} [<AD>]
      ~~~
      | Form | Example | Notes |
      |---|---|---|
      | Next-hop | «ip route 10.4.0.0 255.255.0.0 10.0.12.2» | **Recursive**: router looks up 10.0.12.2 to find the exit interface |
      | Directly attached (exit interface) | «ip route 10.4.0.0 255.255.0.0 s0/0/0» | Fine on point-to-point links; on Ethernet the router ARPs for every destination (relies on proxy ARP) — avoid |
      | Fully specified | «ip route 10.4.0.0 255.255.0.0 g0/1 10.0.12.2» | Interface + next hop; required for IPv6 link-local next hops |

      ### Types (objective 3.2)
      - **Network route**: to a subnet, e.g. 10.4.4.0/24.
      - **Host route**: /32 (IPv4) or /128 (IPv6), e.g. to one server or a loopback.
      - **Default route**: 0.0.0.0/0 or ::/0 — "everything else" (stub sites, Internet edge).
      - **Floating static route**: a backup static route with an **AD higher** than the primary route (e.g. 115 or 130 behind OSPF\'s 110, or 5 behind another static\'s 1). It "floats" out of the table and is installed only when the primary disappears.
      - **Summary static route**: covers several contiguous subnets.

      ### When a static route is installed
      - A next-hop static route is installed only if the next hop is **reachable** (recursive lookup succeeds).
      - An exit-interface route is installed only if the interface is **up/up**.
      - If the next hop becomes unreachable (interface down), the route is removed. But if the failure is beyond the next hop (the far router dies while the link stays up), a static route **cannot detect it** — use IP SLA tracking or a dynamic protocol.

      ### IPv6 static routes
      - Need «ipv6 unicast-routing».
      - Next hop can be the neighbour's **global** address or its **link-local** address; a link-local next hop **requires the exit interface** too (link-locals are only unique per link).
      ~~~ios
      R1(config)# ipv6 route 2001:db8:4::/64 2001:db8:12::2
      R1(config)# ipv6 route 2001:db8:4::/64 g0/1 fe80::2
      R1(config)# ipv6 route ::/0 2001:db8:12::2
      R1(config)# ipv6 route 2001:db8:4::/64 2001:db8:13::2 120     ! floating
      R1(config)# ipv6 route 2001:db8:4::80/128 2001:db8:12::2      ! host route
      ~~~
    `,
    visual: { sim: 'routing', caption: 'The "Static routes & LPM" and "Default route" scenarios use exactly these route types.' },
    realWorld: `
      Branch offices often have a single default static route to the WAN router or ISP, plus a floating static via a 4G/LTE backup. The HQ/edge router has static routes for the branch summaries, redistributed into OSPF. Host routes are used to steer traffic for one server or a monitoring IP.
    `,
    packet: `
      With a recursive static route, the forwarding table (CEF) resolves the next hop once and pre-builds the adjacency, so forwarding is fast. With an exit-interface-only route on Ethernet, the router treats every destination as directly connected and ARPs for each one — large ARP tables and reliance on proxy ARP.
    `,
    config: `
      ~~~ios
      ! Network route via next hop
      R1(config)# ip route 10.4.4.0 255.255.255.0 10.0.13.2
      ! Host route
      R1(config)# ip route 10.4.4.80 255.255.255.255 10.0.12.2
      ! Default route
      R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
      ! Floating static (backup behind OSPF, AD 110)
      R1(config)# ip route 10.4.4.0 255.255.255.0 10.0.99.2 130
      ! Fully specified
      R1(config)# ip route 10.5.0.0 255.255.0.0 g0/2 10.0.13.2
      ! Remove
      R1(config)# no ip route 10.4.4.0 255.255.255.0 10.0.13.2
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show ip route static
      S*    0.0.0.0/0 [1/0] via 203.0.113.1
      S        10.4.4.0/24 [1/0] via 10.0.13.2
      S        10.4.4.80/32 [1/0] via 10.0.12.2
      R1# show ip route 10.4.4.0
      Routing entry for 10.4.4.0/24
        Known via "static", distance 1, metric 0
      R1# show running-config | include ip route
      R1# show ipv6 route static
      ~~~
      A floating static route does **not** appear in «show ip route» while the primary exists — check the running-config.
    `,
    troubleshoot: `
      | Problem | Cause |
      |---|---|
      | Static route not in table | next hop not reachable / exit interface down / typo in mask («%Inconsistent address and mask» if host bits set) |
      | Floating route never used | AD not higher than primary? or primary does not disappear (failure beyond next hop) |
      | Floating route always used | AD lower than the primary\'s AD |
      | Traffic reaches destination, replies never return | missing static route back on the far router |
      | IPv6 static with link-local rejected | exit interface not specified |
      | Routing loop | two routers point default routes at each other |
    `,
    traps: [
      'Floating static = **higher AD** than the primary route (e.g. > 110 to back up OSPF).',
      'Network address in «ip route» must have host bits zero: «ip route 10.4.4.1 255.255.255.0 …» → **%Inconsistent address and mask**.',
      'IPv6 link-local next hop requires the **exit interface**.',
      'Static routes cannot detect failures beyond a still-up next hop.',
      'Default route: «ip route 0.0.0.0 0.0.0.0 <next-hop>»; IPv6: «ipv6 route ::/0 <next-hop>».',
    ],
    quiz: [
      q('dsr1', '3.2', 'OSPF learns 172.16.0.0/16. Which static route acts as a backup that is used only if the OSPF route disappears?', [['ip route 172.16.0.0 255.255.0.0 10.1.1.2', 'AD 1 would replace the OSPF route.'], ['ip route 172.16.0.0 255.255.0.0 10.1.1.2 100', 'AD 100 < 110 still beats OSPF.'], ['ip route 172.16.0.0 255.255.0.0 10.1.1.2 120', 'AD 120 > 110: floating static.'], ['ip route 172.16.0.0 255.255.255.0 10.1.1.2 120', 'Different prefix (/24) — LPM would prefer it for 172.16.0.x.']], 2),
      q('dsr2', '3.2', 'Which IPv6 static route is valid?', [['ipv6 route 2001:db8:5::/64 fe80::2', 'A link-local next hop needs an exit interface.'], ['ipv6 route 2001:db8:5::/64 g0/1 fe80::2', 'Correct.'], ['ipv6 route 2001:db8:5:: 255.255.255.0 2001:db8:1::2', 'IPv6 uses prefix-length notation.'], ['ip route 2001:db8:5::/64 2001:db8:1::2', 'IPv6 routes use the ipv6 route command.']], 1),
      q('dsr3', '3.2', 'What is a host route?', [['A route to 0.0.0.0/0', 'Default route.'], ['A route with a /32 (IPv4) or /128 (IPv6) prefix', 'Correct.'], ['A route learned from a host', 'No.'], ['A connected route', 'Connected routes are subnets.']], 1),
      q('dsr4', '3.2', 'R1 has «ip route 10.9.0.0 255.255.0.0 10.0.12.2». The interface toward 10.0.12.2 goes down. What happens?', [['The route stays and traffic is dropped', 'Next-hop routes are removed when the next hop becomes unreachable.'], ['The route is removed from the routing table', 'Correct.'], ['The router uses proxy ARP', 'Irrelevant.'], ['The route changes to the default route', 'No such behaviour.']], 1),
    ],
    drag: [match('dsrd1', '3.2', 'Match each static route to its type.', [['ip route 0.0.0.0 0.0.0.0 10.0.0.1', 'Default route'], ['ip route 10.1.1.10 255.255.255.255 10.0.0.1', 'Host route'], ['ip route 10.1.1.0 255.255.255.0 10.0.0.1', 'Network route'], ['ip route 10.1.1.0 255.255.255.0 10.0.9.1 130', 'Floating static route'], ['ipv6 route ::/0 2001:db8::1', 'IPv6 default route']], 'Type is determined by prefix length and AD.')],
    lab: { task: 'Terminal Lab "Static routing": on R1 configure a network route to 10.4.4.0/24 via 10.0.13.2, a host route to 10.4.4.80 via 10.0.12.2, a default route via 10.0.12.2, and a floating static backup for 10.4.4.0/24 via 10.0.12.2 with AD 5. Check which routes appear in the table.', solution: '~~~ios\nconfigure terminal\nip route 10.4.4.0 255.255.255.0 10.0.13.2\nip route 10.4.4.80 255.255.255.255 10.0.12.2\nip route 0.0.0.0 0.0.0.0 10.0.12.2\nip route 10.4.4.0 255.255.255.0 10.0.12.2 5\nend\nshow ip route\n~~~\nThe AD-5 floating route is not shown while the AD-1 route via 10.0.13.2 is valid. Shut G0/2 to watch it take over.', link: { label: 'Open the Terminal Lab', to: '#terminal-static' } },
    summary: ['ip route net mask next-hop|interface [AD]; ipv6 route prefix/len next-hop [AD].', 'Default, network, host (/32, /128), floating (higher AD).', 'Installed only if next hop reachable / interface up.', 'IPv6 link-local next hop needs exit interface.', 'Static routes cannot detect remote failures.'],
    cards: [['IPv4 default static route', '«ip route 0.0.0.0 0.0.0.0 <next hop>».'], ['Floating static backing up OSPF needs AD…', 'Greater than 110.'], ['IPv6 static with link-local next hop requires…', 'The outgoing interface as well.']],
    refs: [BLUEPRINT, rfc(8200, 'IPv6'), rfc(4861, 'Neighbor Discovery')],
  },
  {
    id: 'd3-ospf-concepts', domain: '3', title: 'OSPF concepts: link-state, router ID, neighbors, LSAs, cost and areas', objectives: ['3.3'], scope: 'exam', minutes: 50,
    learn: ['Explain link-state routing and SPF', 'Determine the OSPF router ID', 'List neighbour requirements and adjacency states', 'Know LSA types 1 and 2, the LSDB, and areas', 'Calculate OSPF cost and change the reference bandwidth'],
    intuition: `
      Distance-vector protocols are rumours: "my neighbour says the city is 3 hops away". Link-state (OSPF) is a **map**: every router describes its own roads, the descriptions are copied to everyone, and each router draws the complete map and computes the shortest path itself with Dijkstra's algorithm.
    `,
    technical: `
      ### OSPF essentials
      - **Open Shortest Path First**, link-state, IETF standard. **OSPFv2** = IPv4 (RFC 2328); **OSPFv3** = IPv6 (and IPv4 with address families) (RFC 5340).
      - Runs directly over IP, **protocol 89**. Multicast **224.0.0.5** (AllSPFRouters) and **224.0.0.6** (AllDRouters); IPv6 FF02::5 / FF02::6.
      - Metric: **cost**. AD **110**.
      - Classless, supports VLSM, fast convergence, ECMP (4 paths by default).

      ### Router ID (objective 3.3.d)
      A 32-bit number in dotted decimal, unique per router. Chosen in this order:
      1. Manually configured «router-id».
      2. Highest IP address of an **up loopback** interface.
      3. Highest IP address of any **up physical** interface.
      Chosen when the OSPF process starts; changing it requires «clear ip ospf process» (or reload). Duplicate RIDs break adjacencies/LSDB. Best practice: set it manually (often equal to a loopback).

      ### Neighbour discovery and requirements (3.3.a)
      Hello packets every **10 s** (dead interval **40 s**) on broadcast/point-to-point networks. To become neighbours, routers must match:
      - **Area ID**
      - **Subnet and mask** of the connecting interfaces (on broadcast/p2p Ethernet)
      - **Hello and dead timers**
      - **Authentication** (excluded from the blueprint objective, but it must match)
      - **Stub area flags**
      - Unique router IDs
      - (MTU must match to pass the DBD exchange; mismatched MTU → stuck in **ExStart/Exchange**)
      - Interfaces must not be **passive** (passive = advertise the network but send no Hellos).

      ### Neighbour states
      **Down → Init** (Hello received, my RID not yet in it) **→ 2-Way** (bidirectional; DR/BDR elected here; DROthers stay at 2-Way with each other) **→ ExStart** (master/slave for DBD exchange) **→ Exchange** (DBDs = LSDB summaries) **→ Loading** (LSR/LSU for missing LSAs) **→ Full** (LSDBs synchronised = adjacency).

      ### Packet types
      1 Hello, 2 DBD (Database Description), 3 LSR (Link-State Request), 4 LSU (Link-State Update, carries LSAs), 5 LSAck.

      ### LSAs and the LSDB
      - **Type 1 Router LSA**: every router describes its links in the area.
      - **Type 2 Network LSA**: generated by the **DR** for a multi-access segment.
      - Type 3 Summary (by ABRs between areas), Type 5 External (by ASBRs) — awareness.
      - All routers in an area have an **identical LSDB**. LSAs are refreshed every 30 min; aged out after 60 min (MaxAge).

      ### Areas
      Single-area OSPF uses **area 0 (backbone)** — the blueprint scope. Multi-area designs connect all areas to area 0 via **ABRs** to limit LSA flooding and SPF calculation.

      ### Cost
      **cost = reference bandwidth / interface bandwidth**, minimum 1. Default reference **100 Mbps**:
      | Interface | Default cost | With «auto-cost reference-bandwidth 100000» (100 Gbps) |
      |---|---|---|
      | 10 Mbps | 10 | 10000 |
      | FastEthernet 100 Mbps | **1** | 1000 |
      | GigabitEthernet 1 Gbps | **1** (!) | 100 |
      | 10 Gbps | **1** (!) | 10 |
      With the default, every interface ≥ 100 Mbps costs 1 — OSPF cannot tell 100 Mbps from 10 Gbps. Raise the reference bandwidth **on all routers**, or set «ip ospf cost» per interface. Route cost = sum of outgoing interface costs along the path.
    `,
    visual: { sim: 'routing', caption: 'Choose "OSPF route learning": Hellos, FULL adjacencies, LSA flooding and SPF results; then "Link failure & reconvergence".' },
    realWorld: `
      OSPF is the most common enterprise IGP. Campus distribution/core and WAN routers run OSPF in area 0 (small/medium) or multiple areas (large). Engineers standardise router IDs on loopbacks, raise the reference bandwidth to 100 Gbps, use point-to-point network type on routed links and passive-interface on user-facing SVIs.
    `,
    packet: `
      Hello contents: router ID, area ID, network mask, hello/dead intervals, router priority, DR and BDR addresses, list of neighbours seen, authentication, options/stub flags. A router sees its own RID in a neighbour's Hello → bidirectional (2-Way).
    `,
    config: `
      Concepts in commands (full configuration next lesson):
      ~~~ios
      R1(config)# router ospf 1                       ! process ID: locally significant
      R1(config-router)# router-id 1.1.1.1
      R1(config-router)# auto-cost reference-bandwidth 100000   ! Mbps — same on all routers
      R1(config)# interface g0/2
      R1(config-if)# ip ospf cost 10
      R1(config-if)# ip ospf hello-interval 10
      R1(config-if)# ip ospf dead-interval 40
      R1# clear ip ospf process                       ! apply a new router ID
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show ip ospf                       ! router ID, reference bandwidth, areas
      R1# show ip ospf interface g0/1        ! cost, timers, network type, DR/BDR, neighbours
      R1# show ip ospf neighbor              ! states
      R1# show ip ospf database              ! LSDB (Type 1 router, Type 2 network LSAs)
      ~~~
    `,
    troubleshoot: `
      | Symptom | Cause |
      |---|---|
      | No neighbour at all | different subnet/area/timers, passive interface, ACL blocking protocol 89, interface down |
      | Stuck in INIT | one-way Hellos (ACL/filter, Layer 2 issue) |
      | Stuck in EXSTART/EXCHANGE | **MTU mismatch** (or duplicate RID) |
      | 2-WAY between DROthers | normal on broadcast segments |
      | Suboptimal path | default reference bandwidth makes all fast links cost 1 |
      | "%OSPF-4-DUP_RTRID" | duplicate router ID |
    `,
    traps: [
      'RID: manual → highest **loopback** IP → highest active physical IP.',
      'Hello/dead **10/40 s** (broadcast, p2p). Must match.',
      'OSPF uses **IP protocol 89**, multicast 224.0.0.5 and 224.0.0.6.',
      'Stuck in ExStart/Exchange = **MTU mismatch**.',
      'Default reference bandwidth **100 Mbps** → 1G and 10G both cost 1.',
      'Process ID is **locally significant** (need not match); **area** must match.',
    ],
    quiz: [
      q('doc1', '3.3', 'R1 has no router-id configured, Loopback0 10.1.1.1, Loopback1 10.2.2.2 and G0/0 192.168.1.1. What is its OSPF router ID?', [['192.168.1.1', 'Loopbacks are preferred over physical interfaces.'], ['10.2.2.2', 'Highest loopback IP.'], ['10.1.1.1', 'Lower loopback.'], ['0.0.0.0', 'Only if no interfaces are up.']], 1),
      q('doc2', '3.3', 'Two OSPF routers are stuck in EXSTART. What is the most likely cause?', [['Area mismatch', 'Area mismatch prevents neighbourship before 2-Way.'], ['MTU mismatch', 'Correct.'], ['Hello timer mismatch', 'Prevents neighbourship entirely.'], ['Process ID mismatch', 'Process IDs need not match.']], 1),
      q('doc3', '3.3', 'With the default reference bandwidth, what is the OSPF cost of a 10 Gbps interface?', [['1', 'Correct: 100/10000 < 1, rounded up to the minimum 1.'], ['10', 'That is a 10 Mbps interface.'], ['0', 'Minimum cost is 1.'], ['100', 'With reference 1 Tbps maybe; not default.']], 0),
      q('doc4', '3.3', 'Which parameter does NOT need to match for OSPF neighbours to form?', [['Area ID', 'Must match.'], ['Hello/dead intervals', 'Must match.'], ['Process ID', 'Locally significant — can differ.'], ['Subnet mask on the link', 'Must match on broadcast/p2p networks.']], 2),
    ],
    drag: [order('docd1', '3.3', 'Order the OSPF neighbour states from first to last.', ['Down', 'Init', '2-Way', 'ExStart', 'Exchange', 'Loading', 'Full'], 'DR/BDR election happens at 2-Way; LSDB sync happens in Exchange/Loading.')],
    lab: { task: 'Explain, for each pair, whether an adjacency forms: (a) R1 area 0, R2 area 1 on the same link; (b) R1 hello 10, R2 hello 5; (c) R1 process 1, R2 process 99; (d) R1 G0/0 passive.', solution: '(a) No — area mismatch. (b) No — timer mismatch. (c) Yes — process ID is local. (d) No — a passive interface sends no Hellos (the network is still advertised).' },
    summary: ['Link-state: LSAs flooded, identical LSDB, SPF per router.', 'RID: manual > highest loopback > highest physical.', 'Neighbours must match area, subnet, timers, auth, stub; MTU for Full.', 'States Down→Init→2-Way→ExStart→Exchange→Loading→Full.', 'Cost = ref BW / interface BW (default 100 Mbps).'],
    cards: [['OSPF IP protocol number', '89.'], ['OSPF multicast addresses', '224.0.0.5 (all), 224.0.0.6 (DR/BDR).'], ['Default hello/dead on Ethernet', '10 s / 40 s.'], ['RID selection order', 'router-id > highest loopback IP > highest active interface IP.']],
    refs: [rfc(2328, 'OSPF Version 2'), rfc(5340, 'OSPF for IPv6'), BLUEPRINT],
  },
  {
    id: 'd3-ospf-config', domain: '3', title: 'Configuring single-area OSPFv2 and OSPFv3: p2p, broadcast, DR/BDR, verification', objectives: ['3.3'], scope: 'exam', minutes: 55,
    learn: ['Enable OSPFv2 with network statements or interface commands', 'Use passive-interface and default-information originate', 'Explain broadcast vs point-to-point network types and DR/BDR election', 'Configure OSPFv3 for IPv6', 'Verify and troubleshoot OSPF'],
    intuition: `
      On a shared LAN with ten routers, if every router exchanged its full map with every other, there would be 45 conversations. Instead the routers elect a **DR (Designated Router)** — a meeting chair — and a deputy (**BDR**); everyone sends updates to the chair, who redistributes them. On a point-to-point link there are only two routers, so no chair is needed.
    `,
    technical: `
      ### Enabling OSPFv2
      **Method 1 — network statements** (matches interface IPs with a wildcard):
      ~~~ios
      router ospf 1
       router-id 1.1.1.1
       network 10.1.1.0 0.0.0.255 area 0
       network 10.0.12.0 0.0.0.3 area 0
      ~~~
      The network command does **not** advertise "that network" as such — it **enables OSPF on any interface whose IP matches**, and then that interface's subnet is advertised. «network 10.1.1.1 0.0.0.0 area 0» matches exactly one interface; «network 0.0.0.0 255.255.255.255 area 0» matches all.

      **Method 2 — interface configuration** (clearer):
      ~~~ios
      interface g0/0
       ip ospf 1 area 0
      ~~~
      ### passive-interface
      Stops sending Hellos (no neighbours) on the interface but still **advertises its subnet**. Use on LAN interfaces with only hosts (security and efficiency). «passive-interface default» + «no passive-interface g0/1» for router links.

      ### Default route into OSPF
      «default-information originate» on the edge router advertises a default (O*E2) if it has one in its table (add «always» to advertise regardless).

      ### Network types (3.3.b, 3.3.c)
      | Type | Default on | DR/BDR | Hello/Dead | Neighbour state shown |
      |---|---|---|---|---|
      | **Broadcast** | Ethernet | **Yes** | 10/40 | FULL/DR, FULL/BDR, FULL/DROTHER, 2WAY/DROTHER |
      | **Point-to-point** | serial (HDLC/PPP), «ip ospf network point-to-point» | **No** | 10/40 | FULL/  - |
      | NBMA | Frame Relay (legacy) | Yes | 30/120 | |
      Configuring point-to-point on Ethernet links between exactly two routers removes the DR election wait and the Type 2 LSA → faster, simpler. Both ends must match.

      ### DR/BDR election (broadcast networks)
      1. Highest **interface OSPF priority** (default **1**, range 0–255). **Priority 0 = never DR/BDR**.
      2. Tie → highest **router ID**.
      - Election is **non-preemptive**: a new router with a higher priority does not take over until the DR fails (or OSPF is reset). The BDR becomes DR, and a new BDR is elected.
      - DROthers form **FULL** adjacencies with DR and BDR only and stay **2-WAY** with each other.
      - DROthers send updates to **224.0.0.6** (DR/BDR); the DR floods to **224.0.0.5**.
      - DR/BDR are per **segment** (interface), not per router.

      ### OSPFv3 (IPv6)
      - Runs per interface (no network command), uses **link-local** addresses for neighbours and next hops.
      - Needs a **32-bit router ID**: if the router has no IPv4 address, configure «router-id» manually.
      ~~~ios
      ipv6 unicast-routing
      ipv6 router ospf 1
       router-id 1.1.1.1
      interface g0/0
       ipv6 address 2001:db8:12::1/64
       ipv6 ospf 1 area 0
      ~~~
      (Newer IOS also supports «router ospfv3 1» with address families.)
    `,
    visual: { md: '~~~text\n Broadcast segment (Ethernet switch), priorities in brackets:\n     R1 [1] RID 1.1.1.1      R2 [1] RID 2.2.2.2      R3 [100] RID 3.3.3.3      R4 [0] RID 4.4.4.4\n        │                       │                       │                         │\n   ─────┴───────────────────────┴───────── SW ──────────┴─────────────────────────┴─────\n   Election: R3 = DR (highest priority 100), R2 = BDR (tie at 1 → highest RID), R1 = DROTHER, R4 never (priority 0)\n   R1 neighbours: R3 FULL/DR, R2 FULL/BDR, R4 2WAY/DROTHER\n~~~', caption: 'DR/BDR election example.' },
    realWorld: `
      Typical template: «router ospf 1», «router-id <loopback IP>», «auto-cost reference-bandwidth 100000», «passive-interface default», «no passive-interface» on uplinks, «ip ospf 1 area 0» on interfaces, «ip ospf network point-to-point» on routed /30–/31 links, and «default-information originate» on Internet edge routers.
    `,
    packet: `
      On a broadcast segment, when R1 learns a change it sends an LSU to **224.0.0.6** — only the DR and BDR process it. The DR then floods the LSU to **224.0.0.5** so all routers update, and they acknowledge. With point-to-point network type, updates go directly to the single neighbour (224.0.0.5).
    `,
    config: `
      Complete single-area example (R1):
      ~~~ios
      R1(config)# interface loopback0
      R1(config-if)# ip address 1.1.1.1 255.255.255.255
      R1(config-if)# interface g0/0
      R1(config-if)# ip address 10.1.1.1 255.255.255.0           ! LAN with hosts
      R1(config-if)# interface g0/1
      R1(config-if)# ip address 10.0.12.1 255.255.255.252        ! link to R2
      R1(config-if)# ip ospf network point-to-point
      R1(config-if)# exit
      R1(config)# router ospf 1
      R1(config-router)# router-id 1.1.1.1
      R1(config-router)# auto-cost reference-bandwidth 100000
      R1(config-router)# passive-interface g0/0
      R1(config-router)# network 10.1.1.0 0.0.0.255 area 0
      R1(config-router)# network 10.0.12.0 0.0.0.3 area 0
      R1(config-router)# network 1.1.1.1 0.0.0.0 area 0
      R1(config-router)# default-information originate
      ! Influence DR election on a LAN interface:
      R1(config)# interface g0/2
      R1(config-if)# ip ospf priority 100      ! 0 = never DR/BDR
      ~~~
      Undo: «no network …», «no router ospf 1», «no passive-interface g0/0».
    `,
    verify: `
      ~~~ios
      R1# show ip ospf neighbor
      Neighbor ID     Pri   State           Dead Time   Address         Interface
      2.2.2.2           0   FULL/  -        00:00:35    10.0.12.2       GigabitEthernet0/1
      3.3.3.3         100   FULL/DR         00:00:38    10.9.9.3        GigabitEthernet0/2
      R1# show ip ospf interface brief
      Interface    PID   Area   IP Address/Mask    Cost  State Nbrs F/C
      Lo0          1     0      1.1.1.1/32         1     LOOP  0/0
      Gi0/0        1     0      10.1.1.1/24        100   DR    0/0
      Gi0/1        1     0      10.0.12.1/30       100   P2P   1/1
      R1# show ip protocols                   ! RID, networks, passive interfaces, sources
      R1# show ip route ospf
      R1# show ip ospf interface g0/2         ! priority, DR/BDR, timers, network type
      R1# show ipv6 ospf neighbor
      R1# show ipv6 route ospf
      ~~~
    `,
    troubleshoot: `
      Use a checklist when OSPF neighbours are missing or stuck:
      1. Interfaces up/up and IPs in the same subnet? («show ip interface brief»)
      2. OSPF enabled on the interface? («show ip ospf interface brief»; wrong wildcard in network statement is common)
      3. Passive? («show ip protocols»)
      4. Area, timers, network type, authentication match? («show ip ospf interface»)
      5. Duplicate RID? MTU? («show ip ospf», logs)
      6. ACL blocking protocol 89 or multicast?
      Routes missing although neighbours are FULL → network not advertised (not enabled on that interface), filtered, or a better route from another source (lower AD).
    `,
    traps: [
      'The «network» command uses a **wildcard mask** and enables OSPF on matching **interfaces**.',
      '**Passive** interfaces are still advertised; they just form no neighbours.',
      'DR election: highest **priority**, then highest **RID**; priority **0** = never; **non-preemptive**.',
      'DROthers are **2-WAY** with each other — normal.',
      'Point-to-point network type: **no DR/BDR**; state shows «FULL/  -».',
      'OSPFv3 is enabled **per interface** and needs a 32-bit RID.',
    ],
    quiz: [
      q('dof1', '3.3', 'Which command enables OSPF area 0 on interface G0/1 with IP 10.0.12.1/30 and no other interface?', [['network 10.0.12.0 255.255.255.252 area 0', 'Uses a subnet mask instead of a wildcard — IOS accepts but interprets it as a wildcard, matching unintended addresses.'], ['network 10.0.12.1 0.0.0.0 area 0', 'Matches exactly that interface IP.'], ['network 10.0.0.0 0.255.255.255 area 0', 'Matches every 10.x interface.'], ['ip ospf area 0 under router ospf', 'Wrong mode/syntax.']], 1),
      q('dof2', '3.3', 'Four routers share an Ethernet segment; all priorities are default. RIDs: 1.1.1.1, 2.2.2.2, 3.3.3.3, 4.4.4.4. Which router becomes DR (all started together)?', [['1.1.1.1', 'Lowest RID loses.'], ['4.4.4.4', 'Highest RID wins when priorities tie.'], ['3.3.3.3', 'Becomes BDR.'], ['None — Ethernet is point-to-point', 'Ethernet defaults to broadcast.']], 1),
      q('dof3', '3.3', 'R1 shows neighbour R3 in state 2WAY/DROTHER. What does it mean?', [['A problem — adjacency failed', 'Normal between two DROthers.'], ['Both R1 and R3 are DROthers on that segment; this is normal', 'Correct.'], ['MTU mismatch', 'That causes ExStart/Exchange.'], ['R3 is passive', 'Passive interfaces show no neighbour at all.']], 1),
      q('dof4', '3.3', 'What does «passive-interface g0/0» do?', [['Removes G0/0\'s network from OSPF', 'The network is still advertised.'], ['Stops Hellos on G0/0 but still advertises its subnet', 'Correct.'], ['Makes G0/0 never DR', 'That is priority 0.'], ['Disables OSPF on all interfaces except G0/0', 'No.']], 1),
      q('dof5', '3.3', 'Two routers connected by Ethernet are both configured with «ip ospf network point-to-point». What changes?', [['They elect a DR faster', 'No DR is elected on p2p.'], ['No DR/BDR election; neighbour state shows FULL/-', 'Correct.'], ['Hello timer becomes 30 s', 'p2p keeps 10/40.'], ['They cannot form an adjacency on Ethernet', 'They can.']], 1),
    ],
    drag: [match('dofd1', '3.3', 'Match each command to its effect.', [['router-id 1.1.1.1', 'Sets the OSPF router ID'], ['passive-interface g0/0', 'Advertise subnet, no Hellos'], ['ip ospf priority 0', 'Never become DR/BDR'], ['default-information originate', 'Advertise a default route into OSPF'], ['ip ospf network point-to-point', 'No DR/BDR on this link'], ['auto-cost reference-bandwidth 100000', 'Change cost calculation base']], 'Core OSPF configuration knobs for the exam.')],
    lab: { task: 'Terminal Lab "Single-area OSPF": configure OSPF process 1 with router-id 1.1.1.1, enable G0/0 (LAN, passive) and G0/1 (link to R2, point-to-point) in area 0, and confirm a FULL neighbour and an OSPF route to 10.4.4.0/24.', solution: '~~~ios\nconfigure terminal\ninterface g0/1\n ip ospf network point-to-point\nrouter ospf 1\n router-id 1.1.1.1\n passive-interface g0/0\n network 10.1.1.0 0.0.0.255 area 0\n network 10.0.12.0 0.0.0.3 area 0\nend\nshow ip ospf neighbor\nshow ip route ospf\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-ospf' } },
    summary: ['network <ip> <wildcard> area <id> or ip ospf <pid> area <id>.', 'passive-interface: advertise, no Hellos.', 'Broadcast → DR/BDR (priority, then RID; non-preemptive; 0 = never). P2P → none.', 'default-information originate for a default route.', 'OSPFv3: ipv6 router ospf + ipv6 ospf <pid> area <id> on interfaces.'],
    cards: [['Default OSPF interface priority', '1.'], ['Priority that prevents DR/BDR role', '0.'], ['Neighbour state between two DROthers', '2-WAY.'], ['Command to advertise a default route in OSPF', '«default-information originate».']],
    refs: [rfc(2328, 'OSPF Version 2'), rfc(5340, 'OSPF for IPv6'), BLUEPRINT],
  },
  {
    id: 'd3-fhrp', domain: '3', title: 'First Hop Redundancy: interpreting HSRP and VRRP status', objectives: ['3.4'], scope: 'exam', minutes: 40,
    learn: ['Explain why hosts need a redundant default gateway', 'Describe HSRP roles, priority, preemption, timers, virtual IP/MAC', 'Describe VRRP and compare it with HSRP (and GLBP awareness)', 'Interpret show standby and show vrrp output'],
    intuition: `
      Hosts have one default gateway address. If that router dies, every host is stranded even though another router sits right next to it. FHRPs make two routers pretend to be **one virtual router** with a shared IP and MAC; one does the work, the other watches and takes over if the first goes silent.
    `,
    technical: `
      ### HSRP (Hot Standby Router Protocol, Cisco)
      - Routers in an HSRP **group** share a **virtual IP** (configured as the hosts' gateway) and a **virtual MAC**:
        - HSRPv1: **0000.0C07.ACxx** (xx = group in hex, groups 0–255), multicast 224.0.0.2, UDP 1985.
        - HSRPv2: **0000.0C9F.Fxxx** (groups 0–4095), multicast 224.0.0.102, supports IPv6 and millisecond timers.
      - Roles: **Active** (forwards traffic for the virtual MAC), **Standby** (backup), others **Listen**. States: Initial → Learn → Listen → Speak → Standby → Active.
      - Election: highest **priority** (default **100**, 0–255), tie → highest interface IP.
      - **Preemption is disabled by default**: a higher-priority router coming back does not reclaim Active unless «standby N preempt» is configured.
      - Timers: hello **3 s**, hold **10 s**.
      - **Interface tracking / object tracking** lowers priority when an uplink fails, so the other router takes over.
      - Load sharing: different groups (e.g. per VLAN) with different Active routers.

      ### VRRP (Virtual Router Redundancy Protocol, IETF — RFC 5798 VRRPv3)
      - Roles: **Master** and **Backup**.
      - Virtual MAC **0000.5E00.01xx** (xx = VRID). Multicast **224.0.0.18**, IP protocol 112.
      - Priority default **100**; the router that owns the virtual IP as a real interface address has priority **255** (address owner).
      - **Preemption enabled by default**.
      - Advertisement interval **1 s** (VRRPv3 supports centiseconds); VRRPv3 supports IPv4 and IPv6.

      ### GLBP (awareness, Cisco)
      Gateway Load Balancing Protocol: one virtual IP, **multiple virtual MACs**; an AVG answers ARP with different AVF MACs to load-balance. Not on the v2.0 objective list.

      ### Comparison
      | | HSRP | VRRP |
      |---|---|---|
      | Standard | Cisco | IETF (RFC 5798) |
      | Roles | Active / Standby | Master / Backup |
      | Virtual MAC | 0000.0C07.ACxx (v1) / 0000.0C9F.Fxxx (v2) | 0000.5E00.01xx |
      | Multicast | 224.0.0.2 (v1) / 224.0.0.102 (v2) | 224.0.0.18 |
      | Default priority | 100 | 100 (255 for address owner) |
      | Preempt default | **off** | **on** |
      | Hello | 3 s / hold 10 s | 1 s |
      | Virtual IP may equal a real interface IP | no | yes |
    `,
    visual: { sim: 'hsrp', caption: 'Watch Hellos, forwarding to the virtual MAC, and failover after the Active router dies.' },
    realWorld: `
      Every campus distribution pair runs HSRP or VRRP per user VLAN SVI (often alternating Active per VLAN for load sharing and aligning the HSRP Active with the STP root for that VLAN, so traffic does not cross the inter-switch link unnecessarily). Branches with two routers run it on the LAN side.
    `,
    packet: `
      Hosts ARP for the virtual IP; the **Active/Master** replies with the **virtual MAC**. On failover, the new Active sends **gratuitous ARP** so switches relearn the virtual MAC on its port. Hosts never change their ARP entry because the virtual MAC is the same.
    `,
    config: `
      Configuration is not in the objective wording ("interpret operational status"), but you must recognise it:
      ~~~ios
      DSW1(config)# interface vlan 10
      DSW1(config-if)# ip address 192.168.10.2 255.255.255.0
      DSW1(config-if)# standby version 2
      DSW1(config-if)# standby 10 ip 192.168.10.1
      DSW1(config-if)# standby 10 priority 110
      DSW1(config-if)# standby 10 preempt
      DSW1(config-if)# standby 10 track 1 decrement 20      ! with "track 1 interface g1/0/48 line-protocol"
      ! VRRP (IOS XE syntax, VRRPv3)
      R1(config)# fhrp version vrrp v3
      R1(config)# interface g0/0
      R1(config-if)# vrrp 1 address-family ipv4
      R1(config-if-vrrp)# address 192.168.10.1 primary
      R1(config-if-vrrp)# priority 110
      ~~~
    `,
    verify: `
      ~~~ios
      DSW1# show standby brief
                           P indicates configured to preempt.
                           |
      Interface   Grp  Pri P State   Active          Standby         Virtual IP
      Vl10        10   110 P Active  local           192.168.10.3    192.168.10.1
      Vl20        20   90  P Standby 192.168.20.3    local           192.168.20.1
      DSW1# show standby vlan 10
        State is Active
        Virtual IP address is 192.168.10.1
        Active virtual MAC address is 0000.0c9f.f00a (MAC In Use)
        Hello time 3 sec, hold time 10 sec
        Preemption enabled
        Active router is local
        Standby router is 192.168.10.3, priority 100
        Priority 110 (configured 110)
      R1# show vrrp brief
      Interface   Grp A-F Pri  Time Own Pre State   Master addr/Group addr
      Gi0/0         1 IPv4 110    0  N   Y  MASTER  192.168.10.2(local) 192.168.10.1
      ~~~
      Read: which router is Active/Master, its priority, preemption ("P"), the virtual IP, and the peer's address.
    `,
    troubleshoot: `
      - Both routers Active (split brain) → Hellos not exchanged: VLAN/trunk issue between them, ACL blocking 224.0.0.2/102 or UDP 1985, group number or version mismatch.
      - Higher-priority router is Standby after recovery → **preempt** not configured (HSRP default).
      - Failover does not happen when the uplink fails → no interface/object tracking.
      - Hosts using a real router IP as gateway → no redundancy.
    `,
    traps: [
      'HSRP preempt is **off** by default; VRRP preempt is **on**.',
      'HSRP: Active/Standby, 0000.0C07.ACxx (v1); VRRP: Master/Backup, 0000.5E00.01xx.',
      'Default priority **100**; higher wins; tie → highest IP.',
      'HSRP hello 3 s / hold 10 s.',
      'Hosts configure the **virtual IP** as default gateway.',
    ],
    quiz: [
      q('dfh1', '3.4', 'R1 (priority 110) and R2 (priority 100) run HSRP without preempt. R1 reboots; R2 becomes Active. When R1 returns, what happens?', [['R1 becomes Active immediately', 'Only with preempt.'], ['R2 stays Active; R1 becomes Standby', 'Correct — HSRP preemption is disabled by default.'], ['Both become Active', 'No.'], ['R1 becomes Listen', 'With two routers it becomes Standby.']], 1),
      q('dfh2', '3.4', 'Which virtual MAC belongs to VRRP group 5?', [['0000.0C07.AC05', 'HSRPv1 group 5.'], ['0000.5E00.0105', 'Correct.'], ['0000.0C9F.F005', 'HSRPv2 group 5.'], ['0007.B400.0501', 'GLBP-style.']], 1),
      q('dfh3', '3.4', 'In «show standby brief», Vl20 shows "Pri 90 P State Standby Active 192.168.20.3". What do you know?', [['This router is Active for VLAN 20', 'It is Standby.'], ['This router is Standby with priority 90 and preempt configured; 192.168.20.3 is Active', 'Correct.'], ['Preempt is disabled', 'The P indicates preempt is configured.'], ['192.168.20.3 is the virtual IP', 'It is listed in the Active column.']], 1),
      q('dfh4', '3.4', 'What do hosts use as their default gateway in an FHRP design?', [['The Active router\'s physical IP', 'Would not survive failover.'], ['The virtual IP address', 'Correct.'], ['The virtual MAC address', 'Gateways are configured as IP addresses.'], ['The Standby router\'s IP', 'No.']], 1),
    ],
    drag: [match('dfhd1', '3.4', 'Match each attribute to HSRP or VRRP.', [['Cisco proprietary', 'HSRP'], ['RFC 5798', 'VRRP'], ['Active / Standby', 'HSRP'], ['Master / Backup', 'VRRP'], ['Preemption enabled by default', 'VRRP'], ['Virtual MAC 0000.0C07.ACxx', 'HSRP (v1)']], 'Know these differences cold.')],
    lab: { task: 'Terminal Lab "HSRP": configure HSRP group 1 on G0/0 with virtual IP 192.168.1.254, priority 110 and preempt, then interpret «show standby brief» (the peer has priority 100).', solution: '~~~ios\nconfigure terminal\ninterface g0/0\n standby 1 ip 192.168.1.254\n standby 1 priority 110\n standby 1 preempt\nend\nshow standby brief\n~~~\nThe router becomes Active (110 > 100, preempt on); the peer 192.168.1.3 is Standby; virtual IP .254.', link: { label: 'Open the Terminal Lab', to: '#terminal-hsrp' } },
    summary: ['FHRP = virtual IP + virtual MAC shared by routers.', 'HSRP: Active/Standby, priority 100, preempt off, 3/10 s, 0000.0C07.ACxx (v1).', 'VRRP: Master/Backup, open standard, preempt on, 0000.5E00.01xx.', 'Interpret show standby brief / show vrrp brief.', 'Use tracking to fail over on uplink loss.'],
    cards: [['HSRPv1 virtual MAC format', '0000.0C07.ACxx (xx = group).'], ['VRRP default preemption', 'Enabled.'], ['HSRP default timers', 'Hello 3 s, hold 10 s.'], ['VRRP roles', 'Master and Backup.']],
    refs: [rfc(5798, 'VRRP Version 3'), rfc(2281, 'Cisco Hot Standby Router Protocol (informational)'), BLUEPRINT],
  },
];
