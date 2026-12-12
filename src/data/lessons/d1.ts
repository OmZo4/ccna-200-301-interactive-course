import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const d1: Lesson[] = [
  {
    id: 'd1-cabling', domain: '1', title: 'Copper and fiber cabling, connectors and pinouts', objectives: ['1.1'], scope: 'exam', minutes: 35,
    learn: ['Compare UTP categories, speeds and the 100 m limit', 'Know straight-through vs crossover pinouts and Auto-MDIX', 'Compare single-mode and multimode fiber', 'Recognise SFP/SFP+ transceivers and common connectors'],
    intuition: `
      Copper cables send **electricity**: cheap and easy, but signals fade with distance and pick up electrical noise. Fiber sends **light**: immune to electrical interference and able to go kilometres. Multimode fiber has a wide core where light bounces along many paths — fine for a building. Single-mode has a tiny core with one path of laser light — needed for long distances.
    `,
    technical: `
      ### Twisted-pair copper (UTP/STP)
      - Four twisted pairs; twisting cancels **crosstalk** and **EMI**. STP/FTP add shielding for noisy environments.
      - Connector: **RJ-45** (8P8C). Maximum segment length for Ethernet over twisted pair: **100 m**.
      | Category | Typical Ethernet | Notes |
      |---|---|---|
      | Cat 5e | 1000BASE-T (1 Gbps) | All 4 pairs used for 1G |
      | Cat 6 | 1 Gbps; 10GBASE-T up to ~55 m | |
      | Cat 6a | 10GBASE-T to 100 m | Common for new builds and Wi-Fi 6/6E APs (multigigabit) |
      | Cat 8 | 25/40GBASE-T to 30 m | Data centres |
      Naming: **10BASE-T, 100BASE-TX, 1000BASE-T, 10GBASE-T** → speed (Mbps), BASE = baseband, T = twisted pair.

      ### Pinouts
      - 10/100BASE-T use two pairs: pins **1,2** and **3,6**. 1000BASE-T and faster use all four pairs bidirectionally.
      - **Straight-through** (T568B both ends): connects unlike devices — PC↔switch, router↔switch.
      - **Crossover** (T568A one end, T568B other): connects like devices — switch↔switch, PC↔PC, router↔router, PC↔router (both transmit on 1,2).
      - **Auto-MDIX** (default on most modern ports) detects and swaps pairs automatically, so either cable works — but exam questions about *which* cable is required assume no Auto-MDIX.
      - **Rollover (console)** cable: pins reversed 1↔8; connects a PC serial/USB adapter to a device console port. Modern devices also offer USB console.

      ### Fiber optics
      | | Multimode (MMF) | Single-mode (SMF) |
      |---|---|---|
      | Core | 50 or 62.5 µm | ~9 µm |
      | Light source | LED / VCSEL (850 nm) | Laser (1310/1550 nm) |
      | Distance | Hundreds of metres (e.g. 10GBASE-SR ~300–400 m on OM3/OM4) | Kilometres (10GBASE-LR 10 km, ER 40 km) |
      | Cost | Cheaper optics | More expensive optics |
      | Jacket colour (convention) | Aqua (OM3/OM4), orange (OM1/2) | Yellow |
      - Fiber is immune to EMI, cannot be tapped easily, and supports far higher distances; it needs a transmit and receive strand (or BiDi optics using two wavelengths on one strand).
      - Connectors: **LC** (small, most common on SFPs), **SC** (square push-pull), ST (bayonet, legacy), MPO/MTP (multi-fiber for 40/100G).
      - Suffixes: **SR** short reach (MMF), **LR** long reach (SMF), **ER/ZR** extended.

      ### Transceivers
      Switch uplink ports are often **SFP** (1G) / **SFP+** (10G) / SFP28 (25G) / QSFP (40/100G) cages, into which you insert the optic (or a copper **DAC** twinax cable) matching the cable type and distance. Both ends must use compatible optics (same wavelength/standard).

      ### Other media
      - **Coaxial**: cable broadband (DOCSIS).
      - **Wireless**: 802.11 (Domain 1.5).
      - **Power over Ethernet (PoE)**: copper pairs also deliver power (802.3af 15.4 W, 802.3at PoE+ 30 W, 802.3bt up to 60/90 W at the PSE).
    `,
    visual: { md: '~~~text\nT568B pin order:  1 W/O  2 O  3 W/G  4 B  5 W/B  6 G  7 W/Br  8 Br\nT568A pin order:  1 W/G  2 G  3 W/O  4 B  5 W/B  6 O  7 W/Br  8 Br\nStraight-through = B↔B (or A↔A)     Crossover = A↔B (pairs 2 and 3 swapped)\n\n  PC ──straight── Switch ──crossover── Switch ──straight── Router\n  Router ──crossover── Router         PC ──crossover── Router\n\nMMF: wide core, many light paths (modal dispersion) → shorter distance\n      ════════╲╱╲╱╲╱╲╱════════\nSMF: narrow core, one path → kilometres\n      ════════────────════════\n~~~', caption: 'Pinouts and fiber modes at a glance.' },
    realWorld: `
      A campus uses Cat 6/6a UTP from access switches to desks (≤ 100 m, so wiring closets are placed accordingly), multimode fiber between closets in the same building, and single-mode fiber between buildings. Data centres use DAC cables for short top-of-rack links and fiber for longer runs.
    `,
    packet: `
      Layer 1 does not understand frames — it encodes bits as voltages or light pulses. Bad cabling corrupts bits, so the receiving NIC computes a different **FCS** and discards the frame, incrementing **CRC / input errors**. Upper layers then see loss (TCP retransmits; voice breaks up).
    `,
    config: `
      Cabling is physical, but IOS lets you inspect and sometimes test it:
      ~~~ios
      SW1# show interfaces status                     ! connected/notconnect, speed, duplex, media type
      SW1# show interfaces g1/0/1 transceiver detail   ! SFP optical power levels (DOM)
      SW1# test cable-diagnostics tdr interface g1/0/1 ! TDR cable test on supported copper ports
      SW1# show cable-diagnostics tdr interface g1/0/1
      SW1(config-if)# mdix auto                        ! Auto-MDIX (default on most platforms)
      ~~~
    `,
    verify: `
      ~~~ios
      SW1# show interfaces status
      Port      Name   Status       Vlan  Duplex  Speed Type
      Gi1/0/1          connected    10    a-full  a-1000 10/100/1000BaseTX
      Te1/1/1          connected    trunk   full    10G  SFP-10GBase-LR
      ~~~
      The Type column reveals copper vs fiber optic type.
    `,
    troubleshoot: `
      | Symptom | Likely physical cause |
      |---|---|
      | «notconnect», no LED | broken cable, wrong pinout without Auto-MDIX, unplugged, wrong optic, TX/RX fibers swapped |
      | link flapping (up/down logs) | damaged cable/connector, bad optic, power issues |
      | CRC / input errors increasing | bad cable, EMI near power lines, dirty fiber, cable too long |
      | link up at 100 Mbps instead of 1 Gbps | one of the four pairs broken (1000BASE-T needs all four) |
      | fiber link down with matching optics | SMF optic on MMF cable (or vice versa), wavelength mismatch, distance exceeded, dirty connector |
    `,
    traps: [
      'UTP Ethernet limit is **100 m** per segment regardless of category (for the standard speeds).',
      'Switch-to-switch = **crossover** (without Auto-MDIX); PC-to-switch = **straight-through**; PC-to-router = **crossover**.',
      '**Single-mode** = long distance, laser, yellow jacket, small core; **multimode** = shorter distance, LED/VCSEL, larger core.',
      '1000BASE-T uses **all four** pairs; 100BASE-TX uses two.',
    ],
    quiz: [
      q('dc1', '1.1', 'Two buildings are 8 km apart. Which medium is appropriate?', [['Cat 6a UTP', 'Limited to 100 m.'], ['OM4 multimode fiber with SR optics', 'Multimode SR reaches only hundreds of metres.'], ['Single-mode fiber with LR optics', '10GBASE-LR supports 10 km over SMF.'], ['Coaxial cable', 'Not used for this purpose.']], 2),
      q('dc2', '1.1', 'Without Auto-MDIX, which cable connects two switches?', [['Straight-through', 'Used between unlike devices (PC–switch).'], ['Crossover', 'Like devices transmit on the same pins, so pairs must be crossed.'], ['Rollover', 'Used for console access.'], ['Any of the above', 'Only a crossover works without Auto-MDIX.']], 1),
      q('dc3', '1.1', 'A 1000BASE-T link negotiates only 100 Mbps. What is the most likely cause?', [['Duplex mismatch', 'That causes errors/late collisions, not a speed drop.'], ['One or two of the four pairs are damaged', '1000BASE-T requires all four pairs; with two pairs only 100BASE-TX can work.'], ['The cable is single-mode fiber', 'BASE-T is copper.'], ['The switch port is in the wrong VLAN', 'VLANs do not affect link speed.']], 1),
      q('dc4', '1.1', 'Which statement about multimode fiber is true?', [['It uses a ~9 µm core', 'That is single-mode.'], ['It supports longer distances than single-mode', 'Single-mode goes much further.'], ['It typically uses LED or VCSEL light sources at 850 nm', 'Correct.'], ['It is susceptible to EMI', 'All fiber is immune to EMI.']], 2),
    ],
    drag: [match('dcd1', '1.1', 'Match each connection to the required cable (no Auto-MDIX).', [['PC to switch', 'Straight-through'], ['Switch to switch', 'Crossover'], ['Router to router (Ethernet)', 'Crossover'], ['Router to switch', 'Straight-through'], ['Laptop to router console port', 'Rollover / console cable']], 'Unlike devices = straight-through; like devices = crossover.')],
    lab: { task: 'A new fiber uplink between two closets 600 m apart stays down. One side has an SFP-10G-SR, the other an SFP-10G-LR, connected with OM4 multimode fiber. Identify all problems and the fix.', solution: 'The optics do not match (SR = 850 nm multimode, LR = 1310 nm single-mode) and 600 m also exceeds typical 10GBASE-SR reach on OM4 (~400 m). Fix: use single-mode fiber with LR optics at both ends (or keep MMF only if the distance is within the SR limit and both ends are SR).' },
    summary: ['UTP: RJ-45, 100 m, Cat 5e/6/6a for 1G/10G.', 'Straight-through for unlike devices; crossover for like devices; Auto-MDIX hides this.', 'MMF: short reach, aqua/orange; SMF: long reach, laser, yellow.', 'SFP/SFP+ optics must match each other and the fiber type.', 'CRC errors usually mean physical problems.'],
    cards: [['Max UTP Ethernet segment length', '100 metres.'], ['Fiber for 10+ km', 'Single-mode (e.g. 10GBASE-LR/ER).'], ['Cable for switch-to-switch without Auto-MDIX', 'Crossover.'], ['Pins used by 100BASE-TX', '1, 2, 3 and 6.']],
    refs: [BLUEPRINT, 'IEEE 802.3 (clauses for 10/100/1000BASE-T, 10GBASE-SR/LR)', 'ANSI/TIA-568 cabling standards (T568A/T568B)'],
  },
  {
    id: 'd1-interfaces', domain: '1', title: 'Interface problems: speed, duplex, collisions and errors', objectives: ['1.1'], scope: 'exam', minutes: 35,
    learn: ['Understand auto-negotiation of speed and duplex', 'Diagnose duplex mismatches from counters', 'Read show interfaces error counters', 'Know collision domains, CSMA/CD and late collisions'],
    intuition: `
      **Half duplex** is a walkie-talkie: only one side talks at a time, and if both talk at once there is a collision. **Full duplex** is a phone: both talk simultaneously. If one side thinks it is on a phone and the other on a walkie-talkie, the walkie-talkie side keeps "detecting collisions" while the phone side sees garbled messages — a **duplex mismatch**: the link works, but slowly and with errors.
    `,
    technical: `
      ### Speed and duplex
      - **Auto-negotiation** (IEEE 802.3) lets both ends advertise capabilities and choose the best common speed and duplex. It is the default and the recommended setting.
      - If one side is **hard-coded** and the other is on auto: the auto side can usually still detect the **speed** (by sensing the signal — "parallel detection") but cannot detect duplex, so it assumes **half duplex** at 10/100 Mbps (full at 1 Gbps). Result: **duplex mismatch**.
      - Best practice: **auto on both ends**, or **hard-code both ends identically**.
      - A **speed** mismatch with both ends hard-coded differently → the link stays **down**.

      ### Collisions and CSMA/CD
      - Shared/half-duplex Ethernet uses **CSMA/CD** (Carrier Sense Multiple Access with Collision Detection): listen before sending; if a collision is detected, send a jam signal and back off for a random time.
      - Full-duplex links **disable CSMA/CD** and have **no collisions**.
      - **Collision domain**: devices that can collide. A hub = one collision domain; **each switch port = its own collision domain**.
      - **Late collision**: a collision detected after the first 64 bytes were sent. In modern networks it almost always indicates a **duplex mismatch** (or a cable longer than allowed).

      ### Reading «show interfaces» counters
      | Counter | Meaning | Typical cause |
      |---|---|---|
      | **runts** | frames < 64 bytes | collisions, duplex mismatch, bad NIC |
      | **giants** | frames > max size (1518/1522) | jumbo-frame mismatch, bad NIC |
      | **CRC** | FCS check failed | bad cable, EMI, duplex mismatch (on full side) |
      | **input errors** | total of runts, giants, CRC, frame, overrun, ignored… | physical issues |
      | **output errors** | frames that could not be transmitted | collisions on half duplex, hardware |
      | **collisions** | normal collisions (half duplex only) | expected on half duplex; none on full |
      | **late collisions** | collision after 64 bytes | **duplex mismatch** (half-duplex side) |
      | **interface resets** | interface was reset | flapping, keepalive failures |
      | **output drops** | queue full, packets discarded | congestion, speed mismatch between in/out links |

      **Duplex mismatch signature**: the **half-duplex side** shows **collisions and late collisions**; the **full-duplex side** shows **CRC errors and runts**.
    `,
    visual: { md: '~~~text\n SW1 Gi0/1  speed 100, duplex full (hard-coded)  ───────  PC NIC: auto\n                                                         → senses 100 Mbps\n                                                         → cannot negotiate duplex\n                                                         → falls back to HALF\n\n SW1 counters: CRC ↑  runts ↑        PC counters: late collisions ↑\n Throughput collapses under load; small pings may still succeed.\n~~~', caption: 'How a duplex mismatch forms when only one side is hard-coded.' },
    realWorld: `
      A classic help-desk mystery: "the file server is extremely slow, but ping works fine". The server NIC was hard-coded to 100/full years ago; the switch was replaced with one on auto, which fell back to half duplex. Under load the link collapses with late collisions. Fix both ends to auto.
    `,
    packet: `
      On a mismatched link, when the full-duplex side transmits while the half-duplex side is also transmitting, the half-duplex side detects a "collision", stops mid-frame and later retransmits. The full side receives truncated frames (**runts**) and frames with bad FCS (**CRC**). TCP sees loss, shrinks its window, and throughput drops dramatically.
    `,
    config: `
      ~~~ios
      SW1(config)# interface g0/1
      SW1(config-if)# speed auto          ! or 10 | 100 | 1000
      SW1(config-if)# duplex auto         ! or full | half
      SW1(config-if)# description Link to FileServer
      SW1(config-if)# end
      SW1# clear counters g0/1            ! reset counters to see if errors still increase
      ~~~
      Undo hard-coding with «no speed» / «no duplex» (returns to auto).
    `,
    verify: `
      ~~~ios
      SW1# show interfaces g0/1
      GigabitEthernet0/1 is up, line protocol is up (connected)
        Hardware is Gigabit Ethernet, address is 5254.0012.3401
        Full-duplex, 100Mb/s, media type is 10/100/1000BaseTX
           5 minute input rate 812000 bits/sec, 410 packets/sec
           2 runts, 0 giants, 0 throttles
           1532 input errors, 1488 CRC, 0 frame, 0 overrun, 0 ignored
           0 output errors, 0 collisions, 3 interface resets
           0 late collision, 0 deferred
      SW1# show interfaces status          ! "a-full a-100" = auto-negotiated; "full 100" = hard-coded
      ~~~
      Here the switch (full) shows CRC and runts → the other side is probably half duplex.
    `,
    troubleshoot: `
      1. «show interfaces status» on both ends — compare speed/duplex and whether they are "a-" (auto) or fixed.
      2. «show interfaces» — check which counters increase (clear counters, wait, re-check).
      3. CRC without late collisions on the other side → cabling/EMI. Late collisions → duplex. Giants → MTU/jumbo mismatch. Output drops → congestion.
      4. Fix: make both sides auto (or both identical), replace cables, check cable length.
      5. CDP also logs «%CDP-4-DUPLEX_MISMATCH» between Cisco devices.
    `,
    traps: [
      'Late collisions = **duplex mismatch** (seen on the half-duplex side).',
      'Full-duplex links have **no collisions** — a nonzero collision counter on a full-duplex port is a red flag.',
      'If auto-negotiation fails, a 10/100 port defaults to **half duplex**; a 1 Gbps port to full.',
      'Each switch port is a separate collision domain; all ports in a VLAN are one broadcast domain.',
    ],
    quiz: [
      q('di1', '1.1', 'SW1 Gi0/5 shows increasing late collisions. What is the most likely cause?', [['Bad cable causing EMI', 'EMI typically shows as CRC errors, not late collisions.'], ['Duplex mismatch, with Gi0/5 running half duplex', 'Late collisions on a port indicate it is half duplex while the peer is full.'], ['MTU mismatch', 'That shows up as giants.'], ['STP blocking', 'Blocking does not create collisions.']], 1),
      q('di2', '1.1', 'A switch port is hard-coded to 100/full; the attached PC uses auto-negotiation. What happens?', [['PC negotiates 100/full', 'It cannot negotiate duplex with a hard-coded peer.'], ['PC detects 100 Mbps and falls back to half duplex', 'Speed is sensed; duplex defaults to half → mismatch.'], ['The link stays down', 'Speed can be sensed, so the link comes up.'], ['PC selects 1000/full', 'The switch port is fixed at 100.']], 1),
      q('di3', '1.1', 'Which counter indicates frames larger than the maximum allowed size?', [['Runts', 'Runts are too small.'], ['Giants', 'Correct.'], ['CRC', 'CRC indicates a failed checksum.'], ['Throttles', 'Throttles relate to input buffer pressure.']], 1),
    ],
    drag: [match('did1', '1.1', 'Match each counter to its most likely cause.', [['Late collisions', 'Duplex mismatch (half-duplex side)'], ['CRC errors (no collisions on peer)', 'Bad cable or EMI'], ['Giants', 'Jumbo frame / MTU mismatch'], ['Output drops', 'Congestion — queue full'], ['Interface resets with up/down logs', 'Link flapping']], 'Learn to map counters to causes — this is objective 1.1.')],
    lab: { task: 'Open the troubleshooting lab "Duplex mismatch to the file server". Investigate both devices, identify the root cause and the fix.', solution: 'See the lab solution: the switch is hard-coded 100/full, the server NIC autonegotiates and falls back to half. Configure «speed auto» and «duplex auto» on the switch port (or hard-code both sides identically) and clear counters.', link: { label: 'Open the lab', to: '#lab-duplex' } },
    summary: ['Auto-negotiation both sides, or identical fixed settings both sides.', 'Auto vs fixed → duplex mismatch (auto side falls back to half at 10/100).', 'Half side: collisions/late collisions. Full side: CRC/runts.', 'Full duplex = no CSMA/CD, no collisions.', 'Use show interfaces / status and clear counters to watch trends.'],
    cards: [['Duplex mismatch signature', 'Half side: late collisions. Full side: CRC errors and runts.'], ['Runt size', 'Less than 64 bytes.'], ['Collision domain per switch port?', 'Yes — each switch port is its own collision domain.']],
    refs: [BLUEPRINT, 'IEEE 802.3 Clause 28 (Auto-Negotiation)'],
  },
  {
    id: 'd1-virtualization', domain: '1', title: 'Hypervisors, virtual machines and containers', objectives: ['1.2'], scope: 'exam', minutes: 30,
    learn: ['Explain what a hypervisor does', 'Compare Type 1 and Type 2 hypervisors', 'Explain virtual switches and VM networking', 'Compare VMs and containers', 'Relate virtualisation to cloud and network functions (NFV)'],
    intuition: `
      A **virtual machine** is a whole pretend computer — its own operating system — running as software on a real server, like many flats inside one building. A **container** is more like many rooms sharing one flat's kitchen and plumbing (the host OS kernel): lighter and faster to start, but all rooms must use the same kind of plumbing.
    `,
    technical: `
      ### Hypervisors
      A **hypervisor** (virtual machine monitor) shares physical CPU, memory, storage and NICs among **virtual machines (VMs)**, each running its own guest operating system.
      | | Type 1 (bare metal) | Type 2 (hosted) |
      |---|---|---|
      | Runs on | Directly on hardware | On top of a host OS |
      | Examples | VMware ESXi, Microsoft Hyper-V, KVM, Xen | VMware Workstation, VirtualBox, Parallels |
      | Use | Data centres, production | Desktops, labs, testing |
      | Performance | Higher, less overhead | Lower |

      ### VM networking
      - Each VM has one or more **vNICs** with their own MAC addresses.
      - The hypervisor runs a **virtual switch (vSwitch)** that connects vNICs to each other and to the physical NICs (uplinks). VMware vSphere Standard/Distributed Switch, Hyper-V virtual switch, Linux bridge / Open vSwitch.
      - vSwitches support **VLANs**: the physical switch port facing a virtualisation host is therefore usually an **802.1Q trunk** carrying several VLANs, and often part of an **EtherChannel/LACP** bundle for bandwidth and redundancy (objective 2.2.d).
      - VMs can **migrate live** between hosts (vMotion), so the same MAC/VLAN must be available on every host's uplinks.

      ### Containers
      - A **container** packages an application with its libraries and dependencies, sharing the **host OS kernel**. Runtime: Docker, containerd, CRI-O. Orchestration: **Kubernetes**.
      - Much lighter than VMs: megabytes instead of gigabytes, start in seconds or less, higher density.
      - Isolation is weaker than a VM (shared kernel). Containers can run inside VMs.
      - Networking: containers get virtual interfaces attached to a bridge on the host (e.g. docker0), often with NAT/port mapping, or overlay networks (VXLAN) across hosts.

      ### VMs vs containers
      | | VM | Container |
      |---|---|---|
      | Includes | Full guest OS + app | App + dependencies only |
      | Kernel | Own kernel | Shares host kernel |
      | Size / boot | GBs / minutes | MBs / seconds |
      | Isolation | Strong | Process-level |
      | Typical use | Mixed OSs, legacy apps | Microservices, CI/CD, cloud-native apps |

      ### Why network engineers care
      - **Cloud computing** (IaaS, PaaS, SaaS) is built on virtualisation.
      - **NFV (Network Functions Virtualisation)**: routers, firewalls, WLCs and load balancers run as VMs or containers (e.g. Catalyst 8000V, virtual ASA/FTD, Catalyst 9800-CL WLC).
      - Traffic between VMs on the same host may never touch a physical switch — visibility and security must be applied in the virtual layer.
    `,
    visual: { md: '~~~text\n┌─────────────── Physical server ────────────────┐   ┌──────── Container host ────────┐\n│  VM1        VM2        VM3                     │   │  ctr A   ctr B   ctr C          │\n│ [App]      [App]      [App]                    │   │ [App]   [App]   [App]           │\n│ [Guest OS] [Guest OS] [Guest OS]               │   │ [libs]  [libs]  [libs]          │\n│   vNIC        vNIC       vNIC                  │   │ ── container runtime ──         │\n│ ──────── virtual switch (VLAN 10, 20) ──────── │   │ ── host OS (shared kernel) ──   │\n│ ─────────── Type 1 hypervisor ──────────────── │   │ ── hardware ──                  │\n│ ─────────── hardware: CPU RAM NICs ─────────── │   └─────────────────────────────────┘\n└──────────── pNIC1 ── pNIC2 ────────────────────┘\n               │ 802.1Q trunk / LACP bundle\n          physical switch\n~~~', caption: 'Type 1 hypervisor with a virtual switch vs a container host.' },
    realWorld: `
      A data centre runs hundreds of VMs per rack on ESXi or KVM clusters; each host has two or four 25 Gbps uplinks in an LACP bundle trunking dozens of VLANs to a pair of leaf switches. Development teams deploy microservices as containers on Kubernetes, which itself runs on VMs in a public cloud.
    `,
    packet: `
      Two VMs on the same host and VLAN communicate through the vSwitch in memory — frames never leave the server. A VM talking to a VM on another host leaves through a pNIC, tagged with its VLAN on the trunk, and the physical switch sees the VM's virtual MAC address (so a single switch port may learn dozens of MACs).
    `,
    config: `
      Switch port facing a virtualisation host (objective 2.2.d):
      ~~~ios
      SW1(config)# interface range g1/0/1 - 2
      SW1(config-if-range)# switchport mode trunk
      SW1(config-if-range)# switchport trunk allowed vlan 10,20,30
      SW1(config-if-range)# switchport trunk native vlan 999
      SW1(config-if-range)# spanning-tree portfast trunk     ! host, not a switch: skip listening/learning
      SW1(config-if-range)# channel-group 5 mode active       ! LACP bundle to the host's NIC team
      ~~~
      (Only if the hypervisor's vSwitch is configured for LACP; otherwise leave the ports independent and let the hypervisor balance by virtual port ID.)
    `,
    verify: `
      ~~~ios
      SW1# show mac address-table interface g1/0/1    ! many VM MACs on one port
      SW1# show interfaces trunk
      SW1# show etherchannel summary
      ~~~
    `,
    troubleshoot: `
      - VM cannot reach the network but others on the host can → VM in a VLAN not allowed on the trunk, or wrong port group VLAN ID.
      - VM loses connectivity after live migration → destination host's uplinks lack that VLAN.
      - LACP configured on the switch but not on the hypervisor → ports suspended or stand-alone.
    `,
    traps: [
      'Type 1 = **bare metal** (ESXi, Hyper-V, KVM); Type 2 = **hosted** on an OS (VirtualBox, Workstation).',
      'Containers **share the host kernel**; VMs each have their own OS.',
      'A virtual switch is software inside the hypervisor; it can tag VLANs like a physical switch.',
    ],
    quiz: [
      q('dv1', '1.2', 'Which is a Type 1 hypervisor?', [['VirtualBox', 'Runs on a host OS — Type 2.'], ['VMware Workstation', 'Type 2.'], ['VMware ESXi', 'Installed directly on hardware — Type 1.'], ['Docker', 'A container runtime, not a hypervisor.']], 2),
      q('dv2', '1.2', 'What is a key difference between containers and VMs?', [['Containers include a full guest OS', 'VMs do; containers do not.'], ['Containers share the host operating system kernel', 'Correct — which makes them lightweight.'], ['VMs start faster than containers', 'The opposite.'], ['Containers require a Type 2 hypervisor', 'Containers need a container runtime, not a hypervisor.']], 1),
      q('dv3', '1.2', 'A server hosts VMs in VLANs 10, 20 and 30. How should the attached switch port be configured?', [['Access port in VLAN 10', 'Only VLAN 10 would be carried.'], ['802.1Q trunk allowing VLANs 10, 20 and 30', 'The vSwitch tags VM traffic, so the port must trunk those VLANs.'], ['Routed port with an IP address', 'The host needs Layer 2 VLANs, not a routed link.'], ['Voice VLAN port', 'Voice VLAN is for IP phones.']], 1),
    ],
    drag: [match('dvd1', '1.2', 'Match each item to its description.', [['Type 1 hypervisor', 'Runs directly on server hardware'], ['Type 2 hypervisor', 'Runs as an application on a host OS'], ['Container', 'App + dependencies sharing the host kernel'], ['Virtual switch', 'Software switch connecting vNICs inside a host'], ['NFV', 'Network functions such as routers/firewalls as VMs']], 'These are the key terms for objective 1.2.')],
    lab: { task: 'Configure (on paper or in the terminal) the switch port Gi0/1 that connects to a hypervisor whose VMs use VLANs 10 and 20, with native VLAN 999 and PortFast for a trunk.', solution: '~~~ios\ninterface g0/1\n switchport mode trunk\n switchport trunk allowed vlan 10,20\n switchport trunk native vlan 999\n spanning-tree portfast trunk\n~~~' },
    summary: ['Hypervisor shares hardware among VMs; Type 1 bare metal, Type 2 hosted.', 'VMs have their own OS; containers share the host kernel and are lighter.', 'vSwitches connect VMs and tag VLANs; host-facing switch ports are trunks, often LACP.', 'NFV runs network functions as VMs/containers.'],
    cards: [['Type 1 hypervisor examples', 'VMware ESXi, Microsoft Hyper-V, KVM, Xen.'], ['What do containers share?', 'The host OS kernel.'], ['Switch port to a VM host carrying multiple VLANs', '802.1Q trunk (optionally LACP).']],
    refs: [BLUEPRINT],
  },
  {
    id: 'd1-ipv4', domain: '1', title: 'IPv4 addressing, assignment and troubleshooting', objectives: ['1.3'], scope: 'exam', minutes: 35,
    learn: ['Choose public vs private addressing correctly', 'Assign addresses statically or dynamically on routers, switches and hosts', 'Systematically troubleshoot IPv4 addressing problems', 'Recognise common symptoms: wrong mask, wrong gateway, duplicate IP, APIPA'],
    intuition: `
      Addressing mistakes are like wrong house numbers: the house exists, but letters go to the wrong place or nowhere. Most "network is down" tickets for a single user turn out to be one of five things: no address, wrong mask, wrong gateway, wrong DNS, or someone else using the same address.
    `,
    technical: `
      ### Address assignment methods
      | Method | Where | Notes |
      |---|---|---|
      | Static | Router/switch interfaces, servers, printers | Manual; must be documented and excluded from DHCP |
      | DHCP | Most clients; router WAN interfaces («ip address dhcp») | Central, automatic; reservations for fixed hosts |
      | APIPA (169.254/16) | Windows/macOS when DHCP fails | Self-assigned; only works on the local link |
      | SLAAC/DHCPv6 | IPv6 | See 1.4 |

      ### Which address types to use where
      - **Private (RFC 1918)** inside organisations; translated with NAT/PAT at the Internet edge.
      - **Public** on Internet-facing interfaces and published services (often via static NAT).
      - **/30 or /31** on point-to-point router links; **/32 loopbacks** for router IDs and management.
      - Gateways are conventionally the first (.1) or last usable address — consistency matters more than which.

      ### Configuration on Cisco devices
      Router interface:
      ~~~ios
      R1(config)# interface g0/0
      R1(config-if)# ip address 192.168.10.1 255.255.255.0
      R1(config-if)# no shutdown          ! router interfaces are shut by default
      R1(config-if)# interface g0/1
      R1(config-if)# ip address dhcp      ! get an address from the ISP
      ~~~
      Layer 2 switch management (a 2960 cannot route; it has one management SVI and a default gateway):
      ~~~ios
      SW1(config)# interface vlan 1
      SW1(config-if)# ip address 192.168.10.2 255.255.255.0
      SW1(config-if)# no shutdown
      SW1(config-if)# exit
      SW1(config)# ip default-gateway 192.168.10.1
      ~~~

      ### Troubleshooting checklist for a host
      1. **Does it have an address?** «ipconfig» — 169.254.x.x = DHCP failed; 0.0.0.0 = no address.
      2. **Is the mask correct?** Compare with the router interface.
      3. **Is the gateway correct and in the same subnet?** Ping the gateway.
      4. **Is the address unique?** Duplicate → "address conflict" warnings, intermittent loss; check ARP tables for the IP mapped to an unexpected MAC.
      5. **Is DNS correct?** Ping an IP vs a name.
      6. **Router side**: interface up/up? Right IP/mask? Return route to the host's subnet?
      ### Ping sequence (divide and conquer)
      «ping 127.0.0.1» (TCP/IP stack) → «ping own IP» (NIC) → «ping gateway» (local network) → «ping remote IP» (routing) → «ping name» (DNS).
    `,
    visual: { widget: 'subnetcalc', caption: 'Use the calculator to check whether a host address, mask and gateway are consistent.' },
    realWorld: `
      DHCP is used for nearly all clients; servers and network devices are static and documented in an IPAM (IP Address Management) tool. Duplicate IPs usually appear when someone gives a device a static address inside the DHCP pool. Excluding static ranges from DHCP pools prevents this.
    `,
    packet: `
      With a wrong mask (e.g. /16 instead of /24), a host thinks remote addresses in 192.168.x.x are local and ARPs for them instead of sending to the gateway — those ARPs go unanswered (unless the router does proxy ARP). With a wrong gateway, local traffic works but every remote packet is sent to a MAC that does not route.
    `,
    config: `
      Excluding static addresses from DHCP and reserving a printer address (IOS DHCP server):
      ~~~ios
      R1(config)# ip dhcp excluded-address 192.168.10.1 192.168.10.20
      R1(config)# ip dhcp pool LAN10
      R1(dhcp-config)# network 192.168.10.0 255.255.255.0
      R1(dhcp-config)# default-router 192.168.10.1
      R1(dhcp-config)# dns-server 10.99.0.53
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show ip interface brief
      R1# show ip interface g0/0        ! address, mask, helper, ACLs
      R1# show ip arp                    ! who owns which IP
      R1# show ip dhcp conflict          ! addresses the DHCP server found in use
      ~~~
      Host: «ipconfig /all», «ip addr show», «ifconfig», «arp -a».
    `,
    troubleshoot: `
      | Symptom | Probable cause |
      |---|---|
      | 169.254.x.x address | DHCP server unreachable (relay missing, server down, pool exhausted, wrong VLAN) |
      | Can ping local hosts, not remote | Default gateway missing/wrong; router missing return route |
      | Can ping gateway, not Internet | NAT, default route, ACL on edge |
      | Intermittent connectivity, "address conflict" pop-up | Duplicate IP |
      | Some local hosts unreachable | Mask mismatch |
      | IOS: «% ... overlaps with ...» | Two interfaces in the same subnet |
    `,
    traps: [
      'A Layer 2 switch needs «ip default-gateway» for its management SVI to reach remote networks — not «ip route».',
      'Router physical interfaces are **shut down by default**; switch ports are not.',
      '169.254.0.0/16 indicates DHCP failure, not a configured address.',
      'A host and its gateway must be in the same subnet.',
    ],
    quiz: [
      q('d1i1', '1.3', 'A PC has 192.168.20.55/24 with gateway 192.168.2.1. What happens?', [['Everything works', 'The gateway is not in the PC\'s subnet, so remote traffic cannot be sent to it.'], ['Local hosts reachable; remote networks unreachable', 'Local delivery uses ARP for local hosts; remote traffic needs a reachable gateway.'], ['Nothing is reachable', 'Local hosts in 192.168.20.0/24 still work.'], ['The PC receives an APIPA address', 'APIPA only appears when DHCP fails on a DHCP client.']], 1),
      q('d1i2', '1.3', 'Which command lets a Cisco 2960 Layer 2 switch reach a management station on another subnet?', [['ip route 0.0.0.0 0.0.0.0 192.168.10.1', 'An L2-only switch with IP routing disabled uses ip default-gateway.'], ['ip default-gateway 192.168.10.1', 'Correct.'], ['ip routing', 'Not supported on L2-only switches, and not needed.'], ['default-router 192.168.10.1', 'That is a DHCP pool option.']], 1),
      q('d1i3', '1.3', 'A Windows host shows 169.254.33.7. What should you check first?', [['DNS server setting', 'DNS is not involved in address assignment.'], ['DHCP reachability (server, relay, VLAN, pool)', 'APIPA means no DHCP offer was received.'], ['The default route on the edge router', 'Irrelevant to obtaining a local address.'], ['The NAT configuration', 'NAT does not assign client addresses.']], 1),
    ],
    drag: [order('d1id1', '1.3', 'Order the ping tests used to isolate a host connectivity problem (closest first).', ['ping 127.0.0.1', 'ping the host\'s own IP', 'ping the default gateway', 'ping a remote IP address', 'ping a remote host by name'], 'Each step adds one more component: stack, NIC, LAN, routing, DNS.')],
    lab: { task: 'Open the troubleshooting lab "PC cannot reach the Internet" and find the addressing mistake.', solution: 'See the lab solution (wrong default gateway on the PC).', link: { label: 'Open the lab', to: '#lab-no-internet' } },
    summary: ['Private inside + NAT; public at the edge.', 'Routers: ip address + no shutdown; L2 switches: SVI + ip default-gateway.', 'Exclude static addresses from DHCP pools.', 'Check address → mask → gateway → uniqueness → DNS.', '169.254 = DHCP failure.'],
    cards: [['Router interface default state', 'Administratively down (needs no shutdown).'], ['L2 switch gateway command', '«ip default-gateway A.B.C.D».'], ['Ping order to isolate faults', 'loopback → own IP → gateway → remote IP → name.']],
    refs: [BLUEPRINT, rfc(1918, 'Private addressing'), rfc(3927, 'IPv4 link-local (APIPA)')],
  },
  {
    id: 'd1-ipv6', domain: '1', title: 'IPv6 addressing: format, types and prefix sizing', objectives: ['1.4'], scope: 'exam', minutes: 40,
    learn: ['Write and compress IPv6 addresses correctly', 'Identify global unicast, unique local, link-local, multicast, loopback and unspecified addresses', 'Understand the /48 – /64 prefix structure', 'Compare the IPv6 header with IPv4'],
    intuition: `
      IPv4 has about 4 billion addresses — fewer than people on Earth. IPv6 has 2¹²⁸ — enough to give every grain of sand its own network. Because there are so many, IPv6 never needs to squeeze: **every LAN gets a /64**, every device gets several addresses, and NAT is no longer needed for address conservation.
    `,
    technical: `
      ### Format
      - 128 bits written as **eight hextets** of 4 hex digits: 2001:0DB8:00A0:0000:0000:0000:0000:0010.
      - **Rule 1**: omit **leading zeros** in each hextet → 2001:DB8:A0:0:0:0:0:10.
      - **Rule 2**: replace **one** run of consecutive all-zero hextets with «::» → **2001:DB8:A0::10**. Only once per address (otherwise ambiguous). Replace the longest run; if tied, the first.
      - Prefix length written as /n like CIDR: 2001:DB8:A0::/64.

      ### Address types
      | Type | Prefix | Scope / use |
      |---|---|---|
      | **Global unicast (GUA)** | **2000::/3** (2000:: – 3FFF::) | Internet-routable, like public IPv4 |
      | **Unique local (ULA)** | **FC00::/7** (in practice FD00::/8) | Private inside an organisation, like RFC 1918 |
      | **Link-local** | **FE80::/10** | Only on one link; every IPv6 interface has one; used for NDP and as routing next hops |
      | **Multicast** | **FF00::/8** | One-to-many (FF02::1 all nodes, FF02::2 all routers, FF02::5/6 OSPFv3, FF02::1:FFxx:xxxx solicited-node) |
      | Anycast | from unicast space | Same address on several devices; nearest one answers |
      | **Loopback** | ::1/128 | This host |
      | **Unspecified** | ::/128 | No address yet (e.g. source during DAD) |
      | Documentation | 2001:DB8::/32 | Examples only |
      There is **no broadcast** in IPv6.

      ### Global unicast structure and prefix sizing
      ~~~text
      | Global routing prefix (often /48) | Subnet ID (16 bits) | Interface ID (64 bits) |
      |<------------- 48 ------------->|<------ 16 ------->|<-------- 64 -------->|
      ~~~
      - A site typically receives a **/48** from its ISP/RIR → 16 bits of subnet ID = **65,536 /64 subnets**. Some ISPs give a /56 (256 subnets) to small sites/homes.
      - **Every LAN uses /64**: SLAAC and EUI-64 require a 64-bit interface ID.
      - Point-to-point links may use /127 (RFC 6164) or /64.
      - Loopbacks: /128.
      Example: site prefix 2001:DB8:ACAD::/48 → subnets 2001:DB8:ACAD:**0001**::/64, 2001:DB8:ACAD:**0002**::/64 … the 4th hextet is the subnet ID.

      ### The IPv6 header (40 bytes fixed)
      Version, Traffic Class, Flow Label, Payload Length, **Next Header** (like IPv4 Protocol), **Hop Limit** (like TTL), Source, Destination. No header checksum, no fragmentation fields in the base header (fragmentation by the source only, via an extension header). Options moved into **extension headers**.

      ### IPv4 → IPv6 transition (awareness)
      **Dual stack** (both protocols on every interface — most common), **tunnelling** IPv6 over IPv4, and **translation** (NAT64/DNS64).
    `,
    visual: { widget: 'ipv6', caption: 'Type any IPv6 address to expand/compress it; build a modified EUI-64 address from a MAC.' },
    realWorld: `
      Mobile carriers and many ISPs are IPv6-first. Enterprises typically run dual stack: a /48 per site from their provider or RIR, /64 per VLAN with the VLAN number encoded in the subnet ID (VLAN 10 → 2001:DB8:ACAD:10::/64) for readability, ULAs for internal-only services.
    `,
    packet: `
      An IPv6 host always has a **link-local** address (FE80::/10) as soon as IPv6 is enabled, used as the source of Neighbor Discovery messages and as the **next hop** in routing tables. Routers do not forward packets with link-local source or destination addresses beyond the link.
    `,
    config: `
      ~~~ios
      R1(config)# ipv6 unicast-routing                          ! required for the router to forward IPv6 and send RAs
      R1(config)# interface g0/0
      R1(config-if)# ipv6 address 2001:db8:acad:10::1/64          ! static GUA
      R1(config-if)# ipv6 address fe80::1 link-local              ! optional: readable link-local
      R1(config-if)# no shutdown
      R1(config-if)# interface g0/1
      R1(config-if)# ipv6 address 2001:db8:acad:20::/64 eui-64    ! interface ID from the MAC (next lesson)
      R1(config-if)# interface loopback0
      R1(config-if)# ipv6 address 2001:db8:acad:ff::1/128
      ~~~
      «ipv6 enable» on an interface creates only a link-local address.
    `,
    verify: `
      ~~~ios
      R1# show ipv6 interface brief
      GigabitEthernet0/0     [up/up]
          FE80::1
          2001:DB8:ACAD:10::1
      R1# show ipv6 interface g0/0     ! also lists joined multicast groups (FF02::1, FF02::2, FF02::1:FF00:1)
      R1# show ipv6 route
      ~~~
    `,
    troubleshoot: `
      - Using «::» twice in one address → invalid.
      - Hosts not autoconfiguring → «ipv6 unicast-routing» missing on the router (no RAs) or prefix not /64.
      - Pinging a link-local address from a router requires specifying the outgoing interface (ping prompts for it).
      - Typo in a hex digit (e.g. letter "O" vs zero) → invalid input.
    `,
    traps: [
      '«::» may appear **only once**.',
      'GUA = **2000::/3**, ULA = **FC00::/7** (FD00::/8 used), link-local = **FE80::/10**, multicast = **FF00::/8**.',
      'IPv6 has **no broadcast**.',
      'LANs use **/64**; a /48 site has 16 bits of subnet ID (65,536 subnets).',
      'Hop Limit replaces TTL; Next Header replaces Protocol.',
    ],
    quiz: [
      q('d6a1', '1.4', 'Which is the correct compressed form of 2001:0DB8:0000:0000:0001:0000:0000:0001?', [['2001:DB8::1::1', '"::" can be used only once.'], ['2001:DB8::1:0:0:1', 'Compress the first (tied) longest run of zeros.'], ['2001:DB8:0:0:1::1', 'Valid, but when two zero runs tie, convention (RFC 5952) compresses the first.'], ['2001:DB8::1:1', 'This drops zero hextets and changes the address.']], 1),
      q('d6a2', '1.4', 'Which prefix identifies IPv6 link-local addresses?', [['FC00::/7', 'Unique local.'], ['FE80::/10', 'Correct.'], ['FF00::/8', 'Multicast.'], ['2000::/3', 'Global unicast.']], 1),
      q('d6a3', '1.4', 'An organisation received 2001:DB8:AA00::/48. How many /64 subnets can it create?', [['256', 'That would be a /56.'], ['4,096', 'That would be 12 bits.'], ['65,536', '64 − 48 = 16 bits → 2¹⁶ subnets.'], ['2^64', 'That is the number of interface IDs per /64.']], 2),
      q('d6a4', '1.4', 'Which IPv6 address type is equivalent to RFC 1918 private IPv4 addressing?', [['Link-local', 'Link-local is limited to one link and not routed at all.'], ['Unique local', 'ULAs are routable within an organisation but not on the Internet.'], ['Global unicast', 'GUAs are Internet routable.'], ['Anycast', 'Anycast describes delivery to the nearest of several hosts.']], 1),
    ],
    drag: [match('d6ad1', '1.4', 'Match each IPv6 address to its type.', [['2001:DB8:1::10', 'Global unicast (documentation)'], ['FD12:3456::1', 'Unique local'], ['FE80::1', 'Link-local'], ['FF02::2', 'Multicast (all routers)'], ['::1', 'Loopback'], ['::', 'Unspecified']], 'Learn the first hextet patterns.')],
    lab: { task: 'Given site prefix 2001:DB8:CAFE::/48, assign /64 subnets for VLANs 10, 20 and 30 using the VLAN number as subnet ID, and configure R1 G0/0.10 with the first host address of VLAN 10.', solution: 'VLAN 10: 2001:DB8:CAFE:10::/64, VLAN 20: 2001:DB8:CAFE:20::/64, VLAN 30: 2001:DB8:CAFE:30::/64.\n~~~ios\nipv6 unicast-routing\ninterface g0/0.10\n encapsulation dot1Q 10\n ipv6 address 2001:db8:cafe:10::1/64\n~~~' },
    summary: ['128 bits, 8 hextets; drop leading zeros; one "::".', 'GUA 2000::/3, ULA FC00::/7, link-local FE80::/10, multicast FF00::/8, ::1 loopback.', 'Site /48 → 65,536 /64 LANs; LANs always /64.', 'No broadcast; Hop Limit and Next Header in a 40-byte header.'],
    cards: [['Link-local prefix', 'FE80::/10.'], ['All-routers multicast', 'FF02::2.'], ['Typical LAN prefix length in IPv6', '/64.'], ['Subnets in a /48 using /64', '65,536.']],
    refs: [rfc(4291, 'IPv6 Addressing Architecture'), rfc(5952, 'IPv6 Address Text Representation'), rfc(4193, 'Unique Local IPv6 Unicast Addresses'), rfc(8200, 'IPv6 Specification'), rfc(6164, '/127 on inter-router links')],
  },
  {
    id: 'd1-ipv6-config', domain: '1', title: 'IPv6 assignment: modified EUI-64, SLAAC, DHCPv6 and NDP', objectives: ['1.4'], scope: 'exam', minutes: 40,
    learn: ['Build a modified EUI-64 interface ID by hand', 'Explain NDP messages: RS, RA, NS, NA, DAD', 'Compare SLAAC, stateless DHCPv6 and stateful DHCPv6', 'Troubleshoot IPv6 address assignment'],
    intuition: `
      In IPv6 a host can **build its own address**: the router announces "this street is 2001:DB8:ACAD:10::/64" and the host appends its own house number (interface ID), which it can make from its MAC address (EUI-64) or randomly (privacy addresses). Then it shouts once to make sure nobody else already has it (**DAD**).
    `,
    technical: `
      ### Modified EUI-64
      Turns a 48-bit MAC into a 64-bit interface ID:
      1. Split the MAC in half: «0050.56|AB.CDEF» → «005056» | «ABCDEF».
      2. Insert **FFFE** in the middle: «005056FFFEABCDEF».
      3. **Flip the 7th bit** (the Universal/Local bit) of the first byte: 00 = 0000 0000 → 0000 0**0**1**0** = **02**.
      Result: **0250:56FF:FEAB:CDEF**. With prefix 2001:DB8:ACAD:10::/64 → **2001:DB8:ACAD:10:250:56FF:FEAB:CDEF**.
      Tip for the flip: first byte 00→02, 02→00, 0C→0E, 50→52, 52→50, A8→AA (flip means add or subtract 2 in the second hex digit).
      Cisco routers use EUI-64 for their **link-local** addresses by default (FE80:: + EUI-64) and when you configure «ipv6 address <prefix>/64 eui-64».

      ### Neighbor Discovery Protocol (NDP, ICMPv6)
      | Message | ICMPv6 type | Purpose |
      |---|---|---|
      | Router Solicitation (RS) | 133 | Host asks routers to send an RA now (to FF02::2) |
      | Router Advertisement (RA) | 134 | Router announces prefix, prefix length, default gateway (its link-local), flags M/O (to FF02::1, periodically or in reply) |
      | Neighbor Solicitation (NS) | 135 | "What is the MAC of X?" (replaces ARP request) — sent to the **solicited-node multicast** FF02::1:FFxx:xxxx; also used for DAD |
      | Neighbor Advertisement (NA) | 136 | Reply with MAC (replaces ARP reply) |
      | Redirect | 137 | Better next hop |
      **DAD (Duplicate Address Detection)**: before using an address, the host sends an NS for it from :: ; if anyone answers, the address is duplicate.

      ### Address assignment options
      | Method | RA flags | Address from | DNS/other info from |
      |---|---|---|---|
      | **SLAAC** only | M=0, O=0 | Host builds it (prefix from RA + EUI-64 or random ID) | RA (RDNSS option, RFC 8106) |
      | **Stateless DHCPv6** (SLAAC + DHCPv6) | M=0, **O=1** | SLAAC | DHCPv6 server ("other config") |
      | **Stateful DHCPv6** | **M=1** | DHCPv6 server (tracks leases) | DHCPv6 server |
      | Static | — | Manual | Manual |
      The **default gateway** is **always** learned from the RA (DHCPv6 does not provide a gateway). Clients often use **random/privacy** interface IDs (RFC 8981) instead of EUI-64. DHCPv6 uses UDP 546 (client) / 547 (server); relays use «ipv6 dhcp relay destination».

      ### Router as IPv6 gateway
      A Cisco router sends RAs on an interface only if **«ipv6 unicast-routing»** is enabled and the interface has an IPv6 address.
    `,
    visual: { widget: 'ipv6', caption: 'Use the EUI-64 builder: change the MAC and watch each of the three steps.' },
    realWorld: `
      Most enterprise and home networks use SLAAC (often with RDNSS) or SLAAC + stateless DHCPv6 for DNS; Android does not support stateful DHCPv6, which is why SLAAC is common. Servers and routers use static addresses. First-hop security features (RA Guard, DHCPv6 Guard) stop rogue RAs — Domain 4.7.
    `,
    packet: `
      When a host boots: it creates its link-local address (FE80:: + interface ID), performs DAD, sends an **RS** to FF02::2, receives an **RA** with prefix 2001:DB8:ACAD:10::/64 and flags, builds its global address, performs DAD again, and installs a default route via the router's **link-local** address. To reach a neighbour it sends an **NS** to the neighbour's solicited-node multicast address and gets an **NA** with the MAC.
    `,
    config: `
      ~~~ios
      R1(config)# ipv6 unicast-routing
      R1(config)# interface g0/0
      R1(config-if)# ipv6 address 2001:db8:acad:10::1/64
      ! --- stateless DHCPv6: tell hosts to get DNS from DHCPv6 ---
      R1(config-if)# ipv6 nd other-config-flag
      ! --- stateful DHCPv6 instead: ---
      R1(config-if)# ipv6 nd managed-config-flag
      R1(config-if)# ipv6 nd prefix default no-autoconfig   ! optional: stop hosts using SLAAC too
      ! --- relay to a DHCPv6 server elsewhere ---
      R1(config-if)# ipv6 dhcp relay destination 2001:db8:acad:99::10
      ! --- router as a DHCPv6 client on its WAN ---
      R1(config-if)# interface g0/1
      R1(config-if)# ipv6 address autoconfig        ! SLAAC on a router interface
      R1(config-if)# ipv6 address dhcp              ! or stateful DHCPv6
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show ipv6 interface g0/0
      GigabitEthernet0/0 is up, line protocol is up
        IPv6 is enabled, link-local address is FE80::5054:FF:FE12:3400
        Global unicast address(es):
          2001:DB8:ACAD:10::1, subnet is 2001:DB8:ACAD:10::/64
        Joined group address(es):
          FF02::1  FF02::2  FF02::1:FF00:1  FF02::1:FF12:3400
        ND advertised reachable time is 0 (unspecified)
        Hosts use stateless autoconfig for addresses.
      R1# show ipv6 neighbors          ! IPv6 equivalent of the ARP table
      ~~~
      Hosts: «ipconfig» (Windows lists temporary and link-local addresses), «ip -6 addr», «ip -6 route».
    `,
    troubleshoot: `
      - Host has only a link-local (FE80) address → no RA received: «ipv6 unicast-routing» missing, interface prefix not /64, RA suppressed, or RA Guard blocking.
      - Host has an address but no default route → RA lifetime 0 or blocked.
      - Host has an address but cannot resolve names → missing O flag / DHCPv6 server or RDNSS.
      - Duplicate address → DAD failure logged («%IPV6_ND-4-DUPLICATE»).
    `,
    traps: [
      'EUI-64: insert **FFFE** and **flip the 7th bit** (U/L) of the first byte.',
      'NDP replaces ARP: **NS/NA**. Routers: **RS/RA**.',
      'The default gateway always comes from the **RA**, never from DHCPv6.',
      'M flag = stateful DHCPv6; O flag = stateless DHCPv6 (other info only).',
      'A router sends RAs only with «ipv6 unicast-routing».',
    ],
    quiz: [
      q('d6b1', '1.4', 'What is the modified EUI-64 interface ID for MAC 00C0.2A11.3344?', [['00C0:2AFF:FE11:3344', 'You forgot to flip the U/L bit.'], ['02C0:2AFF:FE11:3344', '00 → 02 after flipping the 7th bit; FFFE inserted in the middle.'], ['02C0:2A11:FFFE:3344', 'FFFE goes after the first 24 bits (OUI).'], ['00C0:2AFF:FF11:3344', 'The inserted value is FFFE.']], 1),
      q('d6b2', '1.4', 'Which NDP message replaces the ARP request?', [['Router Solicitation', 'RS asks routers for an RA.'], ['Neighbor Solicitation', 'NS resolves a neighbour\'s MAC (and is used for DAD).'], ['Router Advertisement', 'RA announces prefixes and the gateway.'], ['Redirect', 'Redirect informs of a better next hop.']], 1),
      q('d6b3', '1.4', 'An RA has M=0 and O=1. How does the host get its address and DNS server?', [['Address and DNS from DHCPv6', 'That is M=1 (stateful).'], ['Address via SLAAC, DNS from DHCPv6', 'O=1 = stateless DHCPv6 for other information.'], ['Address from DHCPv6, DNS from RA', 'Inverted.'], ['Static configuration required', 'No — SLAAC works with M=0.']], 1),
      q('d6b4', '1.4', 'Hosts on a router\'s LAN only have FE80:: addresses. The interface has 2001:DB8:1:1::1/64. What is the most likely missing command?', [['ipv6 enable', 'The interface already has a global address, which implicitly enables IPv6.'], ['ipv6 unicast-routing', 'Without it, the router does not send RAs, so hosts cannot SLAAC.'], ['ipv6 nd managed-config-flag', 'That is only needed for stateful DHCPv6.'], ['no shutdown on the loopback', 'Unrelated.']], 1),
    ],
    drag: [order('d6bd1', '1.4', 'Order the steps of SLAAC on a booting host.', ['Create a link-local address and run DAD', 'Send a Router Solicitation to FF02::2', 'Receive a Router Advertisement with the /64 prefix', 'Build a global address from prefix + interface ID', 'Run DAD on the global address', 'Install the default route via the router\'s link-local address'], 'Link-local first, then RS/RA, then the global address.')],
    lab: { task: 'In the terminal (router), enable IPv6 routing and configure G0/1 with 2001:db8:acad:20::/64 eui-64. Use «show ipv6 interface brief» to read the generated address and explain how it was derived from the MAC shown in the simulator message.', solution: '~~~ios\nconfigure terminal\nipv6 unicast-routing\ninterface g0/1\n ipv6 address 2001:db8:acad:20::/64 eui-64\n no shutdown\nend\nshow ipv6 interface brief\n~~~\nThe simulator MAC 5254.0012.34xx becomes 5054:00FF:FE12:34xx (52 → 50 after flipping the U/L bit, FFFE inserted).', link: { label: 'Open the terminal (IPv6 challenge)', to: '#terminal-ipv6' } },
    summary: ['EUI-64: split MAC, insert FFFE, flip bit 7.', 'NDP: RS/RA (routers), NS/NA (neighbours), DAD.', 'SLAAC (M0 O0), stateless DHCPv6 (O1), stateful DHCPv6 (M1).', 'Gateway always from RA; routers need ipv6 unicast-routing to send RAs.'],
    cards: [['Bit flipped in EUI-64', 'The 7th bit (Universal/Local) of the first byte.'], ['ICMPv6 types for RS, RA, NS, NA', '133, 134, 135, 136.'], ['Where does an IPv6 host learn its default gateway?', 'From the Router Advertisement (router\'s link-local address).']],
    refs: [rfc(4861, 'Neighbor Discovery for IPv6'), rfc(4862, 'IPv6 Stateless Address Autoconfiguration'), rfc(8415, 'DHCPv6'), rfc(8106, 'IPv6 RA Options for DNS (RDNSS)'), rfc(8981, 'Temporary Address Extensions')],
  },
];
