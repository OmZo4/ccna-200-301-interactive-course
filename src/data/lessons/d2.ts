import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q } from './kit';

export const d2: Lesson[] = [
  {
    id: 'd2-switching', domain: '2', title: 'Ethernet switching: frames, MAC learning, aging, flooding', objectives: ['2.1', '2.4'], scope: 'exam', minutes: 35,
    learn: ['Describe the Ethernet II frame and MAC address format', 'Explain learning, forwarding, filtering, flooding and aging', 'Compare Layer 2 switching and Layer 3 switching', 'Read and manipulate the MAC address table'],
    intuition: `
      A switch is a receptionist who learns where everyone sits by watching who walks in from which door. When a letter arrives for someone it has seen, it walks it straight to their door; for someone unknown, it photocopies the letter and slides it under every door. If someone is not seen for 5 minutes, the receptionist forgets their seat.
    `,
    technical: `
      ### MAC addresses
      - 48 bits, written as 12 hex digits: «0050.7966.6801» (Cisco), «00-50-79-66-68-01» (Windows), «00:50:79:66:68:01» (Linux/macOS).
      - First 24 bits = **OUI** (vendor ID), last 24 = device-specific.
      - In the first byte: the least-significant bit = **I/G** (1 = group/multicast); the next bit = **U/L** (1 = locally administered).
      - **Broadcast** = FFFF.FFFF.FFFF. IPv4 multicast MACs start 0100.5E; IPv6 multicast MACs start 3333.

      ### Ethernet II frame
      Preamble (7) + SFD (1) | **Destination MAC (6)** | **Source MAC (6)** | [802.1Q tag (4)] | **EtherType (2)** | Payload (46–1500) | **FCS (4)**. Minimum frame 64 bytes, maximum 1518 (1522 tagged).

      ### Switch logic
      1. **Learning**: on every received frame, store *source MAC + VLAN → incoming port* (refresh the timer if present; move it if seen on a new port).
      2. **Forwarding / filtering**: look up *destination MAC + VLAN*.
         - Found on another port → forward out that port only.
         - Found on the incoming port → **filter** (drop).
         - Not found (**unknown unicast**), **broadcast**, or multicast (without IGMP snooping) → **flood** out all ports in that VLAN except the incoming one.
      3. **Aging**: dynamic entries are removed after **300 seconds** without traffic from that MAC (default).
      4. Switching methods: **store-and-forward** (whole frame received, FCS checked — default on Catalyst), cut-through (start forwarding after the destination MAC — lower latency, forwards errored frames), fragment-free (first 64 bytes).

      The MAC table is stored in **CAM** (content-addressable memory) for fast hardware lookup. If it fills up (e.g. a MAC flooding attack), the switch floods unknown destinations — which port security prevents.

      ### Layer 2 vs Layer 3 switching
      | | Layer 2 switch | Layer 3 (multilayer) switch |
      |---|---|---|
      | Forwards by | Destination MAC | MAC within a VLAN; **destination IP between VLANs/subnets** |
      | Table | MAC table (CAM) | MAC table + routing table/FIB (TCAM) |
      | Interfaces | Switchports (access/trunk) | Switchports, **SVIs** («interface vlan X»), **routed ports** («no switchport») |
      | Separates broadcast domains | Only via VLANs | Yes, and routes between them |
      | Changes the frame | No (except 802.1Q tag) | When routing: rewrites MACs, decrements TTL |
      A Layer 3 switch routes in hardware (ASIC) at wire speed, so it replaced router-on-a-stick in most campuses.
    `,
    visual: { widget: 'frame', caption: 'Tap each field. Then watch MAC learning in the packet-journey simulation (link below in the lab).' },
    realWorld: `
      When a user moves desks, the switch automatically learns the laptop on the new port within one frame. When troubleshooting "where is this device plugged in?", engineers search MAC tables: «show mac address-table address 0050.7966.6801» on each switch, following the uplinks until they find an access port.
    `,
    packet: `
      The switch reads only the Ethernet header: destination MAC for forwarding, source MAC for learning, and the 802.1Q tag on trunks. It does not look at IP addresses (unless it is a Layer 3 switch routing the packet). That is why a Layer 2 switch never decrements TTL.
    `,
    config: `
      ~~~ios
      SW1# show mac address-table                         ! all entries
      SW1# show mac address-table dynamic
      SW1# show mac address-table interface g0/5
      SW1# show mac address-table address 0050.7966.6801
      SW1# show mac address-table vlan 10
      SW1# show mac address-table count
      SW1# show mac address-table aging-time
      SW1# clear mac address-table dynamic                ! flush learned entries
      SW1(config)# mac address-table aging-time 600        ! change aging (seconds)
      SW1(config)# mac address-table static 0050.7966.9999 vlan 10 interface g0/9
      ~~~
    `,
    verify: `
      ~~~ios
      SW1# show mac address-table
                Mac Address Table
      -------------------------------------------
      Vlan    Mac Address       Type        Ports
      ----    -----------       --------    -----
        10    0050.7966.6801    DYNAMIC     Gi0/1
        10    5254.00aa.0001    DYNAMIC     Gi0/24
        20    0050.7966.0b0b    DYNAMIC     Gi0/3
      Total Mac Addresses for this criterion: 3
      ~~~
      Many MACs on one port (e.g. Gi0/24) indicates an uplink to another switch, a hypervisor or an AP.
    `,
    troubleshoot: `
      - «%SW_MATM-4-MACFLAP_NOTIF: Host 0050.7966.6801 in vlan 10 is flapping between port Gi0/1 and port Gi0/2» → Layer 2 loop or duplicate MAC.
      - Host unreachable but port up → check whether its MAC was learned, and in which VLAN.
      - Excessive flooding → asymmetric routing causing MAC entries to age out while ARP entries persist (ARP 4 h vs MAC 5 min), or CAM table full.
    `,
    traps: [
      'Switches learn the **source** MAC and forward on the **destination** MAC.',
      'Unknown unicast, broadcast and (by default) multicast are **flooded** within the VLAN.',
      'Default MAC aging time is **300 seconds**.',
      'A Layer 2 switch does not change IP or TTL; a Layer 3 switch does when routing.',
    ],
    quiz: [
      q('dsw1', '2.4', 'A switch receives a frame on Gi0/1 whose destination MAC is in the table on Gi0/1. What does it do?', [['Floods the frame', 'Only unknown destinations are flooded.'], ['Forwards it out Gi0/1', 'Switches never send a frame back out the port it arrived on.'], ['Filters (drops) the frame', 'Source and destination are on the same segment; nothing to forward.'], ['Sends it to the CPU', 'Not for ordinary data frames.']], 2),
      q('dsw2', '2.4', 'Which field does a switch use to populate its MAC address table?', [['Destination MAC', 'Used for forwarding decisions.'], ['Source MAC', 'Correct — learning.'], ['Source IP', 'Layer 2 switches do not learn IPs.'], ['EtherType', 'Identifies the payload protocol.']], 1),
      q('dsw3', '2.1', 'What distinguishes a Layer 3 switch from a Layer 2 switch?', [['It has more ports', 'Port count is irrelevant.'], ['It can route between VLANs using SVIs or routed ports', 'Correct.'], ['It does not use a MAC table', 'It still switches within VLANs using a MAC table.'], ['It cannot be configured with VLANs', 'It supports VLANs.']], 1),
    ],
    drag: [order('dswd1', '2.4', 'Order what a switch does with each received frame.', ['Receive the frame and check the FCS (store-and-forward)', 'Learn: record source MAC + VLAN against the ingress port', 'Look up the destination MAC in that VLAN', 'Forward to the known port, filter, or flood if unknown'], 'Learning always happens, even when the frame is then flooded or filtered.')],
    lab: { task: 'Run the packet-journey simulation (scenario 2). After each step, write down the contents of SW1 and SW2 MAC tables and explain each flooding decision.', solution: 'After PC1 sends: SW1 learns PC1 on Gi0/1 and floods (PC2 unknown). SW2 learns PC1 on Gi0/24 and floods to PC2 and R1. When PC2 replies, SW2 learns PC2 on Gi0/2 and forwards to Gi0/24 (PC1 known); SW1 learns PC2 on Gi0/24 and forwards to Gi0/1. No further flooding.', link: { label: 'Open the simulation', to: '#sim-packet-journey' } },
    summary: ['MAC = 48-bit, OUI + device ID; broadcast FFFF.FFFF.FFFF.', 'Learn source, forward by destination, flood unknown/broadcast, filter same-port.', 'Aging 300 s; MAC table in CAM.', 'L3 switches route between VLANs via SVIs/routed ports in hardware.'],
    cards: [['Default MAC aging time', '300 seconds.'], ['What does a switch do with an unknown unicast?', 'Floods it within the VLAN (except the ingress port).'], ['MAC flapping log meaning', 'Same MAC seen on two ports — likely a Layer 2 loop.']],
    refs: [BLUEPRINT, 'IEEE 802.3 (frame format)', 'IEEE 802.1Q (bridging and VLANs)'],
  },
  {
    id: 'd2-vlans', domain: '2', title: 'VLANs, access ports, voice VLANs and the default VLAN', objectives: ['2.1', '2.2'], scope: 'exam', minutes: 45,
    learn: ['Explain why VLANs exist', 'Create and name VLANs; assign access ports', 'Configure a voice VLAN for IP phones', 'Understand VLAN 1, the default VLAN, reserved VLANs and where VLANs are stored', 'Verify and troubleshoot VLAN membership'],
    intuition: `
      A VLAN turns one physical switch into several **virtual switches**. Sales, Engineering and Guests plug into the same box, but each group only hears its own broadcasts and cannot talk to the others without going through a router — exactly as if they had separate switches.
    `,
    technical: `
      ### Why VLANs
      - **Smaller broadcast domains** → less flooding, better performance.
      - **Security / segmentation**: inter-VLAN traffic must pass through a Layer 3 device where ACLs/firewalls apply.
      - **Flexibility**: group users logically, not by physical location.
      - One VLAN ↔ one IP subnet (by design convention).

      ### VLAN ranges
      | Range | Notes |
      |---|---|
      | **1** | Default VLAN: all ports belong to it initially; cannot be deleted; carries CDP/VTP/PAgP by default |
      | 2–1001 | Normal range |
      | 1002–1005 | Reserved for legacy FDDI/Token Ring; cannot be deleted |
      | 1006–4094 | Extended range (needs VTP transparent mode or VTPv3 on older switches) |
      0 and 4095 are reserved. 802.1Q has 12 bits of VLAN ID → 4096 values.

      ### Access ports
      An **access port** belongs to exactly **one data VLAN** (plus optionally one voice VLAN) and sends/receives **untagged** frames. Hosts are unaware of VLANs.

      ### Voice VLAN
      An IP phone has a built-in 3-port switch: uplink to the access switch, a PC port, and its internal phone. The access port carries:
      - the **data VLAN untagged** (for the PC behind the phone), and
      - the **voice VLAN tagged with 802.1Q** (CoS marking for QoS).
      The switch tells the phone the voice VLAN using **CDP** (or LLDP-MED). Although frames are tagged, the port is still considered an **access port** — «show interfaces switchport» shows "Voice VLAN: 11".

      ### Where VLANs live
      On Catalyst switches in **VTP server/client** mode (the default is server), VLANs 1–1005 are stored in **vlan.dat** in flash and do **not** appear in the running-config. In VTP transparent mode or VTPv3, they appear in the running-config. (VTP itself is not on the v2.0 blueprint; best practice is VTP transparent or off.)

      ### Creating a VLAN implicitly
      If you assign a port to a VLAN that does not exist, IOS creates it automatically («% Access VLAN does not exist. Creating vlan 30»).
    `,
    visual: { sim: 'vlan-trunk', caption: 'Start with "Same VLAN across trunk", then "VLAN isolation (no router)" to see why VLANs need routing.' },
    realWorld: `
      A typical access switch: VLAN 10 Users, 11 Voice, 20 Printers, 30 Wi-Fi APs (or AP management), 99 Management, 999 native/unused. Unused ports are placed in a "parking" VLAN and shut down. Each user port: «switchport mode access», «switchport access vlan 10», «switchport voice vlan 11», PortFast and BPDU Guard.
    `,
    packet: `
      Frames on access ports carry no tag. Inside the switch every frame is associated with a VLAN; the MAC table key is (VLAN, MAC). A broadcast from a VLAN 10 port is flooded only to other VLAN 10 ports and to trunks that allow VLAN 10 (tagged with VID 10 there).
    `,
    config: `
      ~~~ios
      SW1# configure terminal
      SW1(config)# vlan 10
      SW1(config-vlan)# name SALES
      SW1(config-vlan)# vlan 11
      SW1(config-vlan)# name VOICE
      SW1(config-vlan)# exit
      SW1(config)# interface g0/1
      SW1(config-if)# description Sales PC + IP phone
      SW1(config-if)# switchport mode access          ! disable DTP trunk negotiation
      SW1(config-if)# switchport access vlan 10       ! data VLAN (untagged)
      SW1(config-if)# switchport voice vlan 11        ! voice VLAN (tagged, advertised via CDP)
      SW1(config-if)# no shutdown
      SW1(config-if)# exit
      SW1(config)# interface range g0/10 - 24          ! park unused ports
      SW1(config-if-range)# switchport mode access
      SW1(config-if-range)# switchport access vlan 999
      SW1(config-if-range)# shutdown
      ~~~
      **What happens inside the switch**: «vlan 10» creates a VLAN entry (and a separate MAC table space and STP instance with PVST+); «switchport mode access» stops DTP from negotiating a trunk; «switchport access vlan 10» changes the port's PVID so untagged frames are classified into VLAN 10.
      Undo: «no switchport access vlan» (back to VLAN 1), «no vlan 10» (ports in VLAN 10 become **inactive** — they do not move to VLAN 1!).
    `,
    verify: `
      ~~~ios
      SW1# show vlan brief
      VLAN Name                             Status    Ports
      ---- -------------------------------- --------- -------------------------------
      1    default                          active    Gi0/2, Gi0/3, Gi0/4
      10   SALES                            active    Gi0/1
      11   VOICE                            active    Gi0/1
      999  PARKING                          active    Gi0/10, Gi0/11, ...
      SW1# show interfaces g0/1 switchport
      Name: Gi0/1
      Switchport: Enabled
      Administrative Mode: static access
      Operational Mode: static access
      Access Mode VLAN: 10 (SALES)
      Voice VLAN: 11 (VOICE)
      SW1# show running-config interface g0/1
      ~~~
      Trunk ports do **not** appear in «show vlan brief».
    `,
    troubleshoot: `
      | Symptom | Cause |
      |---|---|
      | Two PCs in "the same VLAN" cannot talk | One port is in a different VLAN, a port is err-disabled, or the VLAN is not allowed on the trunk between switches |
      | Port shows in no VLAN in «show vlan brief» | It is a trunk, or its VLAN was deleted (inactive) |
      | PC gets an address from the wrong subnet | Port in the wrong VLAN |
      | Phone works, PC behind phone does not | Data VLAN wrong; phone on voice VLAN fine |
      | VLAN deleted, users offline | Ports remain assigned to the deleted VLAN (inactive) — recreate the VLAN |
    `,
    traps: [
      'VLAN 1 cannot be deleted; VLANs 1002–1005 are reserved.',
      'Deleting a VLAN leaves its access ports **inactive**, not in VLAN 1.',
      'A port with a voice VLAN is still an **access** port; voice is tagged, data untagged.',
      'In VTP server mode (default), VLANs are in **vlan.dat**, not the running-config.',
      '«switchport mode access» is recommended so DTP cannot form a trunk.',
    ],
    quiz: [
      q('dvl1', '2.2', 'An access port is configured with «switchport access vlan 10» and «switchport voice vlan 20». How are frames sent to the IP phone and the PC behind it?', [['Both tagged', 'Data is untagged on an access port.'], ['Voice tagged with VLAN 20, data untagged in VLAN 10', 'Correct.'], ['Voice untagged, data tagged', 'Reversed.'], ['Both untagged', 'Then the switch could not tell them apart.']], 1),
      q('dvl2', '2.1', 'An administrator deletes VLAN 30, which had ports Gi0/5–6 assigned. What happens to those ports?', [['They move to VLAN 1', 'They keep their VLAN 30 assignment.'], ['They become inactive and stop forwarding', 'Correct — recreate VLAN 30 or reassign the ports.'], ['They become trunks', 'No.'], ['They are shut down administratively', 'They are not shut; they are inactive.']], 1),
      q('dvl3', '2.1', 'Which command shows the access and voice VLAN configured on a specific port?', [['show vlan brief', 'Lists ports per VLAN, but not the administrative/operational modes.'], ['show interfaces g0/1 switchport', 'Correct.'], ['show interfaces trunk', 'Only trunks.'], ['show ip interface brief', 'Layer 3 status.']], 1),
      q('dvl4', '2.1', 'You assign a port to VLAN 40, which does not exist. What does IOS do?', [['Rejects the command', 'Modern IOS creates it.'], ['Creates VLAN 40 automatically', 'IOS prints "% Access VLAN does not exist. Creating vlan 40".'], ['Places the port in VLAN 1', 'No.'], ['Shuts the port', 'No.']], 1),
    ],
    drag: [match('dvld1', '2.1', 'Match each VLAN term to its definition.', [['VLAN 1', 'Default VLAN, cannot be deleted'], ['Access port', 'Member of one data VLAN, untagged frames'], ['Voice VLAN', 'Tagged VLAN for IP phone traffic on an access port'], ['Native VLAN', 'Untagged VLAN on an 802.1Q trunk'], ['1002–1005', 'Reserved legacy VLANs']], 'Native VLAN is covered in depth in the trunking lesson.')],
    lab: { task: 'Terminal Lab "VLANs and access ports": create VLAN 10 SALES and VLAN 20 ENG, put Gi0/1 in VLAN 10 with voice VLAN 11, Gi0/2 in VLAN 20, and verify.', solution: '~~~ios\nenable\nconfigure terminal\nvlan 10\n name SALES\nvlan 20\n name ENG\nvlan 11\n name VOICE\nexit\ninterface g0/1\n switchport mode access\n switchport access vlan 10\n switchport voice vlan 11\ninterface g0/2\n switchport mode access\n switchport access vlan 20\nend\nshow vlan brief\nshow interfaces g0/1 switchport\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-vlan' } },
    summary: ['VLAN = broadcast domain = (usually) one subnet.', 'Access port: one data VLAN untagged (+ one tagged voice VLAN).', 'VLAN 1 default; 1002–1005 reserved; 1006–4094 extended.', 'Deleted VLAN → ports inactive.', 'Verify: show vlan brief, show interfaces X switchport.'],
    cards: [['Command to make a port an access port in VLAN 10', '«switchport mode access» + «switchport access vlan 10».'], ['How does a phone learn the voice VLAN?', 'Via CDP (or LLDP-MED).'], ['Do trunk ports appear in show vlan brief?', 'No.']],
    refs: [BLUEPRINT, 'IEEE 802.1Q'],
  },
  {
    id: 'd2-trunks', domain: '2', title: '802.1Q trunks, native VLAN, allowed VLANs and DTP', objectives: ['2.1'], scope: 'exam', minutes: 45,
    learn: ['Explain 802.1Q tagging and the tag fields', 'Configure static trunks, allowed VLAN lists and native VLAN', 'Understand DTP modes and why to disable negotiation', 'Troubleshoot trunks that do not form or do not carry a VLAN'],
    intuition: `
      A trunk is a motorway between two buildings carrying cars from many companies. Each car gets a **coloured sticker** (the VLAN tag) at the on-ramp so the other building knows which company it belongs to. One company (the **native VLAN**) is allowed to drive without a sticker — both buildings must agree which company that is.
    `,
    technical: `
      ### 802.1Q tag (4 bytes, inserted after the source MAC)
      | Field | Bits | Meaning |
      |---|---|---|
      | TPID | 16 | 0x8100 — "a tag follows" |
      | PCP (CoS) | 3 | priority 0–7 (voice usually 5) |
      | DEI | 1 | drop eligible |
      | **VID** | 12 | VLAN ID 0–4095 (1–4094 usable) |
      Because the frame changed, the FCS is recalculated. Cisco's older ISL encapsulation is obsolete (not supported on modern switches).

      ### Native VLAN
      - Frames in the native VLAN are sent **untagged** on the trunk; untagged frames received are placed in the native VLAN.
      - Default native VLAN = **1**. It **must match** on both ends, otherwise traffic leaks between VLANs and CDP logs **NATIVE_VLAN_MISMATCH** (STP may also block it as inconsistent).
      - Security best practice: set the native VLAN to an **unused VLAN** and don't use it for users (mitigates **double-tagging VLAN hopping**). Optionally «vlan dot1q tag native» to tag everything.

      ### Allowed VLANs
      By default a trunk allows **1–4094**. Restrict it to only the VLANs needed («switchport trunk allowed vlan 10,20,30»). Use «add»/«remove»/«except» to modify — typing the list without «add» **replaces** it (a classic outage!). A VLAN crosses a trunk only if it is (1) allowed, (2) **exists and is active** on the switch, and (3) not blocked by STP / pruned.

      ### DTP (Dynamic Trunking Protocol, Cisco)
      | Mode | Sends DTP? | Trunks with |
      |---|---|---|
      | «switchport mode trunk» | yes | trunk, desirable, auto (and forms a trunk regardless) |
      | «switchport mode dynamic desirable» | actively asks | trunk, desirable, auto |
      | «switchport mode dynamic auto» | passive | trunk, desirable — **auto + auto = access** |
      | «switchport mode access» | no trunking | never |
      | «switchport nonegotiate» | disables DTP frames | use with mode trunk/access |
      Default mode on many Catalyst switches: **dynamic auto** (older models: dynamic desirable). Best practice: hard-code «switchport mode trunk» + «switchport nonegotiate» on trunks, «switchport mode access» on edge ports.

      ### Encapsulation on multilayer switches
      Some Catalyst models (e.g. older 3560/3750, and simulator "L3 switch") support both ISL and 802.1Q, so you must set «switchport trunk encapsulation dot1q» **before** «switchport mode trunk» — otherwise IOS rejects the command. Switches that only support 802.1Q (2960, 9200/9300) have no encapsulation command.
    `,
    visual: { sim: 'vlan-trunk', caption: 'Watch tags being added and removed on the trunk ("Same VLAN" scenario) and what a native VLAN mismatch does.' },
    realWorld: `
      Every uplink from an access switch to the distribution layer, every link to a router-on-a-stick, to a WLC in local mode, or to a hypervisor host is a trunk. Engineers prune trunks to the VLANs that actually exist on that access switch, which limits the reach of broadcast storms and STP topology changes.
    `,
    packet: `
      PC-A (VLAN 10) sends an untagged frame. SW1 inserts 0x8100 + VID 10 before sending on the trunk; SW2 reads the VID, removes the tag and forwards only to VLAN 10 ports. A native-VLAN frame crosses untagged; if SW2 has a different native VLAN, the frame silently lands in the wrong VLAN.
    `,
    config: `
      ~~~ios
      SW1(config)# interface g0/24
      SW1(config-if)# description Uplink to SW2
      SW1(config-if)# switchport trunk encapsulation dot1q   ! only on switches that also support ISL
      SW1(config-if)# switchport mode trunk
      SW1(config-if)# switchport nonegotiate                 ! stop sending DTP
      SW1(config-if)# switchport trunk native vlan 999
      SW1(config-if)# switchport trunk allowed vlan 10,20,30,999
      SW1(config-if)# switchport trunk allowed vlan add 40   ! add without replacing
      SW1(config-if)# switchport trunk allowed vlan remove 30
      ~~~
      Undo: «no switchport trunk allowed vlan» (back to all), «no switchport trunk native vlan» (back to 1), «switchport mode access» (no longer a trunk).
    `,
    verify: `
      ~~~ios
      SW1# show interfaces trunk
      Port        Mode             Encapsulation  Status        Native vlan
      Gi0/24      on               802.1q         trunking      999

      Port        Vlans allowed on trunk
      Gi0/24      10,20,40,999

      Port        Vlans allowed and active in management domain
      Gi0/24      10,20,999

      Port        Vlans in spanning tree forwarding state and not pruned
      Gi0/24      10,20,999
      ~~~
      In this output VLAN 40 is allowed but **not active** — it has not been created on SW1. Also check «show interfaces g0/24 switchport» (Administrative/Operational Mode, Negotiation of Trunking).
    `,
    troubleshoot: `
      | Symptom | Cause | Fix |
      |---|---|---|
      | Trunk not forming | dynamic auto on both ends; one side access; encapsulation not set on multilayer switch | «switchport mode trunk» on at least one side (both, best) |
      | VLAN 20 not crossing | not in allowed list; VLAN not created on one switch; STP blocking | «allowed vlan add 20», create VLAN 20 |
      | CDP native VLAN mismatch log | native VLANs differ | set the same native VLAN on both |
      | All VLANs except one lost after a change | someone typed «allowed vlan 30» without «add» | re-enter the complete list |
    `,
    traps: [
      'Two **dynamic auto** ports **do not** form a trunk.',
      '«switchport trunk allowed vlan X» **replaces** the list; use «add».',
      'The native VLAN is **untagged** and must match on both ends.',
      'A VLAN must be **created** on the switch to be "allowed and active" on a trunk.',
      '802.1Q tag = 4 bytes, 12-bit VID; ISL is obsolete.',
    ],
    quiz: [
      q('dtr1', '2.1', 'SW1 Gi0/1 and SW2 Gi0/1 are both in the default "dynamic auto" mode. What is the result?', [['A trunk forms', 'Auto waits for the other side to ask; neither asks.'], ['The link operates as an access link', 'Correct.'], ['The ports err-disable', 'No.'], ['An EtherChannel forms', 'Unrelated.']], 1),
      q('dtr2', '2.1', 'A trunk allows VLANs 10,20,30. An engineer types «switchport trunk allowed vlan 40». What is now allowed?', [['10,20,30,40', 'Only with the "add" keyword.'], ['40 only', 'The command replaced the list.'], ['10,20,30', 'The command changed the list.'], ['All VLANs', 'No.']], 1),
      q('dtr3', '2.1', 'In «show interfaces trunk», VLAN 50 appears under "allowed on trunk" but not under "allowed and active in management domain". Why?', [['STP is blocking VLAN 50', 'That would show in the last section (forwarding state).'], ['VLAN 50 does not exist on this switch', 'Correct — create it.'], ['The native VLAN is 50', 'The native VLAN is shown separately.'], ['DTP is disabled', 'Unrelated.']], 1),
      q('dtr4', '2.1', 'How is the native VLAN carried on an 802.1Q trunk?', [['Tagged with VID 1', 'Native VLAN frames are untagged by default, whatever its number.'], ['Untagged', 'Correct.'], ['Double-tagged', 'That is an attack technique.'], ['Encapsulated in ISL', 'ISL is obsolete and unrelated.']], 1),
    ],
    drag: [match('dtrd1', '2.1', 'Match the DTP combination to the result.', [['trunk + dynamic auto', 'Trunk'], ['dynamic desirable + dynamic auto', 'Trunk'], ['dynamic auto + dynamic auto', 'Access'], ['access + dynamic desirable', 'Access'], ['trunk + access', 'Mismatch — not a working trunk']], 'At least one side must be trunk or desirable for negotiation to produce a trunk; access never trunks.')],
    lab: { task: 'Terminal Lab "Trunk configuration": make Gi0/24 a static 802.1Q trunk with DTP disabled, native VLAN 999, allowing VLANs 10, 20 and 999, then add VLAN 30 without removing the others.', solution: '~~~ios\nconfigure terminal\nvlan 10,20,30,999\nexit\ninterface g0/24\n switchport mode trunk\n switchport nonegotiate\n switchport trunk native vlan 999\n switchport trunk allowed vlan 10,20,999\n switchport trunk allowed vlan add 30\nend\nshow interfaces trunk\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-trunk' } },
    summary: ['802.1Q inserts a 4-byte tag (TPID 0x8100, PCP, DEI, 12-bit VID).', 'Native VLAN untagged; must match; use an unused VLAN.', 'Prune with allowed vlan; use add/remove.', 'Hard-code mode trunk + nonegotiate; auto+auto = no trunk.', 'Verify: show interfaces trunk.'],
    cards: [['TPID value of 802.1Q', '0x8100.'], ['Default native VLAN', 'VLAN 1.'], ['Result of dynamic auto + dynamic auto', 'Access link (no trunk).'], ['Add VLAN 30 to a trunk without replacing the list', '«switchport trunk allowed vlan add 30».']],
    refs: [BLUEPRINT, 'IEEE 802.1Q-2022 Bridges and Bridged Networks'],
  },
  {
    id: 'd2-intervlan', domain: '2', title: 'Inter-VLAN routing: router-on-a-stick, SVIs and routed ports', objectives: ['2.1'], scope: 'exam', minutes: 45,
    learn: ['Configure router-on-a-stick with dot1Q sub-interfaces', 'Configure SVIs and ip routing on a Layer 3 switch', 'Configure Layer 3 routed ports (no switchport)', 'Know the conditions for an SVI to be up/up', 'Choose the right design for switch-to-router and switch-to-switch links'],
    intuition: `
      VLANs are separate rooms with no doors between them. Inter-VLAN routing adds a **corridor** with a guard (the router or Layer 3 switch) who reads the destination address and walks the packet into the right room. The guard has one door per room — a sub-interface, an SVI, or a routed port — each with that room's gateway address.
    `,
    technical: `
      ### Option 1: Router-on-a-stick (ROAS)
      - One router physical interface connects to a switch **trunk**.
      - The router interface is split into **sub-interfaces**, one per VLAN: «interface g0/0.10» + «encapsulation dot1Q 10» + gateway IP.
      - The native VLAN, if routed, uses «encapsulation dot1Q 999 native» (or the IP on the physical interface).
      - Simple and cheap, but all inter-VLAN traffic crosses one link twice (hairpin) and is routed in the router's CPU/QFP.

      ### Option 2: Layer 3 switch with SVIs
      - «ip routing» enables routing (off by default on many switches).
      - An **SVI** («interface vlan 10») is a virtual routed interface for a VLAN; its IP is the gateway for that VLAN.
      - Hardware routing at wire speed; the standard campus design.
      - **SVI up/up conditions**: the VLAN **exists** and is active, the SVI is **not shut down** («no shutdown» needed — new SVIs are shut), and **at least one** access or trunk port in that VLAN is **up and in STP forwarding** (autostate).

      ### Option 3: Layer 3 routed ports
      - «no switchport» converts a switch port into a router-style interface with an IP address — no VLAN, no STP on that port.
      - Used for **switch-to-router** and **switch-to-switch** Layer 3 links (e.g. distribution to core, access to distribution in routed-access designs), often with /30 or /31.
      - Layer 3 EtherChannel combines routed ports into a routed Port-channel (next lesson).

      ### Objective 2.1.a: Layer 2 vs Layer 3 physical interfaces
      | | L2 switchport | L3 routed port |
      |---|---|---|
      | Command | default («switchport») | «no switchport» |
      | Carries | VLANs (access/trunk) | IP directly |
      | STP | participates | no STP |
      | IP address | no (use an SVI) | yes |
    `,
    visual: { sim: 'vlan-trunk', caption: 'Select "Inter-VLAN routing (ROAS)" to watch the frame go up the trunk tagged 10 and come back tagged 20.' },
    realWorld: `
      Small branches use ROAS on the branch router. Campuses use a pair of Layer 3 distribution switches with SVIs (plus HSRP/VRRP for gateway redundancy), and routed point-to-point links (or L3 port-channels) toward the core. Firewalls sometimes act as the inter-VLAN router for strict segmentation.
    `,
    packet: `
      With ROAS: PC-A → access port (untagged) → trunk tagged 10 → router G0/0.10 → routing lookup → G0/0.20 → back to the switch tagged 20 → PC-D. The router rewrites MACs and decrements TTL. With an L3 switch the same lookup happens inside the switch ASIC with no hairpin.
    `,
    config: `
      Router-on-a-stick:
      ~~~ios
      ! switch side
      SW1(config)# interface g0/1
      SW1(config-if)# switchport mode trunk
      SW1(config-if)# switchport trunk allowed vlan 10,20,999
      ! router side
      R1(config)# interface g0/0
      R1(config-if)# no shutdown                         ! the physical interface must be up
      R1(config-if)# interface g0/0.10
      R1(config-subif)# encapsulation dot1Q 10
      R1(config-subif)# ip address 192.168.10.1 255.255.255.0
      R1(config-subif)# interface g0/0.20
      R1(config-subif)# encapsulation dot1Q 20
      R1(config-subif)# ip address 192.168.20.1 255.255.255.0
      R1(config-subif)# interface g0/0.999
      R1(config-subif)# encapsulation dot1Q 999 native
      ~~~
      Layer 3 switch with SVIs and a routed uplink:
      ~~~ios
      DSW1(config)# ip routing
      DSW1(config)# vlan 10
      DSW1(config-vlan)# vlan 20
      DSW1(config-vlan)# exit
      DSW1(config)# interface vlan 10
      DSW1(config-if)# ip address 192.168.10.1 255.255.255.0
      DSW1(config-if)# no shutdown
      DSW1(config-if)# interface vlan 20
      DSW1(config-if)# ip address 192.168.20.1 255.255.255.0
      DSW1(config-if)# no shutdown
      DSW1(config-if)# interface g1/0/48
      DSW1(config-if)# no switchport                      ! routed port to the core router
      DSW1(config-if)# ip address 10.0.0.1 255.255.255.252
      DSW1(config-if)# exit
      DSW1(config)# ip route 0.0.0.0 0.0.0.0 10.0.0.2
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show ip interface brief
      GigabitEthernet0/0      unassigned      YES unset  up       up
      GigabitEthernet0/0.10   192.168.10.1    YES manual up       up
      GigabitEthernet0/0.20   192.168.20.1    YES manual up       up
      R1# show vlans                      ! router: sub-interfaces per VLAN and counters
      DSW1# show ip route connected
      DSW1# show interfaces vlan 10
      DSW1# show interfaces g1/0/48 switchport     ! "Switchport: Disabled" for routed ports
      ~~~
    `,
    troubleshoot: `
      | Symptom | Cause |
      |---|---|
      | Sub-interfaces down | physical interface shut |
      | Hosts in VLAN 20 cannot reach their gateway (ROAS) | wrong VLAN number in «encapsulation dot1Q», VLAN not allowed on switch trunk, switch port not a trunk |
      | SVI is up/down | no active port in that VLAN, VLAN not created, ports err-disabled |
      | SVI administratively down | missing «no shutdown» |
      | L3 switch doesn't route between VLANs | «ip routing» missing |
      | Hosts can reach gateway but not other VLAN | hosts' default gateway wrong; ACLs |
    `,
    traps: [
      'ROAS requires the switch port to be a **trunk** and the router sub-interface to have the matching **encapsulation dot1Q** VLAN.',
      'New SVIs are **shut down**; SVIs need an **active port** in the VLAN to be up/up.',
      'A Layer 3 switch needs «ip routing» to route.',
      '«no switchport» makes a routed port (no VLAN, no STP).',
    ],
    quiz: [
      q('div1', '2.1', 'Interface Vlan30 on a Layer 3 switch shows "up, line protocol is down". What is the most likely cause?', [['ip routing is disabled', 'That does not affect SVI status.'], ['No port assigned to VLAN 30 is up', 'Autostate: an SVI needs at least one up port in the VLAN.'], ['The SVI is shut down', 'That would show administratively down.'], ['The SVI has no IP address', 'Status is independent of the IP.']], 1),
      q('div2', '2.1', 'Which command associates a router sub-interface with VLAN 20?', [['switchport access vlan 20', 'Switch command.'], ['encapsulation dot1Q 20', 'Correct.'], ['vlan 20', 'Creates a VLAN on a switch.'], ['ip vlan 20', 'Not a command.']], 1),
      q('div3', '2.1', 'Which design routes between VLANs in hardware without a hairpin over a single link?', [['Router-on-a-stick', 'Hairpins over one trunk.'], ['Layer 3 switch with SVIs', 'Correct.'], ['Access ports on a Layer 2 switch', 'No routing at all.'], ['Native VLAN', 'Not a routing design.']], 1),
      q('div4', '2.1', 'What does «no switchport» do on a Catalyst Layer 3 switch port?', [['Shuts down the port', 'It changes the port type, not the state.'], ['Converts it to a routed interface that can hold an IP address', 'Correct.'], ['Makes it a trunk', 'No.'], ['Removes it from all VLANs and makes it a SPAN port', 'No.']], 1),
    ],
    drag: [match('divd1', '2.1', 'Match each command to what it creates.', [['interface g0/0.10 + encapsulation dot1Q 10', 'Router sub-interface for VLAN 10'], ['interface vlan 10', 'Switch virtual interface (SVI)'], ['no switchport', 'Layer 3 routed port'], ['ip routing', 'Enables routing on a Layer 3 switch'], ['encapsulation dot1Q 999 native', 'Native VLAN sub-interface']], 'Three ways to put a gateway in a VLAN: sub-interface, SVI, routed port (for point-to-point links).')],
    lab: { task: 'Terminal Lab "Router-on-a-stick": configure R1 G0/0 sub-interfaces .10 (192.168.10.1/24) and .20 (192.168.20.1/24), then the "SVIs on a Layer 3 switch" challenge.', solution: '~~~ios\ninterface g0/0\n no shutdown\ninterface g0/0.10\n encapsulation dot1Q 10\n ip address 192.168.10.1 255.255.255.0\ninterface g0/0.20\n encapsulation dot1Q 20\n ip address 192.168.20.1 255.255.255.0\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-roas' } },
    summary: ['ROAS: trunk to router, sub-interfaces with encapsulation dot1Q.', 'L3 switch: ip routing + SVIs (no shutdown, active VLAN port needed).', 'Routed ports: no switchport + IP, for L3 links.', 'Hosts use the sub-interface/SVI IP as default gateway.'],
    cards: [['Command to enable routing on a Catalyst L3 switch', '«ip routing».'], ['SVI up/up requirements', 'VLAN exists, SVI no shutdown, at least one up/forwarding port in the VLAN.'], ['ROAS native VLAN sub-interface', '«encapsulation dot1Q <vlan> native».']],
    refs: [BLUEPRINT, 'IEEE 802.1Q'],
  },
  {
    id: 'd2-etherchannel', domain: '2', title: 'EtherChannel: LACP, static bundles, Layer 2 and Layer 3 port-channels', objectives: ['2.1', '2.2'], scope: 'exam', minutes: 45,
    learn: ['Explain why EtherChannel is needed with STP', 'Compare LACP, PAgP and static (on) modes', 'Configure Layer 2 and Layer 3 port-channels', 'Know the member consistency requirements', 'Verify and troubleshoot bundles'],
    intuition: `
      Four parallel garden hoses between two tanks: if the system treats them as four separate pipes, the loop-prevention logic (STP) closes three valves. EtherChannel ties them into **one thick hose** — STP sees one link, all four carry water, and if one hose bursts the others keep flowing.
    `,
    technical: `
      ### What EtherChannel provides
      - Bundles **up to 8 active** physical links (same speed/duplex) into one logical **Port-channel** interface. (LACP can have up to 16 configured, 8 active + 8 hot-standby.)
      - **Bandwidth** aggregation, **redundancy** (member failure = no STP reconvergence) and a single STP/routing adjacency.
      - Load is distributed **per flow** using a hash (src/dst MAC, IP or ports — «port-channel load-balance»). One flow never exceeds one member's speed.

      ### Negotiation modes
      | Protocol | Modes | Forms a bundle with |
      |---|---|---|
      | **LACP** (IEEE 802.3ad / 802.1AX) | **active** (initiates), **passive** (responds) | active–active, active–passive (**not** passive–passive) |
      | **PAgP** (Cisco) | **desirable**, **auto** | desirable–desirable, desirable–auto (not auto–auto) |
      | **Static** | **on** | on–on only (no negotiation, no checks) |
      Mixing families (on with active, LACP with PAgP) does **not** work. LACP is the open standard and the one emphasised on the v2.0 blueprint.

      ### Consistency requirements (members must match)
      Speed, duplex, switchport mode (access/trunk), access VLAN, native VLAN, allowed VLAN list, STP settings, and for L3 all members must be routed ports. Mismatched ports are **suspended** (s) or **stand-alone** (I).

      ### Layer 2 vs Layer 3 port-channels
      - **Layer 2**: members are switchports; the Port-channel is an access or trunk interface. Configure VLAN/trunk settings on the Port-channel (they are copied to members).
      - **Layer 3**: members are routed ports («no switchport»); the IP address goes on the **Port-channel** interface.
      - Edge use (objective 2.2): bundles toward servers/hypervisors, and **LAG** toward a WLC (the Catalyst 9800 supports LACP; older AireOS WLCs used static LAG = mode on).
    `,
    visual: { sim: 'etherchannel', caption: 'Watch LACP negotiate, flows hash onto member links, a member fail, and what STP does without EtherChannel.' },
    realWorld: `
      Access switch uplinks use 2×10G LACP bundles to each distribution switch (or one bundle to a StackWise Virtual / vPC pair — multi-chassis EtherChannel). Servers and hypervisors use LACP NIC teams. Routed core links use L3 port-channels.
    `,
    packet: `
      LACPDUs are sent to the Slow Protocols multicast MAC 0180.C200.0002 every 30 seconds (slow) or 1 second (fast). Once bundled, a user frame enters the Port-channel and the hash selects one member; all frames of that flow follow it, so ordering is preserved.
    `,
    config: `
      Layer 2 LACP trunk bundle:
      ~~~ios
      SW1(config)# interface range g0/1 - 2
      SW1(config-if-range)# channel-group 1 mode active      ! creates Port-channel1
      SW1(config-if-range)# exit
      SW1(config)# interface port-channel 1
      SW1(config-if)# switchport mode trunk
      SW1(config-if)# switchport trunk allowed vlan 10,20,999
      SW1(config-if)# switchport trunk native vlan 999
      ~~~
      SW2: identical, with «mode active» or «mode passive».
      Layer 3 bundle:
      ~~~ios
      DSW1(config)# interface range g1/0/47 - 48
      DSW1(config-if-range)# no switchport
      DSW1(config-if-range)# channel-group 2 mode active
      DSW1(config-if-range)# exit
      DSW1(config)# interface port-channel 2
      DSW1(config-if)# ip address 10.0.0.1 255.255.255.252
      ~~~
      Optional:
      ~~~ios
      SW1(config)# port-channel load-balance src-dst-ip
      SW1(config-if)# lacp rate fast
      ~~~
      Undo: «no channel-group 1» on members; «no interface port-channel 1».
    `,
    verify: `
      ~~~ios
      SW1# show etherchannel summary
      Flags:  D - down        P - bundled in port-channel
              I - stand-alone s - suspended
              R - Layer3      S - Layer2
              U - in use
      Group  Port-channel  Protocol    Ports
      ------+-------------+-----------+-----------------------------------------------
      1      Po1(SU)         LACP      Gi0/1(P)    Gi0/2(P)
      2      Po2(RU)         LACP      Gi1/0/47(P) Gi1/0/48(P)
      SW1# show etherchannel port-channel
      SW1# show lacp neighbor
      SW1# show etherchannel load-balance
      SW1# show interfaces port-channel 1
      ~~~
      **SU** = Layer 2 in use; **RU** = Layer 3 in use; **SD** = down. Member **P** = bundled.
    `,
    troubleshoot: `
      | Output | Meaning | Common cause |
      |---|---|---|
      | Po1(SD), members (I) | bundle not formed | passive–passive; on vs active; LACP vs PAgP |
      | member (s) suspended | mismatch | different VLAN/trunk/native settings, speed |
      | member (D) | link down | cable/port |
      | «%EC-5-CANNOT_BUNDLE2» / «%PM-4-ERR_DISABLE: channel-misconfig» | config mismatch or one side on, other side not | make both sides consistent |
      Always configure L2 settings on the Port-channel, not separately on members.
    `,
    traps: [
      'LACP: **active/passive**; PAgP: **desirable/auto**; static: **on**. Passive–passive and auto–auto do not form.',
      '«on» does not negotiate — it only works with «on».',
      'The IP address of a Layer 3 EtherChannel goes on the **Port-channel**, not the members.',
      'Load balancing is **per flow**, not per packet.',
      'Max **8 active** members.',
    ],
    quiz: [
      q('dec1', '2.1', 'SW1 ports are «channel-group 1 mode passive»; SW2 ports are «mode passive». What happens?', [['LACP bundle forms', 'Passive only responds; nobody initiates.'], ['No bundle forms', 'Correct.'], ['PAgP bundle forms', 'Passive is an LACP mode.'], ['A static bundle forms', 'Static requires mode on.']], 1),
      q('dec2', '2.1', 'Which «show etherchannel summary» flag indicates a member port is bundled?', [['I', 'Stand-alone.'], ['s', 'Suspended.'], ['P', 'Bundled in port-channel.'], ['D', 'Down.']], 2),
      q('dec3', '2.1', 'Where is the IP address configured for a Layer 3 EtherChannel?', [['On each member interface', 'Members are routed ports without IPs.'], ['On the Port-channel interface', 'Correct.'], ['On an SVI', 'That is for VLAN routing.'], ['On the first member only', 'No.']], 1),
      q('dec4', '2.1', 'Which mode pair forms an EtherChannel?', [['on / active', 'Static and LACP do not mix.'], ['auto / passive', 'PAgP and LACP do not mix.'], ['active / passive', 'Correct.'], ['desirable / active', 'PAgP and LACP do not mix.']], 2),
    ],
    drag: [match('decd1', '2.1', 'Match the mode combination to the result.', [['active + active', 'LACP bundle'], ['active + passive', 'LACP bundle'], ['passive + passive', 'No bundle'], ['on + on', 'Static bundle'], ['on + active', 'No bundle'], ['desirable + auto', 'PAgP bundle']], 'One side must initiate (active/desirable) unless both are on.')],
    lab: { task: 'Terminal Lab "EtherChannel (LACP)": bundle Gi0/1–Gi0/2 into Port-channel 1 using LACP active, make Po1 a trunk allowing VLANs 10 and 20, and verify the bundle shows SU with members P.', solution: '~~~ios\nconfigure terminal\nvlan 10,20\nexit\ninterface range g0/1 - 2\n channel-group 1 mode active\nexit\ninterface port-channel 1\n switchport mode trunk\n switchport trunk allowed vlan 10,20\nend\nshow etherchannel summary\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-etherchannel' } },
    summary: ['EtherChannel = up to 8 active links as one logical link; STP sees one.', 'LACP active/passive; PAgP desirable/auto; static on.', 'Members must match speed, duplex, mode, VLANs.', 'L2 Po carries VLANs; L3 Po has the IP.', 'Verify show etherchannel summary (SU/RU, P).'],
    cards: [['LACP modes', 'Active and passive.'], ['Max active links in an EtherChannel', '8.'], ['Flag for a Layer 3 port-channel in use', 'RU.'], ['Does on + active form a bundle?', 'No.']],
    refs: [BLUEPRINT, 'IEEE 802.1AX Link Aggregation (formerly 802.3ad)'],
  },
  {
    id: 'd2-edge', domain: '2', title: 'Edge host port attributes: PoE, APs, phones, virtual hosts and appliances', objectives: ['2.2'], scope: 'exam', minutes: 40,
    learn: ['Configure access ports for desktops, printers and IoT', 'Configure ports for standalone vs controller-based APs', 'Configure ports for IP phones (voice VLAN, PoE)', 'Configure ports for virtualised hosts and network appliances', 'Explain PoE standards, power classes and verification'],
    intuition: `
      Every type of device plugged into the access layer wants something slightly different: a PC wants one VLAN; a phone wants power and a voice VLAN; a lightweight AP wants power and one VLAN to reach its controller; an autonomous AP or a hypervisor wants a trunk with many VLANs. Configuring the edge correctly is mostly about matching the port to the device.
    `,
    technical: `
      ### Power over Ethernet
      | Standard | Name | Power at switch (PSE) | Power at device (PD) |
      |---|---|---|---|
      | 802.3af | PoE (Type 1) | 15.4 W | 12.95 W |
      | 802.3at | PoE+ (Type 2) | 30 W | 25.5 W |
      | 802.3bt | PoE++ Type 3 | 60 W | 51 W |
      | 802.3bt | PoE++ Type 4 | 90–100 W | 71 W |
      | Cisco UPOE / UPOE+ | | 60 W / 90 W | |
      - The switch (**PSE**) detects a compliant **PD** by a signature resistance, classifies its power class, then supplies power. **CDP/LLDP** can negotiate finer power levels.
      - Total power is limited by the switch's **PoE budget** (power supplies).
      - Uses: IP phones, APs (Wi-Fi 6/6E/7 APs often need PoE+ or UPOE for all radios), cameras, IoT sensors, badge readers, thin clients, lighting.

      ### Port profiles (objective 2.2)
      | Device | Port type | Key settings |
      |---|---|---|
      | **Desktop / printer / IoT** | access | one data VLAN; PortFast + BPDU Guard; port security; PoE for IoT if needed |
      | **IP phone** (+ PC behind it) | access | data VLAN + **voice VLAN**; PoE; PortFast; QoS trust (CDP-based) |
      | **Controller-based (lightweight) AP** in **local mode** | **access** | one VLAN (AP management); CAPWAP tunnels carry client traffic to the WLC; PoE |
      | **Controller-based AP in FlexConnect mode** | **trunk** | client VLANs switched locally at the branch |
      | **Autonomous (standalone) AP** | **trunk** | each SSID maps to a VLAN; native VLAN for management |
      | **Virtualised host** | **trunk**, often **LACP** | allowed VM VLANs; «spanning-tree portfast trunk» |
      | **Network appliance** (firewall, load balancer, WLC) | trunk or L3; often **LACP/LAG** | as the appliance requires |

      ### IoT considerations
      IoT devices are often numerous and insecure; place them in dedicated VLANs with ACLs, use port security or 802.1X/MAB, and budget PoE.
    `,
    visual: { md: '~~~text\n                ┌────────────── Access switch ──────────────┐\n  PC ───────────┤ Gi1/0/1  access VLAN 10, PortFast, BPDUguard\n  Phone─PC ─────┤ Gi1/0/2  access VLAN 10 + voice VLAN 11, PoE\n  LW AP (local)─┤ Gi1/0/3  access VLAN 30 (AP mgmt), PoE+  ──CAPWAP──▶ WLC\n  Autonomous AP─┤ Gi1/0/4  trunk 10,20,30, native 30, PoE+\n  ESXi host ════┤ Gi1/0/5-6 LACP Po5 trunk 10,20,40, portfast trunk\n  Camera ───────┤ Gi1/0/7  access VLAN 50 (IoT), PoE\n                └───────────────────────────────────────────┘\n~~~', caption: 'Typical edge port profiles.' },
    realWorld: `
      Companies define standard **port templates** (or use Catalyst Center / Meraki dashboards) per device type, and use **802.1X/MAB with ISE** to assign VLANs dynamically so the port configuration follows whatever is plugged in. PoE budget planning is part of every AP refresh.
    `,
    packet: `
      A lightweight AP in local mode sends client data inside **CAPWAP** tunnels (UDP 5246 control, 5247 data) to the WLC over its single access VLAN, so the switch port only needs that VLAN. An autonomous AP bridges each SSID into its own VLAN, so frames arrive on the switch tagged → trunk required.
    `,
    config: `
      ~~~ios
      ! Desktop
      SW1(config)# interface g1/0/1
      SW1(config-if)# switchport mode access
      SW1(config-if)# switchport access vlan 10
      SW1(config-if)# spanning-tree portfast
      SW1(config-if)# spanning-tree bpduguard enable
      ! IP phone with PC
      SW1(config)# interface g1/0/2
      SW1(config-if)# switchport mode access
      SW1(config-if)# switchport access vlan 10
      SW1(config-if)# switchport voice vlan 11
      SW1(config-if)# power inline auto                 ! default on PoE ports
      SW1(config-if)# spanning-tree portfast
      ! Lightweight AP (local mode)
      SW1(config)# interface g1/0/3
      SW1(config-if)# switchport mode access
      SW1(config-if)# switchport access vlan 30
      ! Autonomous AP or FlexConnect AP
      SW1(config)# interface g1/0/4
      SW1(config-if)# switchport mode trunk
      SW1(config-if)# switchport trunk native vlan 30
      SW1(config-if)# switchport trunk allowed vlan 10,20,30
      ! Disable PoE on a port / cap power
      SW1(config-if)# power inline never
      SW1(config-if)# power inline static max 30000     ! milliwatts
      ~~~
    `,
    verify: `
      ~~~ios
      SW1# show power inline
      Available:740.0(w)  Used:95.4(w)  Remaining:644.6(w)
      Interface Admin  Oper       Power   Device              Class Max
      --------- ------ ---------- ------- ------------------- ----- ----
      Gi1/0/2   auto   on         6.3     IP Phone 8845       2     30.0
      Gi1/0/3   auto   on         25.5    C9120AXI-B          4     30.0
      Gi1/0/7   auto   on         12.9    Ieee PD             3     30.0
      SW1# show power inline g1/0/3 detail
      SW1# show interfaces g1/0/2 switchport
      SW1# show cdp neighbors g1/0/2 detail
      ~~~
    `,
    troubleshoot: `
      - AP boots in a loop or radios disabled → insufficient PoE class (needs PoE+/UPOE) or budget exhausted.
      - Phone powered but no dial tone → wrong voice VLAN, CDP/LLDP disabled, DHCP option 150 missing.
      - PC behind the phone fine, phone not → voice VLAN missing/not allowed.
      - Lightweight AP not joining the WLC → AP VLAN cannot reach WLC (DHCP option 43, DNS CISCO-CAPWAP-CONTROLLER), not a port problem if link is up.
      - VMs unreachable → missing VLAN in trunk allowed list.
    `,
    traps: [
      '802.3af = **15.4 W**, 802.3at (PoE+) = **30 W**, 802.3bt = 60/90 W at the switch.',
      'Lightweight AP in **local mode** → **access** port; **autonomous** AP or **FlexConnect** → **trunk**.',
      'IP phones: data VLAN untagged + voice VLAN tagged on an access port.',
      'Virtualised hosts → trunk (often LACP) with «spanning-tree portfast trunk».',
    ],
    quiz: [
      q('ded1', '2.2', 'A lightweight AP in local mode connects to a switch. How should the switch port be configured?', [['Trunk with all client VLANs', 'In local mode, client traffic is tunnelled to the WLC in CAPWAP.'], ['Access port in the AP management VLAN', 'Correct.'], ['Routed port', 'APs need a Layer 2 VLAN with DHCP.'], ['Voice VLAN port', 'Voice VLAN is for phones.']], 1),
      q('ded2', '2.2', 'What is the maximum power a PSE provides per port with IEEE 802.3at (PoE+)?', [['15.4 W', '802.3af.'], ['30 W', 'Correct.'], ['60 W', '802.3bt Type 3 / UPOE.'], ['90 W', '802.3bt Type 4.']], 1),
      q('ded3', '2.2', 'An autonomous AP serves three SSIDs mapped to VLANs 10, 20 and 30. What switch port configuration is required?', [['Access VLAN 10', 'Only one VLAN would reach the AP.'], ['802.1Q trunk carrying VLANs 10, 20, 30', 'Correct.'], ['Access port with voice VLAN 20', 'Only two VLANs and the wrong design.'], ['Routed port', 'No.']], 1),
    ],
    drag: [match('dedd1', '2.2', 'Match the edge device to the correct port configuration.', [['Desktop PC', 'Access port, one data VLAN, PortFast'], ['IP phone with PC', 'Access + voice VLAN, PoE'], ['Lightweight AP (local mode)', 'Access port in AP VLAN, PoE+'], ['Autonomous AP', 'Trunk with SSID VLANs'], ['Hypervisor host', 'Trunk, often LACP bundle']], 'Port type follows how many VLANs the device needs.')],
    lab: { task: 'Write the configuration for Gi1/0/10 connecting an IP phone (voice VLAN 110) with a PC (VLAN 100) behind it, PoE enabled, PortFast and BPDU Guard. Then explain what changes if a FlexConnect AP is plugged in instead.', solution: '~~~ios\ninterface g1/0/10\n switchport mode access\n switchport access vlan 100\n switchport voice vlan 110\n power inline auto\n spanning-tree portfast\n spanning-tree bpduguard enable\n~~~\nFor a FlexConnect AP the port must be a trunk (native VLAN = AP management VLAN, allowed = locally switched client VLANs), PoE+ budget may be required, and the voice VLAN is removed.' },
    summary: ['PoE: af 15.4 W, at 30 W, bt 60/90 W; check budget with show power inline.', 'PCs/printers/IoT: access + PortFast + BPDU Guard.', 'Phones: access + voice VLAN + PoE.', 'Local-mode APs: access; autonomous/FlexConnect APs: trunk.', 'Hypervisors/appliances: trunk, often LACP.'],
    cards: [['PoE+ standard and power', 'IEEE 802.3at, 30 W at the PSE.'], ['Port type for a local-mode lightweight AP', 'Access port.'], ['Command to view PoE usage', '«show power inline».']],
    refs: [BLUEPRINT, 'IEEE 802.3af/at/bt (Power over Ethernet)'],
  },
];
