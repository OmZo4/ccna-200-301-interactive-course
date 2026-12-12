import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const d2b: Lesson[] = [
  {
    id: 'd2-cdp-lldp', domain: '2', title: 'CDP and LLDP: validating network documentation', objectives: ['2.3'], scope: 'exam', minutes: 30,
    learn: ['Compare CDP and LLDP', 'Enable/disable them globally and per interface', 'Read neighbor output to validate a topology diagram', 'Know timers and security considerations'],
    intuition: `
      CDP and LLDP are devices introducing themselves to their direct neighbours: "Hi, I'm SW2, a Catalyst 9300, my port Gi1/0/24 is connected to you, my management IP is 10.0.0.2." Comparing these introductions with your diagram instantly reveals wrong or outdated documentation.
    `,
    technical: `
      | | **CDP** | **LLDP** |
      |---|---|---|
      | Standard | Cisco proprietary | IEEE **802.1AB** (vendor-neutral) |
      | Default on Cisco | **Enabled** | **Disabled** on most IOS platforms (enabled on some newer ones) |
      | Layer | 2 (SNAP, multicast 0100.0CCC.CCCC) | 2 (EtherType 0x88CC, multicast 0180.C200.000E) |
      | Advertisement timer | **60 s** | **30 s** |
      | Hold time | **180 s** | **120 s** |
      | Extension for phones | CDP (voice VLAN, power) | **LLDP-MED** |
      Both advertise only to **directly connected** neighbours; they are **not forwarded** by switches (and not routed). Information shared: device ID (hostname), local and remote interface, capabilities (R router, S switch, P phone, T bridge…), platform/model, software version, management IP address, native VLAN and duplex (CDP).

      ### Security
      Neighbour protocols leak useful information to attackers (model, IOS version, IPs). Disable them on **edge ports facing untrusted networks** (Internet, guest) — but keep them where needed (IP phones, APs, infrastructure links).
    `,
    visual: { md: '~~~text\n Documented:   SW1 Gi0/24 ─── SW2 Gi0/24\n CDP says:     SW1 Gi0/24 ─── SW3 Gi1/0/1      ← diagram is wrong (cable moved)\n\n SW1# show cdp neighbors\n Device ID   Local Intrfce   Holdtme   Capability   Platform    Port ID\n SW3         Gig 0/24        142       S I          C9200L-24   Gig 1/0/1\n R1          Gig 0/1         171       R B S I      ISR4321     Gig 0/0/0\n SEP0011...  Gig 0/5         129       H P M        IP Phone    Port 1\n~~~', caption: 'Using neighbour output to validate documentation.' },
    realWorld: `
      During audits and migrations, engineers run «show cdp neighbors» / «show lldp neighbors» on every device (often automatically via Ansible or a controller) and generate a live topology to compare with diagrams. In multivendor environments (Cisco + Aruba + Juniper + Linux servers) LLDP is the common language.
    `,
    packet: `
      CDP frames are sent every 60 s to multicast 0100.0CCC.CCCC; LLDP frames every 30 s to 0180.C200.000E, a reserved MAC that 802.1D bridges never forward. So information is always one hop only — "neighbour" means directly cabled.
    `,
    config: `
      ~~~ios
      ! CDP
      SW1(config)# cdp run                    ! global enable (default)
      SW1(config)# no cdp run                 ! global disable
      SW1(config)# interface g0/1
      SW1(config-if)# no cdp enable           ! disable on one interface
      SW1(config)# cdp timer 30               ! advertisement interval
      SW1(config)# cdp holdtime 120
      ! LLDP
      SW1(config)# lldp run                   ! global enable
      SW1(config)# interface g0/1
      SW1(config-if)# no lldp transmit        ! LLDP is per-direction
      SW1(config-if)# no lldp receive
      SW1(config)# lldp timer 30
      SW1(config)# lldp holdtime 120
      ~~~
    `,
    verify: `
      ~~~ios
      SW1# show cdp                           ! global status and timers
      SW1# show cdp neighbors
      SW1# show cdp neighbors detail          ! IP address, IOS version, native VLAN, duplex
      SW1# show cdp entry R1
      SW1# show cdp interface
      SW1# show lldp
      SW1# show lldp neighbors
      SW1# show lldp neighbors detail
      ~~~
      Note: in «show cdp neighbors», **Local Intrfce** is your port and **Port ID** is the neighbour's port.
    `,
    troubleshoot: `
      - No neighbours shown → CDP/LLDP disabled on either side, interface down, or neighbour is non-Cisco (use LLDP).
      - «%CDP-4-NATIVE_VLAN_MISMATCH» / «%CDP-4-DUPLEX_MISMATCH» → configuration problems found by CDP.
      - IP phones not getting voice VLAN after disabling CDP → re-enable CDP or configure LLDP-MED.
    `,
    traps: [
      'CDP: Cisco, **on** by default, 60 s / 180 s. LLDP: IEEE 802.1AB, **off** by default, 30 s / 120 s.',
      'LLDP is configured per direction: «lldp transmit» / «lldp receive».',
      'Neighbours are **directly connected** only.',
      '«Local Intrfce» = your interface; «Port ID» = the neighbour\'s interface.',
    ],
    quiz: [
      q('dcp1', '2.3', 'Which command enables LLDP globally on a Cisco switch?', [['cdp run', 'That enables CDP.'], ['lldp run', 'Correct.'], ['lldp enable', 'Not the global command.'], ['feature lldp', 'NX-OS syntax, not IOS.']], 1),
      q('dcp2', '2.3', 'What are the default CDP advertisement and hold timers?', [['30 s / 120 s', 'Those are LLDP defaults.'], ['60 s / 180 s', 'Correct.'], ['10 s / 40 s', 'OSPF hello/dead.'], ['2 s / 20 s', 'STP hello/max age.']], 1),
      q('dcp3', '2.3', 'In «show cdp neighbors», what does the Port ID column show?', [['The local interface', 'That is Local Intrfce.'], ['The neighbour\'s interface connected to you', 'Correct.'], ['The VLAN ID', 'No.'], ['The STP port ID', 'No.']], 1),
    ],
    drag: [match('dcpd1', '2.3', 'Match each attribute to CDP or LLDP.', [['IEEE 802.1AB', 'LLDP'], ['Cisco proprietary', 'CDP'], ['Enabled by default on Cisco IOS', 'CDP'], ['30 s timer, 120 s hold', 'LLDP'], ['MED extension for phones', 'LLDP'], ['Reports native VLAN mismatches', 'CDP']], 'LLDP is the multivendor choice; CDP the Cisco default.')],
    lab: { task: 'A diagram says R1 G0/0/0 connects to SW1 Gi0/1. Which commands, on which device, prove or disprove it, and which columns would you read?', solution: 'On SW1: «show cdp neighbors» (or «show lldp neighbors») — find Device ID R1, check Local Intrfce = Gi0/1 and Port ID = Gi0/0/0. Alternatively on R1: Local Intrfce Gi0/0/0, Port ID Gi0/1. «show cdp neighbors detail» adds the management IP and platform to confirm identity.' },
    summary: ['CDP: Cisco, default on, 60/180 s; LLDP: 802.1AB, default off, 30/120 s.', 'Show neighbors (detail) to validate documentation.', 'Only direct neighbours; disable toward untrusted networks.', 'LLDP per-direction transmit/receive.'],
    cards: [['Global command to disable CDP', '«no cdp run».'], ['LLDP standard', 'IEEE 802.1AB.'], ['CDP hold time', '180 seconds.']],
    refs: [BLUEPRINT, 'IEEE 802.1AB Station and Media Access Control Connectivity Discovery'],
  },
  {
    id: 'd2-tools', domain: '2', title: 'Troubleshooting tools: show, logs, ping, extended ping, traceroute and packet captures', objectives: ['2.4'], scope: 'exam', minutes: 40,
    learn: ['Use key show commands to troubleshoot L2/L3', 'Read syslog messages on the device', 'Use standard and extended ping and traceroute from IOS', 'Capture packets (SPAN, Embedded Packet Capture, Wireshark)'],
    intuition: `
      Troubleshooting is detective work: «show» commands are witness statements, logs are the CCTV recordings, ping and traceroute are experiments you run to test a theory, and a packet capture is the forensic evidence that settles arguments.
    `,
    technical: `
      ### Key show commands by layer
      | Question | Command |
      |---|---|
      | Is the interface up? speed/duplex/errors? | «show interfaces [status]», «show ip interface brief» |
      | Which VLAN is the port in? Is it a trunk? | «show vlan brief», «show interfaces switchport», «show interfaces trunk» |
      | Where was this MAC learned? | «show mac address-table address X» |
      | STP state? | «show spanning-tree [vlan N]» |
      | Bundle state? | «show etherchannel summary» |
      | Neighbours? | «show cdp/lldp neighbors» |
      | IP to MAC? | «show ip arp» |
      | Which route is used? | «show ip route [A.B.C.D]» |
      | Routing protocol state? | «show ip ospf neighbor», «show ip protocols» |
      | Filters? | «show access-lists», «show ip interface X» |
      | Recent events? | «show logging» |

      ### Logs
      Syslog messages have the form «%FACILITY-SEVERITY-MNEMONIC: text», e.g. «%LINEPROTO-5-UPDOWN: Line protocol on Interface Gi0/1, changed state to down». Severity 0–7 (see 5.6). Use «show logging», «terminal monitor» (see logs in an SSH session), and «logging synchronous» on lines.

      ### Ping
      - Standard: «ping 10.1.1.1» — 5 × 100-byte echoes, timeout 2 s.
      - Output symbols: «!» success, «.» timeout, «U» unreachable received, «Q» source quench, «M» could not fragment (DF set), «&» TTL exceeded, «?» unknown packet.
      - **Extended ping** («ping» with no argument in privileged EXEC, or with keywords) lets you set **source interface/address**, repeat count, size, DF bit, timeout, data pattern, sweep sizes. Choosing the **source** is essential: it tests whether the remote device has a route **back** to that source network.
      ~~~ios
      R1# ping 10.4.4.80 source g0/0 repeat 100 size 1400 df-bit
      ~~~
      ### Traceroute
      «traceroute 10.4.4.80» lists each hop with three probe times; «*» = no reply for that probe (filtered or rate-limited ICMP). IOS sends UDP probes to high ports; the destination answers with ICMP port unreachable. Extended traceroute also allows setting the source, TTL range, probe count.

      ### Packet captures
      - **SPAN** (Switched Port Analyzer): copies traffic from source ports/VLANs to a destination port where a capture PC runs Wireshark. **RSPAN** sends it over a VLAN to another switch; **ERSPAN** over GRE across L3.
      - **Embedded Packet Capture (EPC)** on IOS XE captures directly on the device and exports a .pcap.
      - **Wireshark** filters: «ip.addr == 10.1.1.10», «tcp.port == 443», «arp», «dhcp», «icmp», «tcp.analysis.retransmission».
    `,
    visual: { md: '~~~text\nR1# ping\nProtocol [ip]:\nTarget IP address: 10.4.4.80\nRepeat count [5]: 10\nDatagram size [100]: 1500\nTimeout in seconds [2]:\nExtended commands [n]: y\nSource address or interface: 192.168.1.1\nType of service [0]:\nSet DF bit in IP header? [no]: yes\n...\nSending 10, 1500-byte ICMP Echos to 10.4.4.80, timeout is 2 seconds:\nPacket sent with a source address of 192.168.1.1\nPacket sent with the DF bit set\nMMMMMMMMMM          ← path MTU smaller than 1500 somewhere\nSuccess rate is 0 percent (0/10)\n~~~', caption: 'An extended ping revealing an MTU problem.' },
    realWorld: `
      A typical incident: users in VLAN 20 cannot reach a server. The engineer checks the server port («show interfaces», «show mac address-table»), then from the gateway runs «ping server source vlan 20» to test routing in both directions, then «traceroute» to find where it stops, then a SPAN capture if the application still fails.
    `,
    packet: `
      A ping from a router uses the outgoing interface's IP as source by default. A remote router may have a route to that link but not to the LAN behind it — the standard ping succeeds while users fail. Extended ping with the LAN interface as source reveals the missing return route.
    `,
    config: `
      ~~~ios
      ! Local SPAN on a switch
      SW1(config)# monitor session 1 source interface g0/1 both
      SW1(config)# monitor session 1 destination interface g0/24
      SW1# show monitor session 1
      ! Embedded Packet Capture (IOS XE)
      R1# monitor capture CAP interface g0/0/0 both
      R1# monitor capture CAP match ipv4 any any
      R1# monitor capture CAP start
      R1# monitor capture CAP stop
      R1# show monitor capture CAP buffer brief
      R1# monitor capture CAP export flash:cap.pcap
      ! Logging helpers
      R1(config)# logging buffered 16384 informational
      R1# terminal monitor
      ~~~
    `,
    verify: `
      ~~~ios
      R1# traceroute 10.4.4.80
      Type escape sequence to abort.
      Tracing the route to 10.4.4.80
        1 10.0.13.2 1 msec 1 msec 1 msec
        2 10.0.34.2 2 msec 1 msec 2 msec
        3 10.4.4.80 2 msec 2 msec 2 msec
      ~~~
    `,
    troubleshoot: `
      - Ping «U.U.U» → a router is sending unreachables (no route or ACL deny with ICMP unreachables).
      - Ping «.....» → silent drop: no route back, ACL without unreachables, host firewall, ARP failure.
      - Traceroute stops at hop N → problem at hop N+1 or its return path.
      - Traceroute loops between two routers → routing loop.
    `,
    traps: [
      'Extended ping is used to set the **source** address (tests the return path).',
      'Cisco traceroute uses **UDP** probes; Windows tracert uses ICMP.',
      'Ping «!» = success, «.» = timeout, «U» = unreachable, «M» = fragmentation needed with DF set.',
      'SPAN copies traffic to a monitoring port; it does not affect forwarding.',
    ],
    quiz: [
      q('dto1', '2.4', 'R1 can ping 10.4.4.80 but hosts on R1\'s LAN 192.168.1.0/24 cannot. Which test best confirms a missing return route?', [['ping 10.4.4.80 repeat 100', 'Uses the egress interface as source — same as before.'], ['ping 10.4.4.80 source 192.168.1.1', 'Tests the return path to the LAN subnet.'], ['traceroute 10.4.4.80', 'Uses the egress interface as source too.'], ['show ip arp', 'ARP is local.']], 1),
      q('dto2', '2.4', 'An IOS ping returns «U.U.U». What does U indicate?', [['Successful reply', 'That is "!".'], ['A destination unreachable message was received', 'Correct.'], ['TTL exceeded', 'That is "&".'], ['Timeout', 'That is ".".']], 1),
      q('dto3', '2.4', 'Which feature copies traffic from a switch port to another port for analysis?', [['CDP', 'Neighbour discovery.'], ['SPAN', 'Switched Port Analyzer.'], ['STP', 'Loop prevention.'], ['LACP', 'Link aggregation.']], 1),
    ],
    drag: [match('dtod1', '2.4', 'Match the question to the best command.', [['Is the port in the correct VLAN?', 'show interfaces g0/1 switchport'], ['Which route will be used for 10.1.1.5?', 'show ip route 10.1.1.5'], ['Where is MAC 0050.7966.1111?', 'show mac address-table address 0050.7966.1111'], ['Why did the link drop at 10:02?', 'show logging'], ['Does the remote router have a route back to my LAN?', 'ping <remote> source <LAN interface>']], 'Pick the command that answers the exact question.')],
    lab: { task: 'Open the troubleshooting lab "Two PCs in the same VLAN cannot communicate" and solve it using only show commands.', solution: 'See lab solution.', link: { label: 'Open the lab', to: '#lab-same-vlan' } },
    summary: ['Show commands per layer; show logging for events.', 'Extended ping: source, size, DF, repeat.', 'Ping symbols ! . U M &.', 'Traceroute finds where packets stop.', 'SPAN/EPC/Wireshark for packet-level evidence.'],
    cards: [['Ping symbol "M"', 'Could not fragment (DF set, packet too big).'], ['Why use extended ping?', 'To set source interface/address, size, DF bit, repeat count.'], ['SPAN', 'Copies traffic from source ports/VLANs to a destination port for capture.']],
    refs: [BLUEPRINT, rfc(792, 'ICMP')],
  },
  {
    id: 'd2-stp', domain: '2', title: 'Spanning Tree and Rapid PVST+: root bridge, port roles and states', objectives: ['2.5'], scope: 'exam', minutes: 55,
    learn: ['Explain why Layer 2 loops are catastrophic', 'Perform root bridge, root port and designated port elections by hand', 'Know RSTP port roles and states and 802.1D states/timers', 'Configure Rapid PVST+, root primary/secondary and priorities', 'Read show spanning-tree output'],
    intuition: `
      Redundant cables are like extra roads between towns: great when a road closes, deadly if cars (broadcast frames) can drive in circles forever. STP is a traffic authority that elects a **capital city (root bridge)**, has every town keep only its **best road to the capital (root port)**, lets each road be managed by one town (**designated port**), and puts **barriers** on the remaining roads — ready to lift if a road fails.
    `,
    technical: `
      ### Why loops kill Layer 2
      Ethernet has **no TTL**. With a loop and no STP you get **broadcast storms**, **MAC table instability** (flapping) and **duplicate frames**.

      ### Bridge ID and BPDUs
      - **Bridge ID (BID)** = **priority** (4 bits, multiples of **4096**) + **extended system ID** (12 bits = VLAN ID) + **MAC** (48 bits). Default priority 32768 → in VLAN 10 the BID priority is **32778**.
      - Switches exchange **BPDUs** (every 2 s hello). Lower values are better ("superior BPDU").

      ### The election — four steps
      1. **Root bridge**: lowest BID (lowest priority, then lowest MAC). All its ports are **designated**.
      2. **Root port (RP)** on every non-root switch: the port with the lowest **root path cost**. Tie-breakers: lowest **neighbour BID** → lowest **neighbour port priority** → lowest **neighbour port number**.
      3. **Designated port (DP)** on every segment: the port with the lowest root path cost advertised onto that segment; tie → lowest sender BID → lowest port ID.
      4. All other ports: **blocked** (802.1D) / **alternate or backup** (RSTP), discarding.

      ### Port cost (short / long method)
      | Speed | Short (default on many IOS) | Long (802.1t) |
      |---|---|---|
      | 10 Mbps | 100 | 2,000,000 |
      | 100 Mbps | **19** | 200,000 |
      | 1 Gbps | **4** | 20,000 |
      | 10 Gbps | **2** | 2,000 |
      Root path cost = sum of **incoming** port costs along the path to the root (the cost of the port receiving the BPDU).

      ### 802.1D (classic STP) port states and timers
      **Blocking → Listening (15 s) → Learning (15 s) → Forwarding**, plus Disabled. Timers: hello **2 s**, forward delay **15 s**, max age **20 s** → convergence up to **50 s** after an indirect failure.

      ### RSTP (802.1w) / Rapid PVST+
      - States: **Discarding, Learning, Forwarding** (blocking/listening/disabled merged into discarding).
      - Roles: **Root, Designated, Alternate** (backup root port — instant failover), **Backup** (backup designated port on a shared segment; rare), Disabled.
      - Fast convergence through **proposal/agreement** handshakes on point-to-point links, edge ports (PortFast) going straight to forwarding, and alternate ports taking over immediately. Hellos act as keepalives (3 missed = neighbour lost).
      - Link types: **point-to-point** (full duplex), **shared** (half duplex), **edge**.

      ### Cisco flavours
      - **PVST+**: one 802.1D instance **per VLAN** (Cisco default on many Catalysts).
      - **Rapid PVST+**: one RSTP instance per VLAN — the blueprint\'s focus. Per-VLAN instances allow **load sharing**: SW1 root for odd VLANs, SW2 for even VLANs.
      - **MST** (802.1s): maps many VLANs to a few instances (awareness).
    `,
    visual: { sim: 'stp', caption: 'Run the storm, then convergence (watch Root/Desg/Alt labels appear), link failure recovery, and changing the root.' },
    realWorld: `
      In a campus, the **distribution switches** are made primary and secondary root («root primary» / «root secondary»), never an access switch. Access ports are edge ports (PortFast + BPDU Guard). Root placement decides which uplink is used; a misplaced root (e.g. an old switch with a low MAC) causes sub-optimal paths through a weak device.
    `,
    packet: `
      A BPDU contains: root BID, root path cost, sender BID, sender port ID, timers and (RSTP) flags for proposal/agreement/role/TC. PVST+ BPDUs go to multicast **0100.0CCC.CCCD** with the VLAN ID; standard 802.1D/RSTP BPDUs to 0180.C200.0000. Switches receive, compare and regenerate BPDUs — they do not flood them.
    `,
    config: `
      ~~~ios
      SW1(config)# spanning-tree mode rapid-pvst
      SW1(config)# spanning-tree vlan 10,20 root primary      ! macro: priority 24576 (or 4096 lower than current root)
      SW2(config)# spanning-tree vlan 10,20 root secondary    ! macro: priority 28672
      ! or explicitly:
      SW1(config)# spanning-tree vlan 30 priority 4096        ! must be a multiple of 4096
      ! influence port selection:
      SW3(config)# interface g0/2
      SW3(config-if)# spanning-tree vlan 10 cost 2
      SW3(config-if)# spanning-tree vlan 10 port-priority 64   ! multiples of 16 (default 128)
      ~~~
      **What happens**: «root primary» is a one-time macro that writes a priority value into the configuration; it does not keep the switch as root if another switch is later configured lower.
      Undo: «no spanning-tree vlan 10 priority», «spanning-tree mode pvst».
    `,
    verify: `
      ~~~ios
      SW2# show spanning-tree vlan 10
      VLAN0010
        Spanning tree enabled protocol rstp
        Root ID    Priority    24586
                   Address     0000.1111.1111
                   Cost        4
                   Port        1 (GigabitEthernet0/1)
        Bridge ID  Priority    28682  (priority 28672 sys-id-ext 10)
                   Address     0000.2222.2222
      Interface           Role Sts Cost      Prio.Nbr Type
      ------------------- ---- --- --------- -------- ------------------
      Gi0/1               Root FWD 4         128.1    P2p
      Gi0/2               Desg FWD 4         128.2    P2p
      Gi0/3               Desg FWD 4         128.3    P2p Edge
      SW1# show spanning-tree root
      SW1# show spanning-tree summary
      SW1# show spanning-tree interface g0/1 detail
      ~~~
      "This bridge is the root" appears on the root bridge. Priority 24586 = 24576 + VLAN 10.
    `,
    troubleshoot: `
      - Unexpected port blocked → check who is root («show spanning-tree root») and costs; a low-MAC old switch may be root.
      - Traffic taking a slow path → root bridge placed badly; set priorities.
      - MAC flapping / high CPU → loop: a port forwarding that should block (unidirectional link, BPDU filtered, PortFast on a switch link).
      - Priority command rejected → value not a multiple of 4096.
    `,
    traps: [
      'Lowest BID wins: **priority first, then MAC**. Priority is a multiple of **4096**; displayed priority includes the **VLAN ID** (32768 + 10 = 32778).',
      'Root port = best path **to** the root on each non-root switch; designated port = best port **on each segment**.',
      'Tie-breakers for RP: cost → **neighbour** BID → **neighbour** port priority → **neighbour** port number.',
      'RSTP states: discarding, learning, forwarding. Alternate port = backup root port.',
      'Costs (short): 100 Mbps = 19, 1 Gbps = 4, 10 Gbps = 2.',
      'The root bridge has **no root port**; all its active ports are designated.',
    ],
    quiz: [
      q('dst1', '2.5', 'Three switches have priority 32768 and MACs SW1 0011.1111.1111, SW2 0011.0000.2222, SW3 0011.2222.0000. Which is root?', [['SW1', 'Its MAC is higher than SW2\'s.'], ['SW2', 'Same priority; lowest MAC 0011.0000.2222 wins.'], ['SW3', 'Its MAC is the highest.'], ['None until priorities are configured', 'An election always happens.']], 1),
      q('dst2', '2.5', 'In «show spanning-tree vlan 20», the bridge priority shows 24596. What priority was configured?', [['24596', 'The display adds the VLAN ID.'], ['24576', '24596 − 20 = 24576.'], ['20480', 'That would display 20500.'], ['32768', 'That would display 32788.']], 1),
      q('dst3', '2.5', 'Which RSTP port role provides an immediate backup for the root port?', [['Designated', 'Forwards onto a segment.'], ['Alternate', 'Correct.'], ['Backup', 'Backup is a redundant designated port on a shared segment.'], ['Edge', 'An edge port connects to hosts.']], 1),
      q('dst4', '2.5', 'Which command sets SW1 priority to 24576 for VLAN 10 using the Cisco macro?', [['spanning-tree vlan 10 priority 1', 'Not a valid priority.'], ['spanning-tree vlan 10 root primary', 'Correct (if the current root is above 24576).'], ['spanning-tree root vlan 10', 'Wrong syntax.'], ['spanning-tree vlan 10 root secondary', 'Sets 28672.']], 1),
      q('dst5', '2.5', 'A non-root switch has two paths to the root with equal cost through two different neighbours. Which tie-breaker selects the root port next?', [['Lowest local port number', 'Local port numbers are a later tie-breaker (neighbour port ID is used).'], ['Lowest neighbour bridge ID', 'Correct.'], ['Highest neighbour priority', 'Lower is better.'], ['Lowest local MAC', 'Not used for RP selection.']], 1),
    ],
    drag: [order('dstd1', '2.5', 'Order the STP election steps.', ['Elect the root bridge (lowest BID)', 'Select one root port on each non-root switch', 'Select one designated port per segment', 'Place remaining ports in alternate/blocking (discarding)'], 'Root → root ports → designated ports → block the rest.'), order('dstd2', '2.5', 'Order the classic 802.1D port states from boot to forwarding.', ['Blocking', 'Listening', 'Learning', 'Forwarding'], 'Listening and learning each last the forward delay (15 s).')],
    lab: { task: 'Terminal Lab "Rapid PVST+": enable Rapid PVST+, make this switch root primary for VLAN 10 and secondary for VLAN 20, and verify the displayed priorities (24586 and 28692).', solution: '~~~ios\nconfigure terminal\nvlan 10,20\nexit\nspanning-tree mode rapid-pvst\nspanning-tree vlan 10 root primary\nspanning-tree vlan 20 root secondary\nend\nshow spanning-tree vlan 10\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-stp' } },
    summary: ['Loops → storms, MAC flapping, duplicates; STP blocks redundancy.', 'BID = priority (×4096) + VLAN + MAC; lowest wins.', 'Root bridge → root ports → designated ports → alternate/blocked.', 'Costs: 19 (100M), 4 (1G), 2 (10G).', 'Rapid PVST+: per-VLAN RSTP; discarding/learning/forwarding; alternate = instant backup.'],
    cards: [['Default bridge priority', '32768 (+ VLAN ID shown).'], ['STP cost for 1 Gbps (short)', '4.'], ['RSTP port states', 'Discarding, learning, forwarding.'], ['root secondary priority', '28672.']],
    refs: [BLUEPRINT, 'IEEE 802.1D-2004 (incorporates RSTP 802.1w)', 'IEEE 802.1Q-2022 (MSTP)'],
  },
  {
    id: 'd2-stp-features', domain: '2', title: 'PortFast, BPDU Guard, Root Guard and Loop Guard', objectives: ['2.5'], scope: 'exam', minutes: 35,
    learn: ['Configure PortFast on edge ports', 'Protect edge ports with BPDU Guard and recover err-disabled ports', 'Protect root placement with Root Guard', 'Prevent unidirectional-link loops with Loop Guard'],
    intuition: `
      PortFast is a fast lane for users: hosts can't create loops, so skip the 30-second safety wait. **BPDU Guard** is a bouncer on that fast lane: if a switch (which speaks BPDU) shows up, the port is shut. **Root Guard** stops a newcomer from declaring himself king. **Loop Guard** stops a port from assuming the coast is clear just because it stopped hearing from its neighbour.
    `,
    technical: `
      ### PortFast (edge port)
      - Port goes **straight to forwarding** on link-up (no listening/learning), and does **not generate topology change notifications** when it flaps.
      - Use only on ports to **end hosts** (PCs, printers, servers, phones). On trunks to hypervisors use «spanning-tree portfast trunk».
      - If a PortFast port receives a BPDU, it loses its edge status and behaves as a normal STP port (unless BPDU Guard is on).

      ### BPDU Guard
      - If **any BPDU** is received on the port → port goes **err-disabled** (shut down). Protects against users plugging in switches and against loops via edge ports.
      - Usually enabled together with PortFast. Global form applies to all PortFast ports.
      - Recovery: «shutdown» then «no shutdown», or automatic «errdisable recovery cause bpduguard» with an interval.

      ### Root Guard
      - Applied on **designated ports** facing switches that must **never become root** (e.g. distribution ports toward access switches, or toward a customer).
      - If a **superior BPDU** arrives, the port goes **root-inconsistent** (blocking for that VLAN) — it recovers automatically when superior BPDUs stop.

      ### Loop Guard
      - Applied on **root and alternate ports** (non-designated).
      - If a port stops receiving BPDUs (e.g. a **unidirectional link** — fiber TX strand broken), instead of transitioning to designated/forwarding (which would create a loop), it goes **loop-inconsistent** (blocking). Recovers when BPDUs resume.
      - Cannot be enabled on the same port as Root Guard. (UDLD is a related Cisco feature.)

      ### Summary table
      | Feature | Where | Trigger | Action |
      |---|---|---|---|
      | PortFast | edge (host) ports | link up | immediate forwarding |
      | BPDU Guard | edge ports | any BPDU received | **err-disabled** |
      | BPDU Filter (awareness) | edge ports | — | stops sending/receiving BPDUs (dangerous) |
      | Root Guard | designated ports toward downstream switches | superior BPDU | **root-inconsistent** (blocking) |
      | Loop Guard | root/alternate ports | BPDUs stop arriving | **loop-inconsistent** (blocking) |
    `,
    visual: { md: '~~~text\n            [DSW1 root primary]═══════[DSW2 root secondary]\n              ║ RootGuard           RootGuard ║\n              ║ (designated)       (designated)║\n            [ASW1]  LoopGuard on uplinks  [ASW2]\n             │ PortFast + BPDU Guard        │ PortFast + BPDU Guard\n            PCs, phones, printers         PCs, APs\n\n User plugs a cheap switch into ASW1 Gi0/5 → BPDU received → Gi0/5 err-disabled\n Rogue switch with priority 0 attached → superior BPDU → port root-inconsistent\n~~~', caption: 'Where each STP protection feature is applied.' },
    realWorld: `
      Standard campus template: every access port gets PortFast + BPDU Guard; distribution downlinks get Root Guard; inter-switch fiber links may get Loop Guard (or UDLD). This keeps the root where it belongs and stops users from breaking the network with a home router or hub.
    `,
    packet: `
      Hosts never send BPDUs. A BPDU arriving on an edge port means a switch is attached — BPDU Guard reacts to the mere presence of that frame. Root Guard looks at the BPDU's root BID and reacts only if it is better than the current root's.
    `,
    config: `
      ~~~ios
      ! Per interface
      SW1(config)# interface range g0/1 - 20
      SW1(config-if-range)# spanning-tree portfast
      SW1(config-if-range)# spanning-tree bpduguard enable
      ! Global defaults (apply to all access ports / all PortFast ports)
      SW1(config)# spanning-tree portfast default
      SW1(config)# spanning-tree portfast bpduguard default
      ! Root Guard on distribution downlinks
      DSW1(config)# interface g1/0/10
      DSW1(config-if)# spanning-tree guard root
      ! Loop Guard on access uplinks
      ASW1(config)# interface g0/24
      ASW1(config-if)# spanning-tree guard loop
      ! (global: spanning-tree loopguard default)
      ! Automatic err-disable recovery
      SW1(config)# errdisable recovery cause bpduguard
      SW1(config)# errdisable recovery interval 300
      ~~~
    `,
    verify: `
      ~~~ios
      SW1# show spanning-tree interface g0/5 portfast
      SW1# show spanning-tree interface g0/5 detail     ! "The port is in the portfast mode", "Bpdu guard is enabled"
      SW1# show interfaces status err-disabled
      Port   Name   Status       Reason
      Gi0/5         err-disabled bpduguard
      SW1# show spanning-tree inconsistentports          ! root/loop inconsistent ports
      SW1# show errdisable recovery
      %SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port Gi0/5 with BPDU Guard enabled. Disabling port.
      %PM-4-ERR_DISABLE: bpduguard error detected on Gi0/5, putting Gi0/5 in err-disable state
      ~~~
    `,
    troubleshoot: `
      - User port dead with "err-disabled (bpduguard)" → remove the rogue switch, then «shutdown» / «no shutdown».
      - Uplink blocked as "root inconsistent" → a downstream switch claims to be root (priority misconfig) — fix its priority.
      - Port "loop inconsistent" → check fiber pair/unidirectional link.
      - PortFast on a switch-to-switch link without BPDU Guard → temporary loops at link-up.
    `,
    traps: [
      'PortFast skips listening/learning — **edge ports only**.',
      'BPDU Guard → **err-disabled**; Root Guard → **root-inconsistent**; Loop Guard → **loop-inconsistent**.',
      'Root Guard goes on **designated** ports; Loop Guard on **root/alternate** ports.',
      'Err-disabled ports need «shutdown» + «no shutdown» (or errdisable recovery) after removing the cause.',
    ],
    quiz: [
      q('dsf1', '2.5', 'A user connects a small switch to a port configured with PortFast and BPDU Guard. What happens?', [['The port blocks for 30 seconds then forwards', 'BPDU Guard reacts immediately.'], ['The port goes err-disabled', 'Correct.'], ['The new switch becomes root', 'BPDU Guard prevents any STP participation.'], ['Nothing; PortFast ignores BPDUs', 'Without BPDU Guard PortFast would just lose edge status.']], 1),
      q('dsf2', '2.5', 'Which feature prevents a downstream switch from becoming root bridge?', [['BPDU Guard', 'Shuts the port on any BPDU — too aggressive for switch links.'], ['Root Guard', 'Correct.'], ['Loop Guard', 'Protects against loss of BPDUs.'], ['PortFast', 'Speeds up edge ports.']], 1),
      q('dsf3', '2.5', 'A fiber link loses its transmit strand in one direction. Which feature stops the downstream alternate port from moving to forwarding?', [['Root Guard', 'Reacts to superior BPDUs.'], ['Loop Guard', 'Correct — it blocks when BPDUs stop arriving.'], ['BPDU Filter', 'Would make it worse.'], ['PortFast', 'Unrelated.']], 1),
    ],
    drag: [match('dsfd1', '2.5', 'Match each feature to its result.', [['BPDU Guard triggered', 'err-disabled'], ['Root Guard triggered', 'root-inconsistent (blocking)'], ['Loop Guard triggered', 'loop-inconsistent (blocking)'], ['PortFast', 'Immediate forwarding on link-up']], 'Only BPDU Guard needs manual (or errdisable recovery) intervention.')],
    lab: { task: 'Terminal Lab "Rapid PVST+" includes tasks to enable PortFast and BPDU Guard on Gi0/1. Complete them and explain how you would recover the port if it becomes err-disabled.', solution: '~~~ios\ninterface g0/1\n spanning-tree portfast\n spanning-tree bpduguard enable\n~~~\nRecovery: remove the device sending BPDUs, then «shutdown» and «no shutdown» on Gi0/1 (or configure «errdisable recovery cause bpduguard»).', link: { label: 'Open the Terminal Lab', to: '#terminal-stp' } },
    summary: ['PortFast: edge ports go straight to forwarding.', 'BPDU Guard: BPDU on edge port → err-disabled.', 'Root Guard: superior BPDU → root-inconsistent.', 'Loop Guard: missing BPDUs on root/alternate → loop-inconsistent.', 'Recover err-disabled with shut/no shut or errdisable recovery.'],
    cards: [['Feature that err-disables a port receiving any BPDU', 'BPDU Guard.'], ['Where to apply Root Guard', 'Designated ports facing switches that must not become root.'], ['Global command for BPDU Guard on all PortFast ports', '«spanning-tree portfast bpduguard default».']],
    refs: [BLUEPRINT, 'IEEE 802.1D-2004'],
  },
  {
    id: 'd2-wlan-arch', domain: '2', title: 'Wireless LAN architectures: autonomous, controller-based, cloud; WLC, AP modes and LAG', objectives: ['2.2'], scope: 'supporting', minutes: 40,
    learn: ['Compare autonomous, controller-based (split-MAC) and cloud-managed architectures', 'Explain CAPWAP and how APs discover and join a WLC', 'Know AP modes: local, FlexConnect, monitor, sniffer, bridge/mesh, SE-Connect', 'Connect APs, WLCs and switches correctly (access, trunk, LAG)', 'Create a WLAN and map it to a VLAN'],
    intuition: `
      With **autonomous** APs, each AP is a self-employed shopkeeper configured one by one. With a **controller**, APs are franchise branches: the head office (WLC) sets the menu (SSIDs, security, channels) and the branches just serve customers. Cloud management is the same franchise run from a website.
    `,
    technical: `
      > [!NOTE] The v2.0 blueprint references APs in objective 2.2.b (switch ports for standalone vs controller-based APs) and wireless principles in 1.5; this lesson provides the architecture knowledge needed for both. Detailed WLC GUI configuration is supporting knowledge.

      ### Architectures
      | | Autonomous | Controller-based (split-MAC) | Cloud-managed |
      |---|---|---|---|
      | Config | Per AP | Central WLC | Cloud dashboard (e.g. Meraki) |
      | Client data path | Bridged locally to VLANs (trunk) | Tunnelled to WLC in **CAPWAP** (local mode) or switched locally (FlexConnect) | Locally switched; management via cloud |
      | Roaming / RF mgmt | Manual | Seamless roaming, RRM | Cloud-driven |
      | Scale | Small | Large campuses | Distributed sites |
      Cisco also offers **Embedded Wireless Controller** (WLC running on a Catalyst 9100 AP) and WLC software on Catalyst 9800 appliances, as VMs (9800-CL) and embedded on Catalyst 9300 switches.

      ### Split-MAC
      - **AP (real-time functions)**: beacons, probe responses, ACKs, encryption at the radio, frame queuing.
      - **WLC (management functions)**: authentication, association, roaming, RF management (RRM), security policies, QoS, client mobility.

      ### CAPWAP (Control And Provisioning of Wireless Access Points, RFC 5415)
      - **UDP 5246 control** (DTLS encrypted) and **UDP 5247 data** (optionally encrypted).
      - Lightweight APs discover WLCs via: static config, DHCP **option 43**, DNS **CISCO-CAPWAP-CONTROLLER.<domain>**, broadcast on the local subnet, or previously joined controllers.

      ### AP modes
      | Mode | Function |
      |---|---|
      | **Local** (default) | Serves clients; data tunnelled to WLC; scans off-channel |
      | **FlexConnect** | Branch mode: switches client traffic locally on VLANs; survives WAN loss |
      | **Monitor** | No clients; IDS/rogue detection, location |
      | **Sniffer** | Captures 802.11 frames and sends to a Wireshark PC |
      | **Rogue detector** | Detects rogue devices on the wired side |
      | **Bridge / Mesh** | Wireless backhaul between APs (outdoor, warehouses) |
      | **SE-Connect** | Spectrum analysis |

      ### Connecting APs, WLCs and switches
      - **Local-mode AP** → access port in the AP management VLAN.
      - **FlexConnect / autonomous AP** → trunk with client VLANs.
      - **WLC** → **trunk** (management interface + dynamic interfaces = client VLANs), usually bundled with **LAG**. Catalyst 9800 supports **LACP**; legacy AireOS WLCs support only **static LAG** (switch side: «channel-group N mode on»).
      - WLC ports: **service port** (out-of-band management), **distribution system ports** (data/management uplinks), **redundancy port** (HA pair), console.
      - WLC logical interfaces: **management** (CAPWAP termination, admin access), **dynamic / VLAN interfaces** (one per client VLAN), virtual interface (e.g. web auth, DHCP relay).

      ### WLAN creation
      A **WLAN** = SSID + security (WPA2/WPA3, PSK or 802.1X) + QoS + a mapped **VLAN / interface** (policy profile on 9800). Cisco 9800 uses profiles and tags: WLAN profile + policy profile → **policy tag** assigned to APs.
    `,
    visual: { md: '~~~text\n Clients ))) [LW AP local mode]──access VLAN 30──[Access SW]═trunk═[Dist SW]═LAG/LACP trunk═[WLC 9800]\n                 └───── CAPWAP tunnel (UDP 5246 ctrl / 5247 data) ────────────────────────▶│\n                                                                    WLC bridges client traffic\n                                                                    onto VLAN 10 (CORP), 20 (GUEST)\n Branch: clients ))) [FlexConnect AP]──trunk 10,20,30──[Branch SW]──WAN──(control to WLC only)\n~~~', caption: 'Local-mode CAPWAP vs FlexConnect.' },
    realWorld: `
      Large campuses: a pair of Catalyst 9800-40 WLCs in HA in the data centre, thousands of local-mode APs. Branches: FlexConnect APs managed by the central WLC or Meraki cloud-managed APs. Guest traffic is often tunnelled to an anchor WLC in the DMZ.
    `,
    packet: `
      A client frame received by a local-mode AP is encapsulated in CAPWAP/UDP/IP and sent to the WLC's management IP; the WLC decapsulates it and places it on the WLAN's mapped VLAN. That is why the AP's switch port only needs one VLAN and why the WLC's uplink must be a trunk carrying all client VLANs.
    `,
    config: `
      Switch side:
      ~~~ios
      ! Port to a local-mode AP
      SW1(config)# interface g1/0/5
      SW1(config-if)# switchport mode access
      SW1(config-if)# switchport access vlan 30
      SW1(config-if)# spanning-tree portfast
      ! LAG to a Catalyst 9800 WLC (LACP)
      DSW1(config)# interface range te1/1/1 - 2
      DSW1(config-if-range)# switchport mode trunk
      DSW1(config-if-range)# switchport trunk allowed vlan 10,20,30,99
      DSW1(config-if-range)# channel-group 10 mode active      ! use "mode on" for a legacy AireOS WLC
      ! DHCP option 43 for AP discovery (IOS DHCP server, WLC at 10.99.0.5): hex f1 04 + IP
      R1(config)# ip dhcp pool AP-MGMT
      R1(dhcp-config)# network 192.168.30.0 255.255.255.0
      R1(dhcp-config)# default-router 192.168.30.1
      R1(dhcp-config)# option 43 hex f104.0a63.0005
      ~~~
    `,
    verify: `
      ~~~ios
      WLC# show ap summary                ! joined APs, model, mode, IP
      WLC# show wlan summary              ! WLANs, SSIDs, status
      WLC# show wireless client summary
      SW1# show cdp neighbors              ! AP model and port
      SW1# show power inline
      DSW1# show etherchannel summary
      ~~~
    `,
    troubleshoot: `
      - AP not joining → no IP (DHCP), no route to WLC, missing option 43/DNS record, country code/regulatory mismatch, certificate/time issues.
      - Clients connect but get no IP (local mode) → WLAN mapped to wrong VLAN, VLAN not allowed on WLC trunk, DHCP missing in that VLAN.
      - FlexConnect clients get no IP → client VLAN not allowed on the AP's trunk port.
      - WLC LAG not forming → LACP on switch vs static LAG on AireOS (use mode on).
    `,
    traps: [
      'CAPWAP: **UDP 5246 control, 5247 data**.',
      'Local mode → client traffic **tunnelled** to the WLC; FlexConnect → **locally switched**.',
      'AireOS WLC LAG = **static (mode on)**; Catalyst 9800 supports LACP.',
      'WLC management interface terminates CAPWAP; dynamic interfaces map WLANs to VLANs.',
      'Split-MAC: real-time functions on the AP, management functions on the WLC.',
    ],
    quiz: [
      q('dwa1', '2.2', 'Which AP mode switches client traffic locally at a branch while being managed by a central WLC?', [['Local', 'Local mode tunnels traffic to the WLC.'], ['FlexConnect', 'Correct.'], ['Monitor', 'Monitor mode serves no clients.'], ['Sniffer', 'Captures frames for analysis.']], 1),
      q('dwa2', '2.2', 'Which ports does CAPWAP use?', [['TCP 5246/5247', 'CAPWAP uses UDP.'], ['UDP 5246 (control) and 5247 (data)', 'Correct.'], ['UDP 1812/1813', 'RADIUS.'], ['UDP 161/162', 'SNMP.']], 1),
      q('dwa3', '2.2', 'A legacy AireOS WLC connects to a switch with four ports in a LAG. How must the switch be configured?', [['channel-group mode active', 'AireOS does not run LACP.'], ['channel-group mode desirable', 'AireOS does not run PAgP.'], ['channel-group mode on', 'Static LAG.'], ['No EtherChannel', 'LAG requires a bundle.']], 2),
    ],
    drag: [match('dwad1', '2.2', 'Match each AP mode to its purpose.', [['Local', 'Serve clients; tunnel data to WLC'], ['FlexConnect', 'Serve clients; switch data locally at branch'], ['Monitor', 'Rogue detection / IDS, no clients'], ['Sniffer', 'Capture 802.11 frames for Wireshark'], ['Bridge/Mesh', 'Wireless backhaul between APs']], 'Local is the default mode.')],
    lab: { task: 'Design the switch-side configuration for: 40 local-mode APs (AP VLAN 30), one Catalyst 9800 WLC with 2×10G uplinks carrying VLANs 10 (corp), 20 (guest), 30 (AP mgmt), 99 (WLC mgmt).', solution: 'AP ports: access VLAN 30, PortFast, PoE+. WLC ports: «switchport mode trunk», «switchport trunk allowed vlan 10,20,30,99», «channel-group 10 mode active» on both 10G ports, configure the Port-channel10 as the trunk. Ensure DHCP/option 43 or DNS discovery in VLAN 30.' },
    summary: ['Autonomous vs controller-based (split-MAC) vs cloud.', 'CAPWAP UDP 5246/5247; discovery via option 43, DNS, broadcast.', 'AP modes: local, FlexConnect, monitor, sniffer, bridge.', 'Local AP = access port; FlexConnect/autonomous = trunk; WLC = trunk + LAG.', 'WLAN = SSID + security + VLAN mapping.'],
    cards: [['CAPWAP ports', 'UDP 5246 control, UDP 5247 data.'], ['DHCP option for WLC discovery', 'Option 43.'], ['AireOS LAG switch configuration', 'EtherChannel mode on (static).']],
    refs: [rfc(5415, 'CAPWAP Protocol Specification'), 'Cisco Catalyst 9800 Series Wireless Controller configuration guides (cisco.com)'],
  },
  {
    id: 'd2-mgmt-access', domain: '2', title: 'Device management access: console, Telnet, SSH, HTTP/HTTPS', objectives: ['4.1'], scope: 'supporting', minutes: 40,
    learn: ['Compare in-band and out-of-band management', 'Configure SSH (hostname, domain, RSA keys, local users, VTY lines)', 'Restrict VTY access with transport input and access-class', 'Secure or disable HTTP/HTTPS management'],
    intuition: `
      The console port is the key to the server room door — physical, always works, even when the network is down. Telnet is shouting your password across the office; SSH is whispering it in an encrypted envelope. Web management is convenient, but only over HTTPS.
    `,
    technical: `
      ### Management access methods
      | Method | Transport | Security | Notes |
      |---|---|---|---|
      | **Console** | serial (RJ-45/USB) | physical access | out-of-band; 9600 8N1; «line con 0» |
      | **AUX** | serial via modem | — | legacy |
      | **Telnet** | TCP 23 | **plaintext** — credentials visible | avoid |
      | **SSH** | TCP 22 | encrypted, authenticated | **use SSHv2** |
      | **HTTP** | TCP 80 | plaintext | disable |
      | **HTTPS** | TCP 443 | TLS | web UI, RESTCONF |
      | SNMP / NETCONF / RESTCONF | UDP 161 / TCP 830 / TCP 443 | v3 / SSH / TLS | programmatic |
      **In-band**: management traffic shares the production network (VTY over an SVI or interface). **Out-of-band**: separate management network or console server, survives production outages.

      ### Configuring SSH (the exam sequence)
      1. A **hostname** other than default and an **ip domain name** (both used to name the RSA key pair).
      2. **Generate RSA keys** — at least **768 bits for SSHv2** (use 2048+).
      3. Create a **local user** (or AAA).
      4. On VTY lines: «login local» and «transport input ssh».
      5. Optionally «ip ssh version 2», timeouts, retries.
      VTY lines: «line vty 0 4» (5 sessions; many devices have 0–15).

      ### Restricting access
      - «transport input ssh» (disallow Telnet), «transport input none» (disallow remote).
      - «access-class <ACL> in» on VTY lines restricts **source addresses** allowed to connect (standard ACL). (Note: «access-class» filters VTY sessions; «ip access-group» filters traffic through interfaces.)
      - «exec-timeout 10 0», «login block-for 120 attempts 3 within 60».
      - Banners: «banner motd», «banner login».

      ### HTTP/HTTPS
      «no ip http server» disables HTTP; «ip http secure-server» enables HTTPS; «ip http authentication local» uses local users.
    `,
    visual: { md: '~~~text\nTelnet capture (TCP 23):      U s e r n a m e :  a d m i n   P a s s w o r d :  C i s c o 1 2 3   ← readable!\nSSH capture (TCP 22):         SSH-2.0-Cisco-1.25 ... [encrypted packet] [encrypted packet] ...\n~~~', caption: 'Why Telnet is unacceptable: credentials in clear text.' },
    realWorld: `
      Standard hardening: SSHv2 only, AAA with TACACS+ for admins (local user as fallback), VTY ACL permitting only the management subnet / jump hosts, HTTP disabled, HTTPS only if the web UI or RESTCONF is used, console password + exec timeout, and an out-of-band console server for emergencies.
    `,
    packet: `
      An SSH session starts with TCP 22, version exchange, key exchange (Diffie-Hellman) to create session keys, server authentication with the RSA host key (the client sees the fingerprint), then user authentication (password or public key) — all after encryption is established.
    `,
    config: `
      ~~~ios
      Switch(config)# hostname SW1
      SW1(config)# ip domain name corp.local                 ! older IOS: ip domain-name corp.local
      SW1(config)# crypto key generate rsa modulus 2048
      The name for the keys will be: SW1.corp.local
      % Generating 2048 bit RSA keys, keys will be non-exportable...
      SW1(config)# ip ssh version 2
      SW1(config)# username admin privilege 15 secret Adm1nP@ss
      SW1(config)# access-list 10 permit 10.99.0.0 0.0.0.255   ! management subnet
      SW1(config)# line vty 0 15
      SW1(config-line)# login local
      SW1(config-line)# transport input ssh
      SW1(config-line)# access-class 10 in
      SW1(config-line)# exec-timeout 10 0
      SW1(config-line)# exit
      SW1(config)# no ip http server
      SW1(config)# ip http secure-server
      ~~~
      For a Layer 2 switch, remote management also needs an SVI IP and «ip default-gateway».
    `,
    verify: `
      ~~~ios
      SW1# show ip ssh
      SSH Enabled - version 2.0
      Authentication timeout: 120 secs; Authentication retries: 3
      SW1# show ssh                       ! active SSH sessions
      SW1# show users                     ! who is logged in on which line
      SW1# show crypto key mypubkey rsa
      SW1# show running-config | section line vty
      ~~~
      From a PC: «ssh admin@10.99.0.2».
    `,
    troubleshoot: `
      - «% Please define a domain-name first.» → «ip domain name» before generating keys.
      - SSH refused, Telnet works → «transport input» does not include ssh, or no RSA keys.
      - "Password required, but none set" on Telnet/SSH → VTY has «login» without a password, or «login local» without users.
      - Cannot connect from a remote subnet to an L2 switch → missing «ip default-gateway» or VTY access-class blocking.
      - SSHv2 refused with small keys → regenerate with ≥ 768 (2048) bits.
    `,
    traps: [
      'SSH needs: **hostname**, **domain name**, **RSA keys**, user (**login local**), **transport input ssh**.',
      'SSHv2 requires RSA keys of at least **768 bits**.',
      '«access-class» filters **VTY** access; «ip access-group» filters interface traffic.',
      'Telnet = TCP 23 plaintext; SSH = TCP 22.',
    ],
    quiz: [
      q('dma1', '4.1', '«crypto key generate rsa» fails with "Please define a domain-name first". What is needed?', [['username command', 'Users are not required to generate keys.'], ['ip domain name corp.local', 'Correct.'], ['ip ssh version 2', 'Version is set after keys exist.'], ['transport input ssh', 'Line setting, not related to key generation.']], 1),
      q('dma2', '4.1', 'Which command on the VTY lines allows SSH but not Telnet?', [['transport input all', 'Allows both.'], ['transport input ssh', 'Correct.'], ['login local', 'Authentication method, not protocol.'], ['ip ssh version 2', 'Global SSH version.']], 1),
      q('dma3', '4.1', 'How do you restrict SSH access to the device to hosts in 10.99.0.0/24?', [['ip access-group 10 in on every interface', 'That filters transit traffic too.'], ['access-class 10 in on the VTY lines with ACL 10 permitting 10.99.0.0 0.0.0.255', 'Correct.'], ['transport input 10.99.0.0', 'Not valid syntax.'], ['ip ssh source-interface', 'Sets the source for outbound SSH.']], 1),
    ],
    drag: [order('dmad1', '4.1', 'Order the steps to enable SSH on a new switch.', ['Set a hostname', 'Set an IP domain name', 'Generate RSA keys (2048 bits)', 'Create a local user with a secret', 'Configure VTY: login local and transport input ssh'], 'Hostname and domain name form the RSA key name; keys must exist before SSH works.')],
    lab: { task: 'Terminal Lab "Secure SSH access": configure hostname, domain, RSA 2048-bit keys, SSHv2, user admin (privilege 15), VTY lines with local login and SSH only, and verify with show ip ssh.', solution: '~~~ios\nconfigure terminal\nhostname SW1\nip domain name corp.local\ncrypto key generate rsa modulus 2048\nip ssh version 2\nusername admin privilege 15 secret Adm1nP@ss\nline vty 0 15\n login local\n transport input ssh\nend\nshow ip ssh\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-ssh' } },
    summary: ['Console = out-of-band; Telnet plaintext (TCP 23); SSH encrypted (TCP 22).', 'SSH: hostname + domain + RSA ≥ 768 bits + user + VTY login local + transport input ssh.', 'access-class on VTY restricts sources.', 'Disable HTTP; use HTTPS if needed.'],
    cards: [['Minimum RSA modulus for SSHv2', '768 bits (use 2048).'], ['VTY command to use local usernames', '«login local».'], ['Command to disable the HTTP server', '«no ip http server».']],
    refs: [BLUEPRINT, rfc(4253, 'SSH Transport Layer Protocol')],
  },
];
