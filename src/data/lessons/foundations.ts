import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const foundations: Lesson[] = [
  {
    id: 'f-networks', domain: 'F', title: 'What a network is: devices, topologies and traffic types', objectives: [], scope: 'supporting', minutes: 25,
    learn: ['Define LAN, WAN, host, node, intermediary device', 'Know what switches, routers, firewalls, APs and controllers do', 'Recognise star, mesh, two-tier and three-tier (spine-leaf) designs', 'Distinguish unicast, broadcast and multicast', 'Understand bandwidth, throughput, latency and jitter'],
    intuition: `
      Think of a network as a **postal system for data**. Computers (hosts) write letters (data). Inside a building, letters are carried by an internal mail room that only knows *desk numbers* — that is a **switch** working with **MAC addresses** in a **LAN**. To send a letter to another city, the mail room hands it to the post office, which reads the *postal address* and chooses a route — that is a **router** working with **IP addresses** across a **WAN**.

      Every concept in the CCNA is a refinement of this picture: how desks get numbers, how the mail room learns where desks are, how post offices learn routes, and how to stop thieves from reading the letters.
    `,
    technical: `
      ### Hosts and intermediary devices
      - **Host / end device**: originates or consumes data — PCs, phones, servers, printers, IoT sensors, virtual machines.
      - **Switch**: connects hosts in the same LAN. Forwards **Ethernet frames** using a **MAC address table** (Layer 2). Modern access switches also provide **PoE** and security features.
      - **Router**: connects *different* IP networks and chooses paths using a **routing table** (Layer 3). Also the usual place for NAT, ACLs and VPNs.
      - **Layer 3 switch (multilayer switch)**: a switch that can also route between VLANs in hardware.
      - **Firewall / NGFW**: stateful device that permits or denies traffic by policy; next-generation firewalls add application awareness, IPS and URL filtering.
      - **Wireless access point (AP)**: bridges 802.11 wireless clients onto the wired LAN. In enterprises, APs are usually managed by a **Wireless LAN Controller (WLC)** or a cloud dashboard.
      - **Controller**: a central system that manages many devices (WLC for wireless, Catalyst Center / SD-WAN controllers for wired/WAN).

      ### LANs and WANs
      - **LAN (Local Area Network)**: a network in a limited area (floor, building, campus) under one organisation, usually Ethernet and Wi-Fi.
      - **WAN (Wide Area Network)**: connects LANs over large distances, often using a service provider (MPLS, Metro Ethernet, broadband Internet with VPNs, SD-WAN).
      - **SOHO**: small office/home office — often one "all-in-one" router that is a router + switch + AP + firewall + DHCP server.

      ### Physical topologies and enterprise designs
      - **Star**: every host connects to a central switch. Standard for Ethernet LANs.
      - **Full mesh / partial mesh**: devices interconnected for redundancy; full mesh with *n* devices needs n(n−1)/2 links.
      - **Two-tier (collapsed core)**: access layer (hosts plug in) + a combined distribution/core layer. Common in small and medium campuses.
      - **Three-tier**: access → distribution (policy, routing between VLANs, aggregation) → core (fast transport between distribution blocks).
      - **Spine-leaf**: data-centre design. Every leaf switch connects to every spine switch; leaves never connect to each other. Any server is the same number of hops from any other → predictable latency for east-west traffic.

      ### Traffic types
      | Type | Delivered to | Example | Layer 2 address |
      |---|---|---|---|
      | **Unicast** | One specific host | Web browsing | That host's MAC |
      | **Broadcast** | Every host in the broadcast domain (VLAN) | ARP request, DHCP Discover | FFFF.FFFF.FFFF |
      | **Multicast** | Hosts that joined a group | OSPF Hellos (224.0.0.5), video streams | 0100.5Exx.xxxx for IPv4 |
      IPv6 has **no broadcast**; it uses multicast (and anycast) instead.

      ### Performance vocabulary
      - **Bandwidth**: the capacity of a link (e.g. 1 Gbps).
      - **Throughput**: what you actually get end to end (always ≤ bandwidth).
      - **Latency (delay)**: time for a packet to travel from source to destination.
      - **Jitter**: variation in latency — the enemy of voice and video.
      - **Loss**: packets that never arrive.
    `,
    visual: { sim: 'packet-journey', caption: 'A small LAN connected to a server LAN through a router. Run the default scenario and watch how switches and the router each do a different job.' },
    realWorld: `
      A typical company branch has: an ISP connection terminating on an **edge router or firewall**, a pair of **access switches** in a wiring closet providing PoE to phones and APs, **APs** on the ceilings managed by a cloud dashboard or WLC, and servers or SaaS reached over the Internet or an SD-WAN tunnel to headquarters. HQ uses a **two- or three-tier campus** design; its data centre uses **spine-leaf**.
    `,
    packet: `
      When you open a website, your PC creates **unicast** traffic to the web server. Before that, it may send **broadcasts** (ARP to find the gateway's MAC, DHCP to get an address). Routers running OSPF talk to each other with **multicast**. Switches flood broadcasts to every port in the VLAN — this is why a VLAN is also called a **broadcast domain**, and why huge flat networks perform badly.
    `,
    config: `
      There is no configuration in this lesson — it builds vocabulary. You will configure each device type later. One useful command now is how to identify what a Cisco device is:
      ~~~ios
      Switch> show version
      ~~~
      It shows the model, IOS version, uptime and interfaces — the first thing you check on an unknown device.
    `,
    verify: `
      Use «show version» (model/software), «show inventory» (hardware modules) and «show cdp neighbors» (what is connected) to build a picture of an unfamiliar network. On a PC, «ipconfig /all» (Windows), «ip addr» (Linux) or «ifconfig» / System Settings (macOS) show the host side.
    `,
    troubleshoot: `
      Most problems are located by asking **"which device's job failed?"**: no link light → physical; can reach local hosts but not remote → gateway/routing; can reach IPs but not names → DNS. The rest of the course gives you the tools for each layer.
    `,
    traps: [
      'A **switch** does not separate broadcast domains — a **router** (or VLAN boundary) does. Each switch port is its own **collision domain**.',
      'IPv6 has **no broadcast** address.',
      'Spine-leaf: leaves connect to **every** spine, but leaves do **not** connect to other leaves and spines do not connect to other spines.',
      'Bandwidth is capacity; throughput is what you actually achieve.',
    ],
    quiz: [
      q('fn1', 'F', 'Which device separates broadcast domains by default?', [['Hub', 'A hub repeats bits out of every port; it does not even separate collision domains.'], ['Layer 2 switch', 'A switch floods broadcasts out all ports in the VLAN, so the whole VLAN is one broadcast domain.'], ['Router', 'Routers do not forward broadcasts between interfaces, so each router interface is a separate broadcast domain.'], ['Access point', 'An AP bridges wireless clients into the same LAN/VLAN; it does not separate broadcast domains.']], 2),
      q('fn2', 'F', 'In a spine-leaf design, how are leaf switches connected?', [['Each leaf connects to every spine', 'Correct: this gives every server an equal number of hops to every other server.'], ['Leaves connect to each other in a ring', 'Leaf-to-leaf links are not part of a spine-leaf design.'], ['Each leaf connects to one spine', 'That would create single points of failure and unequal paths.'], ['Leaves connect directly to the core routers only', 'That describes a traditional three-tier design, not spine-leaf.']], 0),
      q('fn3', 'F', 'Which traffic type is used by an ARP request?', [['Unicast', 'The requester does not yet know the MAC, so it cannot unicast.'], ['Broadcast', 'ARP requests go to FFFF.FFFF.FFFF so every host in the VLAN receives them.'], ['Multicast', 'ARP does not use multicast; IPv6 Neighbor Discovery does.'], ['Anycast', 'Anycast is an addressing method (nearest of a group), not used by ARP.']], 1),
    ],
    drag: [match('fnd1', 'F', 'Match each device to its main job.', [['Switch', 'Forwards frames within a LAN using MAC addresses'], ['Router', 'Forwards packets between IP networks using a routing table'], ['Firewall', 'Permits or denies traffic based on security policy'], ['Access point', 'Bridges 802.11 clients onto the wired network'], ['WLC', 'Centrally manages many access points']], 'Each device type maps to a different job and (mostly) a different OSI layer.')],
    lab: { task: 'On your own computer, open a terminal and run «ipconfig /all» (Windows), «ip addr» and «ip route» (Linux), or «ifconfig» and «netstat -rn» (macOS). Identify: your IP address, subnet mask/prefix, default gateway, DNS servers and MAC address.', solution: 'You should find an IPv4 address (often private, e.g. 192.168.x.x), a mask such as 255.255.255.0 (/24), a default gateway (your router), one or more DNS servers, and a 48-bit MAC address written as six hex pairs. These five values reappear in almost every lesson.' },
    summary: ['Hosts create data; switches forward frames by MAC inside a LAN; routers forward packets by IP between networks.', 'LAN = local, one organisation; WAN = long distance, often via a provider.', 'Two-tier, three-tier (campus) and spine-leaf (data centre) are the reference designs.', 'Unicast = one, broadcast = all in VLAN, multicast = subscribed group. IPv6 has no broadcast.', 'A VLAN = a broadcast domain.'],
    cards: [['What forwards frames using MAC addresses?', 'A switch (Layer 2).'], ['What is a broadcast domain?', 'The set of devices that receive a Layer 2 broadcast — one VLAN / one router interface.'], ['Spine-leaf rule', 'Every leaf connects to every spine; no leaf-leaf or spine-spine links.']],
    refs: [BLUEPRINT],
  },
  {
    id: 'f-osi', domain: 'F', title: 'The OSI and TCP/IP models', objectives: [], scope: 'supporting', minutes: 30,
    learn: ['Name all seven OSI layers and their PDUs', 'Map OSI to the TCP/IP model', 'Place protocols and devices at the correct layer', 'Use the layers as a troubleshooting method'],
    intuition: `
      Sending data is a big job, so it is split into **layers**, like departments in a company. The application department writes the message; transport makes sure it arrives completely; the network department chooses the route; data link handles delivery to the next door; physical actually carries the boxes. Each department only talks to the one above and below it, and to *its counterpart* in the other company. This is why you can change Wi-Fi to Ethernet (Layer 1/2) without rewriting your web browser (Layer 7).
    `,
    technical: `
      ### The seven OSI layers
      | # | Layer | PDU name | Job | Examples |
      |---|---|---|---|---|
      | 7 | Application | Data | Network services for applications | HTTP, DNS, DHCP, SSH, SNMP |
      | 6 | Presentation | Data | Data format, encryption, compression | TLS, JPEG, ASCII/UTF-8 |
      | 5 | Session | Data | Opening, managing, closing sessions | RPC, session checkpoints |
      | 4 | Transport | **Segment** (TCP) / datagram (UDP) | End-to-end delivery, **ports**, reliability | TCP, UDP |
      | 3 | Network | **Packet** | Logical addressing and **routing** | IPv4, IPv6, ICMP, OSPF |
      | 2 | Data Link | **Frame** | Delivery on one link, **MAC addresses**, error detection | Ethernet, 802.11, 802.1Q, PPP |
      | 1 | Physical | **Bits** | Signals on the medium | Copper, fibre, radio, connectors |

      Mnemonics: top-down "**All People Seem To Need Data Processing**", bottom-up "**Please Do Not Throw Sausage Pizza Away**".

      ### The TCP/IP model
      The Internet actually runs on the **TCP/IP model** (RFC 1122), which merges layers:
      | TCP/IP layer | OSI equivalents |
      |---|---|
      | Application | 7, 6, 5 |
      | Transport | 4 |
      | Internet (Network) | 3 |
      | Link (Network Access) | 2 and 1 |
      Many books (and Cisco) use a 5-layer "updated TCP/IP" model that keeps Data Link and Physical separate.

      ### Same-layer and adjacent-layer interaction
      - **Same-layer interaction**: layer *N* on one host communicates with layer *N* on the other using that layer's header (e.g. TCP sequence numbers are read only by the peer's TCP).
      - **Adjacent-layer interaction**: layer *N* provides a service to layer *N+1* on the same host (IP delivers a segment for TCP).

      ### Where devices operate
      - **Hub, repeater, cable, transceiver**: Layer 1.
      - **Switch, bridge, AP (bridging), NIC**: Layer 2.
      - **Router, Layer 3 switch**: Layer 3.
      - **Firewall**: Layers 3–4 (stateful), up to 7 for NGFW.
      - **Hosts**: all layers.
    `,
    visual: { widget: 'osi', caption: 'Tap a layer to see its PDU and examples; toggle sending/receiving to see headers added or removed.' },
    realWorld: `
      Engineers use the layers as a **checklist**. A help-desk ticket "the Internet is down" becomes: Is the link up (L1)? Is the port in the right VLAN and has the PC got a MAC entry (L2)? Does it have a valid IP and can it ping the gateway (L3)? Is the firewall blocking the port (L4)? Is DNS resolving (L7)? Vendors also describe features by layer: "a Layer 3 switch", "Layer 4 load balancing", "Layer 7 firewall".
    `,
    packet: `
      When a browser sends an HTTP request: L7 creates the request → L4 TCP adds source/destination **ports** (e.g. 50500 → 443) → L3 IP adds source/destination **IP** addresses → L2 Ethernet adds source/destination **MAC** addresses and the FCS trailer → L1 turns it into electrical or optical signals. The receiver reverses the process. Each field is read by the corresponding layer only.
    `,
    config: `
      Models are concepts, but many IOS commands map to layers, which helps you choose the right one:
      ~~~ios
      show interfaces g0/1        ! L1/L2: link state, errors, duplex, MAC
      show mac address-table      ! L2: switching decisions
      show ip interface brief     ! L3: IP addresses and up/down status
      show ip route               ! L3: routing decisions
      show access-lists           ! L3/L4: filtering by IP and port
      ~~~
    `,
    verify: `
      Read «show ip interface brief» columns as layers: **Status** reflects Layer 1 (is there a signal / is the port shut?) and **Protocol** reflects Layer 2 (is the data-link protocol working?). «up/up» = both fine; «down/down» = usually physical; «up/down» = Layer 2 problem (e.g. encapsulation mismatch on serial links, or an SVI with no active ports).
    `,
    troubleshoot: `
      Three systematic approaches:
      - **Bottom-up**: start at Layer 1 and work up. Best when you suspect physical issues.
      - **Top-down**: start at the application. Best when other apps on the same host work.
      - **Divide and conquer**: start in the middle (e.g. «ping» tests L3). If it works, look up; if it fails, look down.
      Also useful: **follow the path** (traceroute) and **compare with a working configuration**.
    `,
    traps: [
      'The PDU at Layer 4 is a **segment** (TCP), at Layer 3 a **packet**, at Layer 2 a **frame**. Do not call an Ethernet frame a "packet" in exam answers.',
      'TCP/IP has **4 layers**; its Link layer covers OSI Layers 1 and 2; its Application layer covers OSI 5–7.',
      'TLS/encryption is classically placed at Layer 6 (presentation), even though it runs above TCP.',
      'A switch is Layer 2 but a **Layer 3 switch** routes — read questions carefully.',
    ],
    quiz: [
      q('fo1', 'F', 'At which OSI layer does a router make forwarding decisions?', [['Layer 2', 'Layer 2 decisions use MAC addresses — that is what switches do.'], ['Layer 3', 'Routers forward packets based on destination IP addresses (Network layer).'], ['Layer 4', 'Layer 4 handles ports and reliability; routers do not need it to forward.'], ['Layer 1', 'Layer 1 is only signalling; no addresses exist there.']], 1),
      q('fo2', 'F', 'Which PDU contains source and destination port numbers?', [['Frame', 'Frames carry MAC addresses.'], ['Packet', 'Packets carry IP addresses.'], ['Segment', 'TCP segments (and UDP datagrams) carry the port numbers used to identify applications.'], ['Bits', 'Bits have no structure at Layer 1.']], 2),
      q('fo3', 'F', 'An interface shows "up, line protocol is down". Which layer is most likely at fault?', [['Layer 1', 'Layer 1 is working — the first "up" indicates a physical signal.'], ['Layer 2', 'Line protocol down with status up points to a data-link problem (encapsulation, keepalives, or no active VLAN ports for an SVI).'], ['Layer 3', 'IP addressing does not affect the line protocol state.'], ['Layer 7', 'Applications cannot bring an interface protocol down.']], 1),
      q('fo4', 'F', 'Which TCP/IP model layer corresponds to OSI Layers 5, 6 and 7?', [['Transport', 'Transport = OSI 4.'], ['Internet', 'Internet = OSI 3.'], ['Application', 'TCP/IP Application merges Session, Presentation and Application.'], ['Link', 'Link = OSI 1 and 2.']], 2),
    ],
    drag: [order('fod1', 'F', 'Put the OSI layers in order from Layer 7 down to Layer 1.', ['Application', 'Presentation', 'Session', 'Transport', 'Network', 'Data Link', 'Physical'], '"All People Seem To Need Data Processing" — 7 down to 1.'), match('fod2', 'F', 'Match each protocol or item to its OSI layer.', [['HTTP', 'Layer 7'], ['TCP', 'Layer 4'], ['IPv4', 'Layer 3'], ['Ethernet MAC address', 'Layer 2'], ['Fibre-optic light pulse', 'Layer 1']], 'Classic layer placement used throughout the exam.')],
    lab: { task: 'For each symptom, say which layer you would check first and which command you would use: (a) link LED off; (b) PC can ping 192.168.1.1 but not 8.8.8.8; (c) PC can ping 8.8.8.8 but not google.com; (d) a port shows up/up but the PC is in the wrong VLAN.', solution: '(a) Layer 1 — check cable/«show interfaces status». (b) Layer 3 beyond the gateway — «show ip route» on the router / default route / NAT. (c) Layer 7 DNS — «nslookup google.com», check DNS server setting. (d) Layer 2 — «show vlan brief» / «show interfaces g0/x switchport».' },
    summary: ['OSI: Application, Presentation, Session, Transport, Network, Data Link, Physical.', 'PDUs: data → segment → packet → frame → bits.', 'TCP/IP: Application (5–7), Transport (4), Internet (3), Link (1–2).', 'Status = L1, Protocol = L2 in show ip interface brief.', 'Troubleshoot bottom-up, top-down, or divide-and-conquer.'],
    cards: [['PDU at Layer 3?', 'Packet.'], ['PDU at Layer 2?', 'Frame.'], ['OSI layers mapped to TCP/IP Application layer?', '5, 6 and 7.'], ['Divide-and-conquer usually starts with…', 'A ping (Layer 3 test).']],
    refs: [rfc(1122, 'Requirements for Internet Hosts — Communication Layers'), 'ISO/IEC 7498-1 — OSI Basic Reference Model'],
  },
  {
    id: 'f-encap', domain: 'F', title: 'Encapsulation, frames vs packets, and routing vs switching', objectives: ['2.4', '3.1'], scope: 'supporting', minutes: 35,
    learn: ['Follow a packet end to end through switches and routers', 'Know which header fields change at each hop', 'Explain control plane vs data plane (vs management plane)', 'Understand MTU and fragmentation'],
    intuition: `
      A packet is like a **letter inside an envelope inside a delivery van**. The letter (IP packet) has the final address and never changes. The van (Ethernet frame) only drives from one depot to the next. At each depot (router), the letter is taken out of the van, the depot decides the next depot, and the letter is put into a **new van** with new from/to depot addresses. That is why **MAC addresses change at every router but IP addresses do not**.
    `,
    technical: `
      ### Encapsulation and decapsulation
      Each layer adds a header in front of the data it receives from above (Layer 2 also adds a trailer, the **FCS**):
      ~~~text
      [ Eth hdr | IP hdr | TCP hdr | Application data | FCS ]
        L2        L3       L4        L7                L2
      ~~~
      The receiver removes headers in reverse order (**decapsulation**) and uses **demultiplexing fields** to know who gets the payload: EtherType (0x0800 = IPv4, 0x86DD = IPv6, 0x0806 = ARP), IP Protocol (6 = TCP, 17 = UDP, 1 = ICMP, 89 = OSPF) and port numbers.

      ### What a switch does (Layer 2 forwarding)
      1. **Learn**: record source MAC → incoming port (and VLAN) in the MAC address table.
      2. **Forward / filter**: look up the destination MAC. Known → send out that one port (or drop if it is the incoming port). Unknown unicast, broadcast or (by default) multicast → **flood** out all ports in the VLAN except the incoming one.
      3. The frame itself is **not changed** (except adding/removing an 802.1Q tag on trunks).

      ### What a router does (Layer 3 forwarding)
      1. Accept frames addressed to its own MAC (or broadcast/multicast it listens to); check the FCS.
      2. **Decapsulate** — discard the old Layer 2 header.
      3. Look up the destination IP in the routing table using **longest prefix match**.
      4. **Decrement TTL**; if it reaches 0, drop and send ICMP Time Exceeded. Recompute the IPv4 header checksum.
      5. Find the next-hop MAC (ARP cache / ARP) and **build a new frame** for the outgoing link.

      ### What changes per hop
      | Field | Switch hop | Router hop |
      |---|---|---|
      | Source/destination MAC | unchanged | **rewritten** |
      | 802.1Q tag | added/removed on trunks | depends on the outgoing interface |
      | Source/destination IP | unchanged | unchanged (unless NAT) |
      | TTL / Hop limit | unchanged | **−1** |
      | TCP/UDP ports | unchanged | unchanged (unless PAT) |

      ### Control, data and management planes
      - **Control plane**: *builds* the forwarding information — routing protocols (OSPF), STP, ARP, CDP/LLDP. It runs in the device CPU.
      - **Data plane (forwarding plane)**: *uses* that information to move user traffic — switching frames, routing packets, applying ACLs, NAT, QoS — usually in hardware (ASICs).
      - **Management plane**: how humans/tools manage the device — SSH, SNMP, Syslog, NETCONF/RESTCONF, APIs.
      In **controller-based / SDN** networks, the control plane is partly centralised in a controller, which programs the devices' data planes.

      ### MTU and fragmentation
      - The **MTU (Maximum Transmission Unit)** is the largest Layer 3 packet a link can carry. Ethernet default: **1500 bytes** (payload), so the maximum standard frame is 1518 bytes (1522 with an 802.1Q tag).
      - If an IPv4 packet is larger than the outgoing MTU, a router may **fragment** it — unless the **DF (Don't Fragment)** bit is set, in which case it drops it and returns ICMP "Fragmentation needed". Path MTU Discovery relies on this.
      - **IPv6 routers never fragment**; only the source host can, after learning the path MTU from ICMPv6 "Packet Too Big".
      - Tunnels (GRE, IPsec) add headers and reduce the effective MTU — a common cause of "small pings work, large transfers hang".
    `,
    visual: { sim: 'packet-journey', caption: 'Tap packets at each hop: compare MAC addresses, TTL and IPs. Switch the destination to see a same-subnet delivery and a missing route.' },
    realWorld: `
      When a user complains that "some websites load and others hang", engineers think of MTU (VPN tunnels). When a network "melts down", they think of the control plane (a routing or STP problem). When management access fails but traffic flows, it is a management-plane problem (SSH, ACL on VTY lines) — the data plane is fine.
    `,
    packet: `
      Run the simulation. In scenario 1, the frame from PC1 has destination MAC = R1, destination IP = server. At R1, Layer 2 is discarded, the TTL drops from 128 to 127 and a new frame (source R1 G0/1, destination server MAC) is built. In scenario 2, PC2 is local, so no router is involved and TTL stays 128.
    `,
    config: `
      Commands that show each plane at work on a router:
      ~~~ios
      R1# show ip route              ! control plane result (RIB)
      R1# show ip cef                ! data plane forwarding table (FIB) built from the RIB
      R1# show ip arp                ! Layer 2 rewrite information
      R1# show interfaces g0/0 | include MTU
      R1(config-if)# ip mtu 1400     ! lower the IP MTU on an interface (e.g. for tunnels)
      ~~~
      Cisco routers use **CEF (Cisco Express Forwarding)**: the routing table (RIB) feeds a FIB and an adjacency table so packets are switched without consulting the CPU.
    `,
    verify: `
      ~~~ios
      R1# show ip cef 172.16.50.80
      172.16.50.0/24
        attached to GigabitEthernet0/1
      R1# ping 172.16.50.80 size 1500 df-bit
      ~~~
      An extended ping with the DF bit and increasing sizes tests path MTU.
    `,
    troubleshoot: `
      - TTL in a ping reply tells you roughly how many routers were crossed (Windows starts at 128, Linux at 64, Cisco at 255).
      - "TTL expired in transit" in a traceroute/ping indicates a **routing loop**.
      - Large packets failing while small ones succeed → MTU/fragmentation (often a tunnel or misconfigured jumbo frames).
    `,
    traps: [
      'Routers rewrite **MAC** addresses; they do not change **IP** addresses unless doing NAT.',
      'Switches never decrement TTL.',
      'ARP, OSPF and STP are **control plane**; forwarding user packets and applying ACLs is **data plane**; SSH/SNMP access is **management plane**.',
      'IPv6 routers do not fragment.',
    ],
    quiz: [
      q('fe1', 'F', 'A packet crosses two routers from PC-A to Server-B. Which field is the same in the frame leaving PC-A and the frame arriving at Server-B?', [['Source MAC address', 'Each router rewrites the source MAC to its own outgoing interface.'], ['Destination MAC address', 'Rewritten at every router hop to the next hop\'s MAC.'], ['Destination IP address', 'IP addresses are end-to-end and unchanged without NAT.'], ['TTL', 'Each router decrements the TTL.']], 2),
      q('fe2', 'F', 'Which function belongs to the data plane?', [['Exchanging OSPF LSAs', 'Control plane: it builds routing information.'], ['Forwarding a packet based on the FIB', 'Data plane: actually moving user traffic.'], ['Electing an STP root bridge', 'Control plane.'], ['Accepting an SSH session', 'Management plane.']], 1),
      q('fe3', 'F', 'A switch receives a frame whose destination MAC is not in its MAC table. What does it do?', [['Drops it', 'Switches do not drop unknown unicast; they flood it.'], ['Sends an ARP request', 'Switches do not ARP to forward frames; ARP is a host/router function.'], ['Floods it out all ports in the VLAN except the incoming port', 'Unknown unicast flooding.'], ['Forwards it to the default gateway', 'Switches have no concept of a default gateway for forwarding frames.']], 2),
      q('fe4', 'F', 'What is the default Ethernet IP MTU?', [['1460 bytes', '1460 is a typical TCP MSS (1500 − 20 IP − 20 TCP).'], ['1500 bytes', 'Default Ethernet MTU.'], ['1518 bytes', '1518 is the maximum untagged frame size including Ethernet header and FCS.'], ['9000 bytes', 'That is a typical jumbo-frame MTU, not the default.']], 1),
    ],
    lab: { task: 'In the packet-journey simulation, run scenario 1 and write down the Src MAC, Dst MAC and TTL of the packet (a) leaving PC1 and (b) arriving at the server. Then run scenario 2 and explain why the TTL is different.', solution: '(a) Src MAC 0050.7966.6801 (PC1), Dst MAC 5254.00aa.0001 (R1 G0/0), TTL 128. (b) Src MAC 5254.00aa.0002 (R1 G0/1), Dst MAC 0c1a.2b00.0080 (server), TTL 127. In scenario 2 no router is crossed (same subnet), so the TTL stays 128 and the MACs are PC1 → PC2 end to end.', link: { label: 'Open the simulation', to: '#sim-packet-journey' } },
    summary: ['Encapsulation adds headers going down; decapsulation removes them going up.', 'Switches learn source MACs and forward/flood by destination MAC without changing the frame.', 'Routers rewrite L2, decrement TTL, and forward by longest prefix match.', 'Control plane builds tables, data plane forwards, management plane manages.', 'Ethernet MTU 1500; IPv6 routers never fragment.'],
    cards: [['Which addresses change at each router hop?', 'Source and destination MAC addresses (and TTL decrements).'], ['Control vs data plane', 'Control builds forwarding info (OSPF, STP, ARP); data forwards traffic (FIB, ACLs).'], ['What is CEF?', 'Cisco Express Forwarding — a FIB + adjacency table built from the routing table for fast forwarding.']],
    refs: [rfc(791, 'Internet Protocol (IPv4)'), rfc(1191, 'Path MTU Discovery'), rfc(8200, 'IPv6 Specification'), 'IEEE 802.3 — Ethernet'],
  },
  {
    id: 'f-ipv4', domain: 'F', title: 'IPv4 packets, ARP, ICMP and the default gateway', objectives: ['1.3'], scope: 'supporting', minutes: 35,
    learn: ['Read the IPv4 header fields', 'Explain how ARP maps IP to MAC', 'Know key ICMP messages used by ping and traceroute', 'Explain why hosts need a default gateway'],
    intuition: `
      IP addresses are like **postal addresses** (logical, chosen by the network), MAC addresses are like **the name on a specific mailbox** (burned into the NIC). To deliver locally, you need both, so ARP is the act of shouting in the hallway: *"Who lives at 192.168.1.20? Tell me your mailbox name!"*. If the address is in another city, you don't shout for it — you hand the letter to the **post office (default gateway)**.
    `,
    technical: `
      ### The IPv4 header (20 bytes without options)
      | Field | Purpose |
      |---|---|
      | Version | 4 |
      | IHL | Header length in 32-bit words (5 = 20 bytes) |
      | DSCP / ECN | QoS marking (DSCP) and congestion notification |
      | Total Length | Header + data, max 65,535 bytes |
      | Identification, Flags (DF, MF), Fragment Offset | Fragmentation |
      | **TTL** | Decremented by each router; 0 → drop + ICMP Time Exceeded |
      | **Protocol** | Payload type: 1 ICMP, 6 TCP, 17 UDP, 89 OSPF, 50 ESP |
      | Header Checksum | Recomputed at every hop (because TTL changes) |
      | **Source / Destination Address** | 32-bit IPv4 addresses |

      ### Local or remote? (the host's first decision)
      A host ANDs the destination IP with **its own subnet mask** and compares with its own network. Same network → deliver directly (ARP for the destination). Different → send to the **default gateway** (ARP for the gateway). The default gateway must be in the host's own subnet.

      ### ARP (Address Resolution Protocol)
      - **ARP request**: broadcast (FFFF.FFFF.FFFF), EtherType 0x0806, "who has *target IP*?"
      - **ARP reply**: unicast back to the requester with the MAC.
      - Both sides cache the mapping (the replier learns the requester from the request).
      - **Gratuitous ARP**: a host announces its own IP/MAC (e.g. after boot or HSRP failover) to update caches and detect duplicates.
      - **Proxy ARP**: a router answers ARP for addresses behind it (enabled by default on IOS interfaces; masks host misconfigurations).
      - Cisco IOS ARP timeout: **4 hours**. Windows: short (tens of seconds to minutes, "reachable time").
      - IPv6 does not use ARP; it uses **NDP** (Neighbor Solicitation/Advertisement over ICMPv6 multicast).

      ### ICMP (Internet Control Message Protocol)
      | Type | Meaning | Seen in |
      |---|---|---|
      | 8 / 0 | Echo request / Echo reply | ping |
      | 3 | Destination unreachable (code 0 net, 1 host, 3 port, 4 frag needed, 13 admin prohibited) | failed ping, ACL drops |
      | 11 | Time exceeded (TTL reached 0) | traceroute, routing loops |
      | 5 | Redirect | router tells host a better gateway |
      **Ping** tests reachability and round-trip time. **Traceroute** sends probes with TTL 1, 2, 3… and lists the routers that return Time Exceeded. Windows «tracert» uses ICMP echo; Cisco and Linux «traceroute» use UDP high ports by default.

      Cisco ping symbols: «!» reply, «.» timeout, «U» unreachable, «Q» source quench, «M» could not fragment, «?» unknown.
    `,
    visual: { sim: 'arp', caption: 'Watch an ARP request flood the VLAN, the unicast reply, and the cache update. The second scenario shows a host ARPing for its gateway when the destination is remote.' },
    realWorld: `
      The first ping from a Cisco router often shows «.!!!!»: the first echo times out while ARP resolves the next hop. Duplicate IP addresses are detected because the victim sees a gateway or gratuitous ARP for "its" IP from another MAC. ARP spoofing (a host lying in ARP replies to become a man-in-the-middle) is why switches support **Dynamic ARP Inspection** (Domain 4).
    `,
    packet: `
      ARP request fields: Opcode 1, Sender MAC/IP = requester, Target MAC = 0000.0000.0000, Target IP = the address being resolved. The reply: Opcode 2, sender = the owner, target = the requester. ICMP is carried directly inside IP (Protocol 1) — **no TCP/UDP ports** are involved, which is why a port-based ACL entry never matches a ping.
    `,
    config: `
      ~~~ios
      R1# show ip arp                     ! view the ARP cache
      R1# clear ip arp 192.168.1.20       ! remove an entry (or "clear arp-cache")
      R1(config)# arp 192.168.1.50 0050.7966.9999 arpa   ! static ARP entry
      R1(config-if)# no ip proxy-arp      ! disable proxy ARP on an interface
      R1(config-if)# arp timeout 3600     ! change ARP timeout (seconds)
      SW1(config)# ip default-gateway 192.168.1.1   ! gateway for a Layer 2 switch's management SVI
      ~~~
      On hosts: Windows «arp -a», «arp -d *»; Linux «ip neigh»; macOS «arp -a».
    `,
    verify: `
      ~~~ios
      R1# show ip arp
      Protocol  Address          Age (min)  Hardware Addr   Type   Interface
      Internet  192.168.1.1             -   5254.00aa.0001  ARPA   GigabitEthernet0/0
      Internet  192.168.1.10           12   0050.7966.6801  ARPA   GigabitEthernet0/0
      ~~~
      Age «-» means the router's own interface address.
    `,
    troubleshoot: `
      - Host can ping local hosts but not remote: check its **default gateway** (missing, wrong, or in another subnet), and that the gateway interface is up.
      - "Destination host unreachable" from the **local host** itself (Windows) usually means ARP failed — the target or gateway did not answer.
      - Intermittent connectivity and MAC flapping logs → duplicate IP or ARP spoofing.
    `,
    traps: [
      'A host never ARPs for a **remote** IP; it ARPs for its **default gateway**.',
      'ARP request = **broadcast**, ARP reply = **unicast**.',
      'Ping uses **ICMP**, not TCP or UDP — it has no ports.',
      'Traceroute relies on **TTL expiry** (ICMP Time Exceeded).',
      'The default gateway must be in the **same subnet** as the host.',
    ],
    quiz: [
      q('fi1', 'F', 'PC 10.1.1.10/24 pings 10.2.2.20. Its gateway is 10.1.1.1. Which IP does the PC put in the Target IP field of its ARP request?', [['10.2.2.20', 'The destination is remote, so the PC needs the gateway\'s MAC, not the destination\'s.'], ['10.1.1.1', 'Correct: remote destination → ARP for the default gateway.'], ['255.255.255.255', 'That is a broadcast IP, not an ARP target.'], ['10.1.1.255', 'That is the subnet broadcast address.']], 1),
      q('fi2', 'F', 'Which ICMP message does traceroute rely on?', [['Echo reply', 'Only the final destination may send echo replies (Windows tracert).'], ['Time exceeded', 'Each router where TTL hits zero returns Time Exceeded, revealing itself.'], ['Redirect', 'Redirects tell hosts about a better gateway.'], ['Source quench', 'Deprecated congestion message.']], 1),
      q('fi3', 'F', 'Which IPv4 header field prevents packets from looping forever?', [['Protocol', 'Identifies the payload (TCP/UDP/ICMP).'], ['TTL', 'Decremented at each router; the packet is discarded at 0.'], ['DSCP', 'QoS marking.'], ['Identification', 'Used for fragmentation reassembly.']], 1),
    ],
    drag: [order('fid1', 'F', 'Order the steps when PC1 pings a host in its own subnet with an empty ARP cache.', ['PC1 checks the destination is in its subnet', 'PC1 checks its ARP cache (miss)', 'PC1 broadcasts an ARP request', 'Switches flood the request in the VLAN', 'The target unicasts an ARP reply', 'PC1 caches the MAC and sends the ICMP echo'], 'Local/remote decision first, then cache, then ARP, then the real frame.')],
    lab: { task: 'Run the ARP simulation in both scenarios. Explain in one sentence why the Target IP differs between them.', solution: 'In the first scenario PC2 is local, so PC1 resolves PC2\'s own IP; in the second the destination 8.8.8.8 is remote, so PC1 resolves its default gateway 192.168.1.1 instead and sends the packet to the router\'s MAC with the final IP inside.', link: { label: 'Open the ARP simulation', to: '#sim-arp' } },
    summary: ['IPv4 header: TTL, Protocol, Source/Destination IP are the most tested fields.', 'Hosts decide local vs remote with their own mask; remote → default gateway.', 'ARP: broadcast request, unicast reply, both cache; IOS timeout 4 h.', 'ICMP: echo 8/0, unreachable 3, time exceeded 11.', 'Ping has no ports; traceroute uses TTL expiry.'],
    cards: [['ARP request destination MAC', 'FFFF.FFFF.FFFF (broadcast).'], ['IP Protocol numbers for ICMP, TCP, UDP, OSPF', '1, 6, 17, 89.'], ['ICMP type for traceroute replies from routers', 'Type 11 Time Exceeded.'], ['Cisco IOS default ARP timeout', '4 hours.']],
    refs: [rfc(791, 'IPv4'), rfc(826, 'ARP'), rfc(792, 'ICMP')],
  },
  {
    id: 'f-transport', domain: 'F', title: 'TCP, UDP, the three-way handshake and port numbers', objectives: [], scope: 'supporting', minutes: 30,
    learn: ['Compare TCP and UDP', 'Explain the three-way handshake, sequence and acknowledgement numbers, windowing', 'Memorise the well-known ports that appear on the exam', 'Understand sockets and ephemeral ports'],
    intuition: `
      **TCP** is a phone call: you dial, the other side answers, you confirm, then talk; if something is missed you say "pardon?" and it is repeated. **UDP** is shouting a message across a room: quick, no setup, and if it is lost, it is lost — fine for live voice, where a late word is useless anyway.
    `,
    technical: `
      ### Ports and sockets
      - A **port** (16 bits, 0–65535) identifies an application on a host. **Well-known** 0–1023, **registered** 1024–49151, **dynamic/ephemeral** 49152–65535 (clients pick a random source port).
      - A **socket** = IP address + transport protocol + port. A TCP connection is identified by the 4-tuple *source IP, source port, destination IP, destination port* (plus protocol).

      ### TCP (Transmission Control Protocol, RFC 9293)
      - **Connection-oriented**: three-way handshake **SYN → SYN-ACK → ACK**.
      - **Reliable**: every byte has a **sequence number**; the receiver sends **acknowledgements** (the next byte it expects). Unacknowledged data is **retransmitted**.
      - **Ordered delivery** and **error detection** (checksum).
      - **Flow control** with a sliding **window**: the receiver advertises how many bytes it can accept; windows grow when things go well.
      - **Congestion control**: slow start / backoff when loss is detected.
      - Connection close: FIN/ACK in each direction (four-way), or RST to abort.
      - Header: 20 bytes minimum. Flags include SYN, ACK, FIN, RST, PSH, URG.

      ### UDP (User Datagram Protocol, RFC 768)
      - **Connectionless**, **best-effort**: no handshake, no sequencing, no acknowledgements, no retransmission, no flow control.
      - 8-byte header: source port, destination port, length, checksum.
      - Used where speed/low overhead matter or the application handles reliability itself: VoIP and video (RTP), DNS queries, DHCP, TFTP, SNMP, Syslog, NTP, QUIC (HTTP/3).

      ### Ports to know cold
      | Protocol | Port | Transport |
      |---|---|---|
      | FTP | 20 data, 21 control | TCP |
      | SSH / SCP / SFTP | 22 | TCP |
      | Telnet | 23 | TCP |
      | SMTP | 25 | TCP |
      | DNS | 53 | UDP (and TCP) |
      | DHCP | 67 server, 68 client | UDP |
      | TFTP | 69 | UDP |
      | HTTP | 80 | TCP |
      | POP3 / IMAP | 110 / 143 | TCP |
      | NTP | 123 | UDP |
      | SNMP | 161 (agent), 162 (traps) | UDP |
      | HTTPS | 443 | TCP (UDP for QUIC) |
      | Syslog | 514 | UDP |
      | TACACS+ | 49 | TCP |
      | RADIUS | 1812 auth, 1813 accounting | UDP |
      | RDP | 3389 | TCP |
    `,
    visual: { sim: 'tcp', widget: 'ports', caption: 'Step through a TCP session with real sequence/ack numbers, then compare UDP. Use the port table\'s quiz mode to memorise ports.' },
    realWorld: `
      Firewalls and ACLs filter by **protocol and port** ("permit TCP to 10.1.1.10 port 443"). Voice traffic uses UDP and gets QoS priority because retransmitting old audio is pointless. When troubleshooting slow transfers, engineers look at TCP retransmissions and window sizes in a packet capture.
    `,
    packet: `
      In the simulation, the client sends SYN with Seq 1000. The server answers SYN-ACK with its own Seq 5000 and Ack 1001 (client ISN + 1). The client's ACK carries Ack 5001. After 500 bytes of data starting at 1001, the server acknowledges 1501. These numbers are what a protocol analyser (Wireshark) shows.
    `,
    config: `
      Ports appear in Cisco configuration mostly in extended ACLs, NAT and service settings:
      ~~~ios
      R1(config)# access-list 110 permit tcp any host 10.1.1.10 eq 443
      R1(config)# access-list 110 permit udp any host 10.1.1.53 eq domain
      R1(config)# ip nat inside source static tcp 192.168.1.100 443 203.0.113.10 443
      R1(config)# ip http secure-server      ! enable HTTPS (TCP 443) management
      R1(config)# no ip http server          ! disable HTTP (TCP 80)
      ~~~
      IOS accepts keywords for common ports: «www» (80), «domain» (53), «telnet» (23), «ftp» (21), «smtp» (25), «snmp» (161), «tftp» (69), «bootps» (67), «bootpc» (68).
    `,
    verify: `
      ~~~ios
      R1# show control-plane host open-ports     ! which TCP/UDP ports the router listens on
      R1# show tcp brief                          ! active TCP sessions to/from the router
      ~~~
      On hosts: «netstat -an» (Windows/macOS), «ss -tulpn» (Linux).
    `,
    troubleshoot: `
      - Connection refused (TCP RST) → host reachable but nothing listening on that port, or a device actively rejecting.
      - Connection timed out → packets dropped silently (firewall/ACL, routing).
      - DNS works for small replies but fails for large ones → TCP 53 blocked.
      - Use «telnet <host> <port>» or «Test-NetConnection -Port» (PowerShell) to test a TCP port.
    `,
    traps: [
      'DNS uses **both** UDP and TCP port 53; DHCP uses **UDP 67/68**; SNMP traps use **UDP 162**.',
      'SCP and SFTP run over **SSH (TCP 22)**; FTP uses 20/21; TFTP uses UDP 69 with no authentication.',
      'TCP acknowledgement numbers indicate the **next byte expected**, not the last byte received.',
      'TACACS+ uses **TCP 49**; RADIUS uses **UDP** 1812/1813 (legacy 1645/1646).',
    ],
    quiz: [
      q('ft1', 'F', 'Which statement about UDP is true?', [['It uses a three-way handshake', 'That is TCP.'], ['It retransmits lost datagrams', 'UDP has no retransmission; applications must handle loss.'], ['It has a smaller header than TCP', 'UDP header is 8 bytes; TCP is at least 20.'], ['It provides flow control with windowing', 'Windowing is TCP.']], 2),
      q('ft2', 'F', 'A client sends SYN with sequence number 7000. What acknowledgement number is in the server\'s SYN-ACK?', [['7000', 'The ack is the next expected byte.'], ['7001', 'SYN consumes one sequence number, so the server acknowledges 7001.'], ['0', 'Zero is used only when the ACK flag is not set.'], ['The server\'s own ISN', 'The server\'s ISN goes in its Seq field, not the Ack field.']], 1),
      q('ft3', 'F', 'Which pair is correct?', [['SNMP traps — UDP 161', 'Traps go to UDP 162; 161 is the agent (polling).'], ['SSH — TCP 23', '23 is Telnet.'], ['TFTP — UDP 69', 'Correct.'], ['HTTPS — TCP 8443', '443 is the standard HTTPS port.']], 2),
    ],
    drag: [match('ftd1', 'F', 'Match each service to its port.', [['SSH', 'TCP 22'], ['DNS', 'UDP/TCP 53'], ['DHCP server', 'UDP 67'], ['Syslog', 'UDP 514'], ['TACACS+', 'TCP 49'], ['NTP', 'UDP 123']], 'Memorise these — they appear in ACL and services questions.')],
    lab: { task: 'Write an extended ACL entry that permits only HTTPS and SSH from any host to server 10.1.1.10, and explain why a ping to that server would then fail.', solution: '«access-list 120 permit tcp any host 10.1.1.10 eq 443» and «access-list 120 permit tcp any host 10.1.1.10 eq 22». Ping uses ICMP (IP protocol 1), which matches neither entry, so it hits the implicit «deny any» at the end of the ACL.' },
    summary: ['TCP: connection-oriented, reliable, ordered, flow control (window), 3-way handshake.', 'UDP: connectionless, best-effort, 8-byte header, low latency.', 'Ephemeral client ports 49152–65535; well-known 0–1023.', 'Know the port table (22, 23, 53, 67/68, 69, 80, 123, 161/162, 443, 514, 49, 1812/1813).'],
    cards: [['Three-way handshake', 'SYN → SYN-ACK → ACK.'], ['UDP header size', '8 bytes.'], ['SNMP ports', 'UDP 161 (polls to agent), UDP 162 (traps).'], ['RADIUS ports', 'UDP 1812 auth, 1813 accounting.']],
    refs: [rfc(9293, 'Transmission Control Protocol'), rfc(768, 'User Datagram Protocol'), '[IANA Service Name and Port Number Registry](https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml)'],
  },
  {
    id: 'f-ios', domain: 'F', title: 'Cisco IOS CLI, configuration management and troubleshooting method', objectives: ['2.4'], scope: 'supporting', minutes: 40,
    learn: ['Navigate IOS modes', 'Use help, abbreviations, history and "do"', 'Understand running-config vs startup-config and how to save', 'Secure basic access (enable secret, console password)', 'Apply a structured troubleshooting methodology'],
    intuition: `
      IOS is a set of **rooms**. You enter the lobby (user EXEC) where you can only look around. With «enable» you get the keys to the office (privileged EXEC) where you can see everything. «configure terminal» takes you to the workshop (global configuration), and from there into smaller workbenches — one interface, one routing protocol, one line. Whatever you build in the workshop is live immediately (running-config) but **disappears at power-off unless you put it in the safe** (startup-config in NVRAM).
    `,
    technical: `
      ### Command modes
      | Prompt | Mode | Enter with | Typical use |
      |---|---|---|---|
      | «R1>» | User EXEC | login | basic «show», ping |
      | «R1#» | Privileged EXEC | «enable» | all «show», «debug», «copy», «reload» |
      | «R1(config)#» | Global config | «configure terminal» | hostname, routing, VLANs |
      | «R1(config-if)#» | Interface config | «interface g0/1» | addressing, shutdown, switchport |
      | «R1(config-line)#» | Line config | «line vty 0 4» / «line con 0» | passwords, SSH, timeouts |
      | «R1(config-router)#» | Router config | «router ospf 1» | routing protocol settings |
      | «SW1(config-vlan)#» | VLAN config | «vlan 10» | VLAN name |
      «exit» goes up one level; «end» or **Ctrl+Z** returns to privileged EXEC. «do <command>» runs an EXEC command from any configuration mode.

      ### CLI help and efficiency
      - «?» lists commands; «sh?» lists commands starting with "sh"; «show ?» lists keywords that can follow.
      - Commands can be **abbreviated** to the shortest unique string: «conf t», «sh ip int br», «int g0/1».
      - **Tab** completes a keyword; **↑/↓** recall history («show history»).
      - «no <command>» removes or negates a setting; «default interface g0/1» resets an interface.
      - Output filters: «| include», «| exclude», «| begin», «| section».
      - Error messages: «% Invalid input detected at '^' marker.», «% Incomplete command.», «% Ambiguous command».

      ### Configuration files and memory
      | Item | Stored in | Notes |
      |---|---|---|
      | **running-config** | RAM | active now, lost at reload |
      | **startup-config** | NVRAM | loaded at boot |
      | IOS image | Flash | «show flash:» |
      | Bootstrap / ROMMON | ROM | POST, password recovery |
      Saving: «copy running-config startup-config» or «write memory» (often «wr»). Erasing: «write erase» / «erase startup-config», then «reload» → factory defaults (VLANs live in «vlan.dat» on switches — delete it too for a full reset).
      Backups: «copy running-config tftp:», «copy running-config scp:» (see Domain 4.2).

      ### Basic device hardening
      ~~~ios
      Router> enable
      Router# configure terminal
      Router(config)# hostname R1
      R1(config)# enable secret Str0ngP@ss          ! hashed (type 9/8/5); never use 'enable password'
      R1(config)# service password-encryption        ! weak type 7 obfuscation for plaintext passwords
      R1(config)# banner motd #Authorized access only#
      R1(config)# line console 0
      R1(config-line)# password C0nsole!
      R1(config-line)# login
      R1(config-line)# exec-timeout 10 0
      R1(config-line)# logging synchronous
      R1(config-line)# end
      R1# copy running-config startup-config
      ~~~
      If both «enable secret» and «enable password» exist, **enable secret wins**.

      ### Structured troubleshooting methodology
      1. **Define the problem** — symptoms, scope, what changed, when.
      2. **Gather information** — show commands, logs, users.
      3. **Analyse** — compare with a baseline / documentation.
      4. **Eliminate possible causes** — bottom-up, top-down, divide-and-conquer, follow-the-path, swap components.
      5. **Propose a hypothesis** and **test** it (one change at a time).
      6. **Solve and verify** — confirm the fix and that nothing else broke.
      7. **Document** the cause and the fix.
    `,
    visual: { md: 'Try the commands below in the interactive terminal on this page — it is a simulated switch that understands real IOS syntax, abbreviations and the «?» help.' },
    realWorld: `
      Change windows: engineers paste a prepared config, verify, then «copy run start». A common safety net on real devices is «reload in 10» before a risky remote change (cancel with «reload cancel» once you confirm access still works) — if you lock yourself out, the device reboots to the saved config.
    `,
    packet: `
      Management traffic is itself packets: Telnet (TCP 23, plaintext!) and SSH (TCP 22, encrypted) to the VTY lines; console is an out-of-band serial connection (USB or RJ-45 rollover cable at 9600 baud, 8 data bits, no parity, 1 stop bit, no flow control).
    `,
    config: `
      Essential EXEC commands you will use in every lab:
      ~~~ios
      R1# show running-config               ! active configuration
      R1# show running-config interface g0/1
      R1# show startup-config               ! saved configuration
      R1# show ip interface brief           ! interfaces, IPs, status
      R1# show interfaces g0/1              ! detailed counters
      R1# show version                      ! model, IOS, uptime, config register
      R1# show logging                      ! log buffer
      R1# show history
      R1# copy running-config startup-config
      R1# reload
      ~~~
    `,
    verify: `
      After saving, «show startup-config» should match «show running-config». After «reload», unsaved commands are gone — the simulated terminal reproduces this, so try changing the hostname, reloading without saving, and observe.
    `,
    troubleshoot: `
      - "My changes disappeared after a power cut" → never saved to NVRAM.
      - Console shows garbage → wrong baud rate (use 9600).
      - Log messages interrupt typing → «logging synchronous» on the line.
      - Accidentally typed an unknown word in EXEC and IOS tries to Telnet/resolve it → «no ip domain lookup» stops DNS lookups for typos.
    `,
    traps: [
      '«enable secret» is hashed and **overrides** «enable password».',
      '«service password-encryption» only applies weak **type 7** obfuscation — it is not real security.',
      'running-config is in **RAM**, startup-config in **NVRAM**, IOS in **flash**.',
      '«end»/Ctrl+Z returns to privileged EXEC; «exit» goes up one level.',
      'VLAN definitions on Catalyst switches in VTP server/client mode are stored in **vlan.dat**, not shown in running-config.',
    ],
    quiz: [
      q('fc1', 'F', 'Which command saves the active configuration so it survives a reload?', [['copy startup-config running-config', 'That merges the saved config into the active one — the opposite direction.'], ['copy running-config startup-config', 'Correct; «write memory» does the same.'], ['save config', 'Not an IOS command.'], ['reload', 'Reloading without saving loses changes.']], 1),
      q('fc2', 'F', 'Both «enable password cisco» and «enable secret class» are configured. Which password grants privileged mode?', [['cisco', 'The secret takes precedence when both exist.'], ['class', 'enable secret always overrides enable password.'], ['Either one', 'Only the secret works.'], ['Neither — the commands conflict', 'They can coexist; the secret wins.']], 1),
      q('fc3', 'F', 'Where is the startup-config stored?', [['RAM', 'RAM holds running-config.'], ['Flash', 'Flash holds the IOS image (and can hold config files).'], ['NVRAM', 'Non-volatile RAM holds startup-config.'], ['ROM', 'ROM holds bootstrap/ROMMON.']], 2),
      q('fc4', 'F', 'You are in interface configuration mode and want to view the interface status without leaving the mode. Which command works?', [['show ip interface brief', 'EXEC commands are rejected in configuration modes unless prefixed with "do".'], ['do show ip interface brief', 'Correct.'], ['exec show ip interface brief', 'Not valid syntax.'], ['end show ip interface brief', 'Not valid syntax.']], 1),
    ],
    drag: [order('fcd1', 'F', 'Order the steps of the structured troubleshooting process.', ['Define the problem', 'Gather information', 'Analyse the information', 'Eliminate possible causes', 'Propose and test a hypothesis', 'Solve and verify', 'Document'], 'Documenting at the end builds the baseline for next time.')],
    lab: { task: 'In the Terminal Lab "Basic device setup" challenge, configure the hostname, an enable secret, a console password with login, a MOTD banner, save the configuration and confirm it survives a reload.', solution: '~~~ios\nenable\nconfigure terminal\nhostname SW1\nenable secret Cl@ss123\nbanner motd #Authorized access only#\nline console 0\n password C0nsole!\n login\n logging synchronous\nend\ncopy running-config startup-config\nreload\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-basic' } },
    summary: ['Modes: user EXEC >, privileged #, global (config)#, then sub-modes.', 'Abbreviate, use ? and Tab; "do" runs EXEC commands in config mode.', 'running-config (RAM) vs startup-config (NVRAM); save with copy run start / wr.', 'enable secret beats enable password; type 7 is weak.', 'Troubleshoot: define, gather, analyse, eliminate, hypothesise/test, solve/verify, document.'],
    cards: [['Return to privileged EXEC from any config mode', '«end» or Ctrl+Z.'], ['Console settings', '9600 baud, 8 data bits, no parity, 1 stop bit, no flow control.'], ['Stop IOS resolving typos as hostnames', '«no ip domain lookup».']],
    refs: [BLUEPRINT, 'Cisco IOS XE Basic System Management / Using the CLI configuration guides (cisco.com)'],
  },
];
