import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const d4b: Lesson[] = [
  {
    id: 'd4-acl-std', domain: '4', title: 'IPv4 ACLs 1: concepts, standard numbered and named ACLs', objectives: ['4.6'], scope: 'exam', minutes: 50,
    learn: ['Explain top-down processing, first match and the implicit deny', 'Use wildcard masks, host and any', 'Configure standard numbered and named ACLs', 'Apply ACLs inbound/outbound and on VTY lines', 'Edit named ACLs with sequence numbers'],
    intuition: `
      An ACL is a bouncer with a list read **top to bottom**. The first line that matches decides: let in or turn away. If nobody on the list matches, the unwritten last rule applies: **"everyone else is turned away"** (implicit deny). Putting "deny everyone" at the top, or forgetting to permit anyone, are the classic mistakes.
    `,
    technical: `
      ### How ACLs work
      - An ordered list of **ACEs** (access control entries), each **permit** or **deny** with match criteria.
      - Processed **top-down**; the **first match** wins, and processing stops.
      - Every ACL ends with an invisible **implicit «deny any»** (for IPv4 ACLs). An ACL with only deny entries blocks everything.
      - Applied to an interface **per direction**: **in** (as packets arrive, before routing) or **out** (as packets leave, after routing). One ACL per interface, per direction, per protocol.
      - Router-generated traffic (e.g. pings from the router itself) is **not** filtered by outbound ACLs on that router.
      - An ACL applied but **not defined** (empty) permits everything on IOS.

      ### Standard vs extended
      | | Standard | Extended |
      |---|---|---|
      | Matches | **Source IP only** | Protocol, source, destination, ports, flags |
      | Numbers | **1–99, 1300–1999** | **100–199, 2000–2699** |
      | Placement guideline | **close to the destination** | **close to the source** |
      Standard ACLs are also used to *select* traffic: NAT, VTY access-class, route filtering, SNMP communities.

      ### Wildcard masks
      0 = must match, 1 = ignore. «192.168.10.0 0.0.0.255» = 192.168.10.0/24. Keywords: «host 10.1.1.5» = «10.1.1.5 0.0.0.0»; «any» = «0.0.0.0 255.255.255.255».

      ### Numbered standard ACL
      ~~~ios
      R1(config)# access-list 10 remark Allow Sales, block one guest host
      R1(config)# access-list 10 deny host 192.168.10.66
      R1(config)# access-list 10 permit 192.168.10.0 0.0.0.255
      R1(config)# access-list 10 deny any log                 ! explicit, to count/log drops
      R1(config)# interface g0/1
      R1(config-if)# ip access-group 10 out
      ~~~
      Order matters: had «permit 192.168.10.0 0.0.0.255» been first, the deny for .66 would never match.

      ### Named standard ACL (preferred)
      ~~~ios
      R1(config)# ip access-list standard SALES-ONLY
      R1(config-std-nacl)# 10 deny host 192.168.10.66
      R1(config-std-nacl)# 20 permit 192.168.10.0 0.0.0.255
      R1(config-std-nacl)# exit
      R1(config)# interface g0/1
      R1(config-if)# ip access-group SALES-ONLY out
      ~~~
      ### Editing
      - Named ACLs (and numbered ACLs edited via «ip access-list standard 10») support **sequence numbers**: insert «15 deny host 192.168.10.70», delete «no 10».
      - In global config, «no access-list 10» deletes the **whole** numbered ACL (even if you typed a specific line).
      - Sequence numbers default to 10, 20, 30…; «ip access-list resequence NAME 10 10» renumbers.

      ### VTY filtering
      «line vty 0 15» + «access-class 10 in» restricts which sources may open Telnet/SSH sessions.
    `,
    visual: { widget: 'wildcard', caption: 'Explore how each prefix maps to a wildcard mask and the matching ACL line.' },
    realWorld: `
      Standard ACLs are mostly used for **management-plane** protection (VTY access-class, SNMP community restrictions) and for **selecting** traffic for NAT and route maps. Traffic filtering between user zones is usually done with extended ACLs or firewalls.
    `,
    packet: `
      Inbound ACL: checked as the packet arrives, before the routing lookup (saves CPU for denied packets). Outbound ACL: checked after routing, as the packet leaves. A denied packet is dropped and, by default, the router sends **ICMP administratively prohibited** (type 3 code 13) unless «no ip unreachables».
    `,
    config: `
      Example policy: only the 10.99.0.0/24 management subnet may SSH to R1; hosts in 192.168.10.0/24 except 192.168.10.66 may reach the server LAN on G0/1.
      ~~~ios
      ip access-list standard MGMT
       permit 10.99.0.0 0.0.0.255
      line vty 0 15
       access-class MGMT in
      !
      ip access-list standard TO-SERVERS
       deny host 192.168.10.66
       permit 192.168.10.0 0.0.0.255
      interface g0/1
       ip access-group TO-SERVERS out        ! standard ACL near the destination
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show access-lists
      Standard IP access list TO-SERVERS
          10 deny   192.168.10.66 (12 matches)
          20 permit 192.168.10.0, wildcard bits 0.0.0.255 (1530 matches)
      R1# show ip interface g0/1 | include access list
        Outgoing access list is TO-SERVERS
        Inbound  access list is not set
      R1# show running-config | section access-list
      R1# clear access-list counters
      ~~~
      Match counters show which lines are being hit — invaluable for troubleshooting.
    `,
    troubleshoot: `
      - Everything blocked after applying an ACL → only deny lines (implicit deny), or wrong order.
      - ACL seems ignored → applied in the wrong **direction** or on the wrong interface; or it filters router-generated traffic (outbound ACLs don't).
      - Host still allowed → a broader permit appears **above** the deny.
      - Wrong wildcard (e.g. 255.255.255.0 instead of 0.0.0.255) → matches unexpected hosts.
      - Lost SSH after applying VTY access-class → your own management IP not permitted.
    `,
    traps: [
      'First match wins; implicit **deny any** at the end.',
      'Standard ACLs match **source only**: numbers **1–99, 1300–1999**; place **near the destination**.',
      'One ACL per interface **per direction** per protocol.',
      '«no access-list 10 …» deletes the **entire** numbered ACL.',
      'Wildcard 0 = match, 1 = ignore; «host» = 0.0.0.0; «any» = 255.255.255.255.',
      '«access-class» for VTY lines; «ip access-group» for interfaces.',
    ],
    quiz: [
      q('das1', '4.6', 'ACL 5: «permit 10.1.1.0 0.0.0.255», «deny host 10.1.1.20». Traffic from 10.1.1.20 arrives. Result?', [['Denied by line 2', 'Line 1 matches first.'], ['Permitted by line 1', 'Correct — first match.'], ['Denied by the implicit deny', 'Line 1 already matched.'], ['ACL is invalid', 'It is valid, just ordered badly.']], 1),
      q('das2', '4.6', 'Which wildcard matches 172.16.32.0/20?', [['0.0.15.255', 'Correct.'], ['0.0.31.255', 'That matches a /19.'], ['255.255.240.0', 'Subnet mask, not wildcard.'], ['0.0.0.255', 'Only a /24.']], 0),
      q('das3', '4.6', 'Where should a standard ACL generally be placed?', [['As close to the source as possible', 'That guideline is for extended ACLs.'], ['As close to the destination as possible', 'Because it matches only the source address, placing it near the source could block traffic to other destinations.'], ['On every interface', 'Unnecessary.'], ['Only on VTY lines', 'Standard ACLs have many uses.']], 1),
      q('das4', '4.6', 'An ACL contains only «deny host 10.1.1.5» and is applied inbound. What happens to other traffic?', [['Permitted', 'The implicit deny blocks it.'], ['Denied by the implicit deny any', 'Correct.'], ['Logged', 'Only with explicit log keyword.'], ['Rate-limited', 'No.']], 1),
    ],
    drag: [match('dasd1', '4.6', 'Match each item to its value.', [['Standard ACL number ranges', '1–99 and 1300–1999'], ['Extended ACL number ranges', '100–199 and 2000–2699'], ['host 10.1.1.1 equals', '10.1.1.1 0.0.0.0'], ['any equals', '0.0.0.0 255.255.255.255'], ['Wildcard for /26', '0.0.0.63']], 'Memorise ranges and keyword equivalents.')],
    lab: { task: 'Terminal Lab "Standard ACLs": create named standard ACL MGMT permitting 10.99.0.0/24, apply it to VTY lines, then create ACL 10 that denies host 192.168.10.66 and permits the rest of 192.168.10.0/24, applied outbound on G0/1.', solution: '~~~ios\nconfigure terminal\nip access-list standard MGMT\n permit 10.99.0.0 0.0.0.255\n exit\nline vty 0 4\n access-class MGMT in\n exit\naccess-list 10 deny host 192.168.10.66\naccess-list 10 permit 192.168.10.0 0.0.0.255\ninterface g0/1\n ip access-group 10 out\nend\nshow access-lists\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-acl' } },
    summary: ['Top-down, first match, implicit deny.', 'Standard: source only, 1–99/1300–1999, near destination.', 'Named ACLs with sequence numbers for editing.', 'Apply with ip access-group in/out; VTY with access-class.', 'Verify with show access-lists counters.'],
    cards: [['Implicit last line of every IPv4 ACL', 'deny any.'], ['Standard ACL placement', 'Close to the destination.'], ['Command to apply ACL 10 outbound', '«ip access-group 10 out».'], ['Restrict SSH sources', '«access-class <ACL> in» on line vty.']],
    refs: [BLUEPRINT, 'Cisco IOS XE Security Configuration Guide: IP Access Lists (cisco.com)'],
  },
  {
    id: 'd4-acl-ext', domain: '4', title: 'IPv4 ACLs 2: extended numbered and named ACLs', objectives: ['4.6'], scope: 'exam', minutes: 50,
    learn: ['Write extended ACEs with protocol, source, destination and ports', 'Use port operators (eq, gt, lt, neq, range) and keywords', 'Place extended ACLs correctly', 'Build a policy that permits required traffic and blocks the rest', 'Troubleshoot ACLs blocking legitimate traffic'],
    intuition: `
      A standard ACL only asks "where are you from?". An extended ACL asks "where are you from, where are you going, how are you travelling and which door do you want?" — so you can allow web traffic to one server while blocking everything else.
    `,
    technical: `
      ### Syntax
      ~~~text
      access-list <100-199|2000-2699> {permit|deny} <protocol> <source> <src-wildcard> [operator port] <destination> <dst-wildcard> [operator port] [established] [log]
      ip access-list extended <NAME>
        [seq] {permit|deny} <protocol> <source> [port] <destination> [port] [options]
      ~~~
      - Protocol: «ip» (any IP), «tcp», «udp», «icmp», «ospf», «esp», «gre», or a number.
      - Ports only with tcp/udp. **Port after the source** = source port; **port after the destination** = destination port (the most common mistake is putting «eq 80» after the source).
      - Operators: «eq», «neq», «lt», «gt», «range 1000 2000».
      - Port keywords: «www» 80, «telnet» 23, «ftp» 21, «smtp» 25, «domain» 53, «snmp» 161, «bootps» 67, «bootpc» 68, «tftp» 69, «ntp» 123; 22 and 443 by number.
      - ICMP types: «echo», «echo-reply», «unreachable», «time-exceeded».
      - «established» (TCP): matches segments with ACK or RST set → return traffic of sessions initiated from the other side (simple stateless filter).

      ### Placement
      Place extended ACLs **close to the source** — they are specific enough to avoid collateral damage and drop unwanted traffic early.

      ### Example policy
      Hosts in 192.168.10.0/24 may: browse HTTP/HTTPS to server 10.99.0.80, query DNS on 10.99.0.53, ping anything. Everything else from that subnet is denied and logged.
      ~~~ios
      R1(config)# ip access-list extended SALES-IN
      R1(config-ext-nacl)# 10 permit tcp 192.168.10.0 0.0.0.255 host 10.99.0.80 eq 80
      R1(config-ext-nacl)# 20 permit tcp 192.168.10.0 0.0.0.255 host 10.99.0.80 eq 443
      R1(config-ext-nacl)# 30 permit udp 192.168.10.0 0.0.0.255 host 10.99.0.53 eq 53
      R1(config-ext-nacl)# 40 permit icmp 192.168.10.0 0.0.0.255 any echo
      R1(config-ext-nacl)# 50 deny ip any any log
      R1(config-ext-nacl)# exit
      R1(config)# interface g0/0.10
      R1(config-subif)# ip access-group SALES-IN in          ! inbound on the Sales gateway = near the source
      ~~~
      Don't forget traffic you can't see: **DHCP** (UDP 67/68 to the relay/server), **OSPF** (protocol 89) and **ARP** (not IP — never filtered by IPv4 ACLs) — an inbound ACL on a router interface also filters routing protocol packets arriving there.
    `,
    visual: { md: '~~~text\n   access-list 110 permit tcp 192.168.10.0 0.0.0.255  any  eq 443\n                          │   │                        │    └─ destination port (HTTPS)\n                          │   │                        └─ destination: any\n                          │   └─ source: 192.168.10.0/24 (any source port)\n                          └─ protocol\n   WRONG: access-list 110 permit tcp 192.168.10.0 0.0.0.255 eq 443 any   ← matches SOURCE port 443!\n~~~', caption: 'Reading an extended ACE — and the classic port-position mistake.' },
    realWorld: `
      Extended ACLs implement inter-VLAN policies on Layer 3 switches (e.g. guests may reach only the Internet; IoT may reach only its controller), infrastructure ACLs at the Internet edge (block spoofed RFC 1918 sources inbound), and permit only management protocols to device loopbacks. Large policies move to firewalls or SGT-based segmentation.
    `,
    packet: `
      An extended ACE compares several header fields: IP protocol, source/destination IP, and for TCP/UDP the source/destination ports (and TCP flags for «established»). ICMP echo matches type 8; the reply is type 0 (echo-reply) — if the return path has an ACL, it must permit echo-replies.
    `,
    config: `
      Numbered extended ACL and inserting a line later:
      ~~~ios
      R1(config)# access-list 120 permit tcp any host 10.99.0.80 eq www
      R1(config)# access-list 120 deny tcp any host 10.99.0.80 eq telnet
      R1(config)# access-list 120 permit ip any any
      R1(config)# ip access-list extended 120                 ! edit numbered ACL with sequence numbers
      R1(config-ext-nacl)# 15 permit tcp host 10.99.0.5 host 10.99.0.80 eq 22
      R1(config-ext-nacl)# no 20
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show access-lists SALES-IN
      Extended IP access list SALES-IN
          10 permit tcp 192.168.10.0 0.0.0.255 host 10.99.0.80 eq www (884 matches)
          20 permit tcp 192.168.10.0 0.0.0.255 host 10.99.0.80 eq 443 (2213 matches)
          30 permit udp 192.168.10.0 0.0.0.255 host 10.99.0.53 eq domain (310 matches)
          40 permit icmp 192.168.10.0 0.0.0.255 any echo (12 matches)
          50 deny ip any any log (41 matches)
      R1# show ip interface g0/0.10
      R1# show logging | include SEC-6-IPACCESSLOG
      ~~~
    `,
    troubleshoot: `
      Steps when "an ACL blocks legitimate traffic":
      1. Find which interface/direction the ACL is on («show ip interface»).
      2. Watch counters («clear access-list counters», reproduce, «show access-lists») — which line increments, the deny?
      3. Check: correct protocol (DNS is UDP, web TCP)? source vs destination port position? wildcard correct? direction (in vs out swaps source/destination)? return traffic permitted?
      4. Check hidden dependencies: DHCP, DNS, OSPF/HSRP hellos, ICMP unreachable/PMTUD.
      5. Insert a specific permit **above** the deny using a sequence number.
    `,
    traps: [
      'Extended ACL numbers: **100–199, 2000–2699**; place **near the source**.',
      'Port **after destination** = destination port. «eq 80» after the source matches source port 80.',
      'DNS queries are **UDP 53**; HTTP/HTTPS are TCP.',
      '«permit ip» matches all IP protocols; «permit tcp» does not match UDP/ICMP.',
      'Inbound ACLs also filter routing protocol and HSRP packets arriving on that interface.',
      'ARP is not IP — IPv4 ACLs never filter it.',
    ],
    quiz: [
      q('dae1', '4.6', 'Which ACE permits hosts in 10.1.1.0/24 to browse HTTPS on any server?', [['permit tcp 10.1.1.0 0.0.0.255 eq 443 any', 'Matches source port 443.'], ['permit tcp 10.1.1.0 0.0.0.255 any eq 443', 'Correct — destination port 443.'], ['permit udp 10.1.1.0 0.0.0.255 any eq 443', 'Classic HTTPS is TCP (QUIC uses UDP, but not the intended answer).'], ['permit ip 10.1.1.0 0.0.0.255 any eq 443', 'Ports cannot be used with "ip".']], 1),
      q('dae2', '4.6', 'An extended ACL permits only TCP 80 and 443 from users and is applied inbound on their gateway. Users cannot open any website by name. Why?', [['ACL blocks ARP', 'ACLs do not filter ARP.'], ['DNS (UDP 53) is denied by the implicit deny', 'Correct.'], ['HTTPS uses UDP 443', 'Not for the classic case.'], ['The ACL must be applied outbound', 'Inbound near the source is correct.']], 1),
      q('dae3', '4.6', 'Where should extended ACLs generally be placed?', [['Close to the destination', 'Guideline for standard ACLs.'], ['Close to the source', 'Correct.'], ['Only on WAN interfaces', 'No.'], ['On VTY lines', 'That uses access-class, usually standard.']], 1),
      q('dae4', '4.6', 'What does «permit tcp any any established» match?', [['All TCP SYN packets', 'SYN-only segments have no ACK.'], ['TCP segments with the ACK or RST flag set', 'Correct — return traffic.'], ['All UDP replies', 'TCP only.'], ['Only port 80', 'No port is specified.']], 1),
    ],
    drag: [order('daed1', '4.6', 'Order the ACEs so that host 10.1.1.5 is blocked from SSH to 10.9.9.9 but all other traffic is allowed.', ['deny tcp host 10.1.1.5 host 10.9.9.9 eq 22', 'permit ip any any', '(implicit) deny any'], 'Specific denies before broad permits; the implicit deny is always last.')],
    lab: { task: 'Open the troubleshooting lab "ACL blocks legitimate traffic" and find the faulty entry.', solution: 'See the lab solution.', link: { label: 'Open the lab', to: '#lab-acl' } },
    summary: ['Extended: protocol + src + dst + ports; 100–199, 2000–2699.', 'Port position: after source = source port, after destination = destination port.', 'Operators eq/neq/lt/gt/range; established for TCP returns.', 'Place near the source; remember DNS, DHCP, OSPF, ICMP.', 'Use counters to troubleshoot; insert with sequence numbers.'],
    cards: [['Extended ACL placement', 'Close to the source.'], ['Port keyword "www"', 'TCP 80.'], ['DNS query transport', 'UDP 53.'], ['What does "established" match?', 'TCP segments with ACK or RST set.']],
    refs: [BLUEPRINT, 'Cisco IOS XE Security Configuration Guide: IP Access Lists (cisco.com)'],
  },
  {
    id: 'd4-l2sec', domain: '4', title: 'Layer 2 security 1: DHCP snooping and Dynamic ARP Inspection', objectives: ['4.7'], scope: 'exam', minutes: 45,
    learn: ['Describe rogue DHCP and ARP spoofing attacks', 'Configure DHCP snooping with trusted ports and rate limits', 'Understand the DHCP snooping binding table and Option 82 issues', 'Configure Dynamic ARP Inspection using the binding table'],
    intuition: `
      Anyone can plug a cheap home router into the office and start handing out wrong gateways (rogue DHCP) — or lie in ARP replies to intercept traffic (ARP spoofing). DHCP snooping lets only the "official" DHCP desk answer requests and writes down who received which address; DAI then checks every ARP claim against that list.
    `,
    technical: `
      ### DHCP snooping
      - Ports are **untrusted** by default once snooping is enabled. On untrusted ports the switch **drops DHCP server messages** (OFFER, ACK, NAK) — only clients live there. Uplinks toward legitimate DHCP servers/relays are **trusted**.
      - It also checks that the client MAC in the DHCP payload matches the source MAC (optional) and can **rate-limit** DHCP packets per port (DoS / starvation protection) → excess = err-disable.
      - Builds the **DHCP snooping binding table**: MAC, IP, lease, VLAN, interface — used by **DAI** and **IP Source Guard**.
      - Must be enabled **globally and per VLAN**.
      - **Option 82**: by default the switch inserts Option 82 (relay agent information) into client requests. Some servers/relays (including IOS relays) drop packets with Option 82 and giaddr 0 arriving on untrusted interfaces → clients get no address. Fixes: «no ip dhcp snooping information option» on the access switch, or «ip dhcp relay information trust-all» on the relay router.

      ### Dynamic ARP Inspection (DAI)
      - Intercepts ARP packets on **untrusted** ports and validates the sender IP/MAC pair against the **DHCP snooping binding table** (or ARP ACLs for static hosts). Invalid ARPs are dropped and logged → prevents **ARP spoofing / poisoning (man-in-the-middle)**.
      - **Trusted** ports (uplinks, ports to routers) are not inspected.
      - Optional checks: «ip arp inspection validate src-mac dst-mac ip».
      - Rate limit: 15 pps by default on untrusted ports → err-disable when exceeded.
      - Statically addressed hosts on untrusted ports need ARP ACLs or the port trusted, otherwise their ARPs are dropped.
    `,
    visual: { md: '~~~text\n          DHCP server (legit)                   ┌── binding table ───────────────────────────┐\n                │ trusted                 │ MAC            IP            VLAN  Port    │\n         [Access switch]───────────────── │ 0050.7966.4242 192.168.10.11 10    Gi0/5   │\n      untrusted │      │ untrusted        └────────────────────────────────────────────┘\n            PC (Gi0/5)  Rogue router (Gi0/9)\n Rogue sends DHCPOFFER on Gi0/9 (untrusted) → DROPPED by DHCP snooping\n Attacker sends ARP reply "192.168.10.1 is-at <attacker MAC>" → no binding matches → DROPPED by DAI\n~~~', caption: 'DHCP snooping and DAI working together.' },
    realWorld: `
      Access-layer baseline: DHCP snooping + DAI on all user VLANs, uplinks trusted, rate limits on access ports, «no ip dhcp snooping information option» when the relay doesn't expect Option 82. Combined with port security and IP Source Guard, this blocks the most common LAN attacks.
    `,
    packet: `
      DHCP snooping inspects UDP 67/68 packets: client→server messages (DISCOVER/REQUEST) are allowed on untrusted ports; server→client messages (OFFER/ACK) only on trusted ports. When it sees an ACK it records the binding. DAI inspects ARP (EtherType 0x0806) and compares sender IP + sender MAC + port + VLAN with the binding.
    `,
    config: `
      ~~~ios
      ! DHCP snooping
      SW1(config)# ip dhcp snooping
      SW1(config)# ip dhcp snooping vlan 10,20
      SW1(config)# no ip dhcp snooping information option        ! if the relay/server drops Option 82
      SW1(config)# interface g0/24                                 ! uplink toward DHCP server/relay
      SW1(config-if)# ip dhcp snooping trust
      SW1(config-if)# interface range g0/1 - 20
      SW1(config-if-range)# ip dhcp snooping limit rate 10          ! pps per port
      ! Dynamic ARP Inspection
      SW1(config)# ip arp inspection vlan 10,20
      SW1(config)# ip arp inspection validate src-mac dst-mac ip
      SW1(config)# interface g0/24
      SW1(config-if)# ip arp inspection trust
      ! Recover from rate-limit err-disable automatically
      SW1(config)# errdisable recovery cause dhcp-rate-limit
      SW1(config)# errdisable recovery cause arp-inspection
      ~~~
    `,
    verify: `
      ~~~ios
      SW1# show ip dhcp snooping
      Switch DHCP snooping is enabled
      DHCP snooping is configured on following VLANs: 10,20
      Insertion of option 82 is disabled
      Interface                  Trusted    Allow option    Rate limit (pps)
      -----------------------    -------    ------------    ----------------
      GigabitEthernet0/24        yes        yes             unlimited
      GigabitEthernet0/1         no         no              10
      SW1# show ip dhcp snooping binding
      MacAddress          IpAddress        Lease(sec)  Type           VLAN  Interface
      00:50:79:66:42:42   192.168.10.11    86221       dhcp-snooping   10    GigabitEthernet0/5
      SW1# show ip arp inspection vlan 10
      SW1# show ip arp inspection statistics
      SW1# show ip arp inspection interfaces
      ~~~
    `,
    troubleshoot: `
      - All clients lose DHCP after enabling snooping → uplink to the server/relay not trusted, or Option 82 dropped by the relay.
      - Statically addressed printer loses connectivity after enabling DAI → no binding: add an ARP ACL or static binding, or trust that port.
      - Ports err-disabled with «dhcp-rate-limit» or «arp-inspection» → limits too low for the device (e.g. a server or AP) or an attack.
      - Bindings lost after reload → configure a binding database agent («ip dhcp snooping database flash:…»).
    `,
    traps: [
      'Snooping: ports are **untrusted by default**; trust only ports toward legitimate DHCP servers/relays.',
      'Untrusted ports **drop DHCP server messages** (OFFER/ACK).',
      'DAI validates ARP against the **DHCP snooping binding table**; trusted ports are not inspected.',
      'Enable DHCP snooping **globally and per VLAN**.',
      'Option 82 insertion can break DHCP with IOS relays → «no ip dhcp snooping information option».',
    ],
    quiz: [
      q('dl1', '4.7', 'After enabling DHCP snooping on an access switch, clients no longer receive addresses. The DHCP server is reached via uplink Gi0/48. What is the most likely fix?', [['ip dhcp snooping trust on the client ports', 'Client ports should stay untrusted.'], ['ip dhcp snooping trust on Gi0/48', 'Correct — OFFER/ACK arrive on the uplink.'], ['Disable DAI', 'DAI does not drop DHCP.'], ['Configure port security', 'Unrelated.']], 1),
      q('dl2', '4.7', 'What does Dynamic ARP Inspection use to validate ARP packets?', [['The MAC address table', 'Not used for validation.'], ['The DHCP snooping binding table', 'Correct.'], ['The routing table', 'No.'], ['CDP neighbour table', 'No.']], 1),
      q('dl3', '4.7', 'Which attack does DHCP snooping mitigate?', [['VLAN hopping', 'Mitigated by trunk/native VLAN best practices.'], ['Rogue DHCP server', 'Correct.'], ['MAC flooding', 'Port security.'], ['STP root takeover', 'Root Guard / BPDU Guard.']], 1),
    ],
    drag: [match('dld1', '4.7', 'Match each feature to the attack it mitigates.', [['DHCP snooping', 'Rogue DHCP server / DHCP starvation'], ['Dynamic ARP Inspection', 'ARP spoofing (man-in-the-middle)'], ['Port security', 'MAC flooding / unauthorised devices'], ['Storm control', 'Broadcast/multicast storms'], ['RA Guard', 'Rogue IPv6 router advertisements'], ['BPDU Guard', 'Rogue switch on an edge port']], 'Each Layer 2 feature targets a specific threat.')],
    lab: { task: 'Terminal Lab "DHCP snooping and DAI": enable DHCP snooping for VLAN 10, disable Option 82 insertion, trust uplink Gi0/24 for both DHCP snooping and DAI, rate-limit Gi0/1 to 10 pps, and enable DAI on VLAN 10.', solution: '~~~ios\nconfigure terminal\nip dhcp snooping\nip dhcp snooping vlan 10\nno ip dhcp snooping information option\nip arp inspection vlan 10\ninterface g0/24\n ip dhcp snooping trust\n ip arp inspection trust\ninterface g0/1\n ip dhcp snooping limit rate 10\nend\nshow running-config\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-l2sec' } },
    summary: ['DHCP snooping: untrusted by default; drop server messages on untrusted ports; build binding table.', 'Enable globally + per VLAN; trust uplinks; rate-limit access ports.', 'DAI: validate ARP against bindings on untrusted ports.', 'Option 82 caution with IOS relays.'],
    cards: [['Default DHCP snooping port state', 'Untrusted.'], ['Table used by DAI', 'DHCP snooping binding table.'], ['Command to trust an uplink for DHCP snooping', '«ip dhcp snooping trust».']],
    refs: [BLUEPRINT, rfc(3046, 'DHCP Relay Agent Information Option'), 'Cisco Catalyst 9000 Security Configuration Guide: DHCP Snooping, DAI (cisco.com)'],
  },
  {
    id: 'd4-l2sec2', domain: '4', title: 'Layer 2 security 2: port security, storm control and RA Guard', objectives: ['4.7'], scope: 'exam', minutes: 45,
    learn: ['Configure port security: maximum, sticky, violation modes', 'Recover from err-disabled state', 'Configure storm control thresholds and actions', 'Explain and configure IPv6 RA Guard'],
    intuition: `
      Port security is a lock on each wall socket that remembers which devices belong there. Storm control is a flood gauge that closes the valve when broadcasts pour in. RA Guard stops strangers from announcing "I'm the IPv6 router, send me everything".
    `,
    technical: `
      ### Port security
      - Limits the **number of MAC addresses** allowed on a port and optionally which ones.
      - Works only on **access** (or static trunk) ports, not on **dynamic** (DTP) ports → «switchport mode access» first.
      - Learning methods: static («switchport port-security mac-address 0050.…»), dynamic (lost at reboot), **sticky** («mac-address sticky»: learned addresses are written into the running-config — save to keep them).
      - Default: **maximum 1**, violation **shutdown**, no aging.
      | Violation mode | Drops offending traffic | Syslog/SNMP + counter | Port state |
      |---|---|---|---|
      | **protect** | yes | **no** | stays up |
      | **restrict** | yes | **yes** (violation counter increments) | stays up |
      | **shutdown** (default) | yes | yes | **err-disabled** |
      - Recovery from err-disabled: «shutdown» then «no shutdown», or «errdisable recovery cause psecure-violation».
      - Aging: «switchport port-security aging time N» / type absolute|inactivity.

      ### Storm control
      - Monitors **broadcast, multicast or unicast** traffic per port per second; if it exceeds a threshold (**% of bandwidth**, **bps** or **pps**), excess frames are dropped until the rate falls below the lower (falling) threshold.
      - Optional actions: «storm-control action shutdown» (err-disable) or «trap» (SNMP).

      ### IPv6 RA Guard
      - Rogue or misconfigured devices sending **Router Advertisements** can become hosts' default gateway (MITM/DoS) or hand out bad prefixes.
      - **RA Guard** (RFC 6105) inspects RAs at the switch port: a policy with «device-role host» **drops RAs** received on that port; «device-role router» allows them on ports toward real routers.
      - Part of IPv6 First Hop Security (with DHCPv6 Guard, ND inspection, IPv6 Source Guard).
    `,
    visual: { md: '~~~text\n Gi0/5: port-security maximum 2, sticky, violation restrict\n  ├─ PC  0050.7966.1111  → learned (sticky) ✓\n  ├─ Phone 0011.2233.4455 → learned (sticky) ✓\n  └─ Hub + laptop 00AA.BBCC.DDEE → 3rd MAC → dropped, %PORT_SECURITY-2-PSECURE_VIOLATION logged, counter +1, port stays up\n\n Storm control: broadcast level 20.00 10.00 → drop broadcasts above 20 % of link bandwidth until they fall below 10 %\n RA Guard: host-facing ports drop ICMPv6 type 134 (Router Advertisement)\n~~~', caption: 'Port security violation in restrict mode, storm control and RA Guard.' },
    realWorld: `
      Port security (or, better, 802.1X/MAB) on user ports; maximum 2–3 where an IP phone + PC share a port (phone may appear in voice and data VLANs). Storm control on access ports at a few percent for broadcast/multicast. RA Guard on every host-facing port in IPv6-enabled networks.
    `,
    packet: `
      Port security examines the **source MAC** of each incoming frame against the allowed list/count. Storm control counts frames by destination type (broadcast FFFF…, multicast, unknown unicast) per interval. RA Guard matches ICMPv6 type 134 messages.
    `,
    config: `
      ~~~ios
      ! Port security
      SW1(config)# interface g0/5
      SW1(config-if)# switchport mode access                      ! required (not dynamic)
      SW1(config-if)# switchport access vlan 10
      SW1(config-if)# switchport port-security maximum 2
      SW1(config-if)# switchport port-security mac-address sticky
      SW1(config-if)# switchport port-security violation restrict
      SW1(config-if)# switchport port-security                    ! enable (often forgotten!)
      SW1(config)# errdisable recovery cause psecure-violation
      SW1(config)# errdisable recovery interval 300
      ! Storm control
      SW1(config)# interface g0/5
      SW1(config-if)# storm-control broadcast level 20.00 10.00   ! rising 20 %, falling 10 %
      SW1(config-if)# storm-control multicast level pps 1k
      SW1(config-if)# storm-control action trap
      ! RA Guard
      SW1(config)# ipv6 nd raguard policy HOSTS
      SW1(config-nd-raguard)# device-role host
      SW1(config-nd-raguard)# exit
      SW1(config)# interface range g0/1 - 20
      SW1(config-if-range)# ipv6 nd raguard attach-policy HOSTS
      ~~~
    `,
    verify: `
      ~~~ios
      SW1# show port-security interface g0/5
      Port Security              : Enabled
      Port Status                : Secure-up
      Violation Mode             : Restrict
      Maximum MAC Addresses      : 2
      Total MAC Addresses        : 2
      Sticky MAC Addresses       : 2
      Last Source Address:Vlan   : 00aa.bbcc.ddee:10
      Security Violation Count   : 3
      SW1# show port-security
      SW1# show port-security address
      SW1# show interfaces status err-disabled
      SW1# show storm-control g0/5
      SW1# show ipv6 nd raguard policy HOSTS
      ~~~
      "Secure-shutdown" + err-disabled = shutdown-mode violation.
    `,
    troubleshoot: `
      - «Command rejected: Gi0/5 is a dynamic port» → set «switchport mode access» first.
      - Port security configured but not working → the bare «switchport port-security» command (enable) missing.
      - User moved desks and is blocked → sticky MAC on the old port is saved/kept; clear with «clear port-security sticky interface g0/5».
      - Port err-disabled (psecure-violation) → identify the extra device, then «shutdown» / «no shutdown».
      - Hosts get wrong IPv6 gateway → rogue RA; apply RA Guard.
    `,
    traps: [
      'Port security requires **access** (or static trunk) mode; **dynamic** ports are rejected.',
      'Defaults: **max 1**, violation **shutdown**.',
      '**protect** = drop silently; **restrict** = drop + log + counter; **shutdown** = err-disable.',
      'Sticky MACs go into the **running-config** — save to keep after reload.',
      'Storm control thresholds are percentages (or bps/pps); action can be shutdown or trap.',
      'RA Guard drops RAs on ports with device-role **host**.',
    ],
    quiz: [
      q('dl21', '4.7', 'Which violation mode drops offending frames and increments the violation counter but keeps the port up?', [['protect', 'Drops without logging or counting.'], ['restrict', 'Correct.'], ['shutdown', 'Err-disables the port.'], ['sticky', 'A learning method, not a violation mode.']], 1),
      q('dl22', '4.7', 'An engineer enters «switchport port-security» and gets "Command rejected: Gi0/3 is a dynamic port". What is needed?', [['switchport mode access', 'Correct.'], ['switchport nonegotiate', 'Not sufficient on a dynamic port.'], ['spanning-tree portfast', 'Unrelated.'], ['no shutdown', 'Unrelated.']], 0),
      q('dl23', '4.7', 'What is the default maximum number of secure MAC addresses on a port?', [['1', 'Correct.'], ['2', 'Common configured value for phone + PC.'], ['132', 'No.'], ['Unlimited', 'No.']], 0),
      q('dl24', '4.7', 'Which feature drops IPv6 Router Advertisements received on host-facing ports?', [['DHCPv6 Guard', 'Blocks DHCPv6 server messages.'], ['RA Guard', 'Correct.'], ['DAI', 'IPv4 ARP.'], ['Storm control', 'Rate-based, not message-type based.']], 1),
    ],
    drag: [match('dl2d1', '4.7', 'Match each port-security violation mode to its behaviour.', [['protect', 'Drops violating frames silently, port up'], ['restrict', 'Drops, logs, increments counter, port up'], ['shutdown', 'Puts the port in err-disabled state']], 'Shutdown is the default.')],
    lab: { task: 'Terminal Lab "Port security": on Gi0/2, allow at most 2 MACs, use sticky learning and restrict mode. Then observe what happens on Gi0/3, where 2 devices are connected but port security uses the defaults.', solution: '~~~ios\nconfigure terminal\ninterface g0/2\n switchport mode access\n switchport port-security maximum 2\n switchport port-security mac-address sticky\n switchport port-security violation restrict\n switchport port-security\ninterface g0/3\n switchport mode access\n switchport port-security\nend\nshow port-security\nshow interfaces status\n~~~\nGi0/3 (default max 1, shutdown) sees a second MAC and goes err-disabled.', link: { label: 'Open the Terminal Lab', to: '#terminal-portsec' } },
    summary: ['Port security: access mode, max (default 1), sticky, violation protect/restrict/shutdown.', 'Err-disabled recovery: shut/no shut or errdisable recovery.', 'Storm control: rising/falling thresholds per traffic type; action trap/shutdown.', 'RA Guard: device-role host drops rogue RAs.'],
    cards: [['Default port-security violation mode', 'Shutdown.'], ['Violation mode that logs but keeps the port up', 'Restrict.'], ['Where do sticky MACs get stored?', 'In the running-config.'], ['RA Guard RFC', 'RFC 6105.']],
    refs: [rfc(6105, 'IPv6 Router Advertisement Guard'), BLUEPRINT, 'Cisco Catalyst 9000 Security Configuration Guide: Port Security, Storm Control (cisco.com)'],
  },
  {
    id: 'd4-security-concepts', domain: '4', title: 'Security fundamentals: threats, vulnerabilities, exploits and mitigations', objectives: [], scope: 'supplementary', minutes: 35,
    learn: ['Define threat, vulnerability, exploit, risk and mitigation', 'Recognise common attacks (phishing, DoS/DDoS, spoofing, MITM, malware, password attacks)', 'Describe security program elements: user awareness, training, physical access control', 'Know password best practices and MFA'],
    intuition: `
      A **vulnerability** is an unlocked window. A **threat** is a burglar in the neighbourhood. An **exploit** is the burglar's technique for climbing through that window. **Mitigation** is locking the window, adding an alarm and teaching the family not to leave it open.
    `,
    technical: `
      > [!SUPP] The v2.0 blueprint (Feb 2027) no longer lists security fundamentals as a standalone objective; this lesson is included because you asked for it and because it underpins every security objective in Domain 4. It is labelled supplementary.

      ### Vocabulary
      - **Vulnerability**: a weakness (unpatched software, default password, misconfiguration).
      - **Threat**: a potential danger that could exploit a vulnerability (actor or event).
      - **Exploit**: code or a technique that takes advantage of a vulnerability.
      - **Risk**: likelihood × impact of a threat exploiting a vulnerability.
      - **Mitigation**: a control that reduces risk (patch, ACL, encryption, training).
      - **CIA triad**: Confidentiality, Integrity, Availability.

      ### Common attacks
      | Attack | Description | Mitigations |
      |---|---|---|
      | Phishing / spear phishing / whaling / vishing / smishing | deceptive messages to steal credentials or install malware | user training, email filtering, MFA |
      | DoS / DDoS | exhaust bandwidth or resources (SYN flood, amplification) | rate limiting, upstream scrubbing, ACLs, CoPP |
      | Spoofing | forged IP/MAC/ARP/DHCP | uRPF, DAI, DHCP snooping, port security |
      | Man-in-the-middle | intercept/alter traffic (ARP poisoning, rogue AP) | encryption (TLS, IPsec, WPA3), DAI |
      | Reconnaissance | scanning, CDP/LLDP harvesting | disable unused services, ACLs |
      | Malware: virus, worm, trojan, ransomware | malicious software | patching, endpoint protection, backups |
      | Password attacks: brute force, dictionary, credential stuffing | guess or reuse passwords | strong passwords, lockout («login block-for»), MFA |
      | Social engineering, tailgating | manipulate people / physical entry | awareness, badges, mantraps |
      | Reflection/amplification | spoofed small queries → large replies to victim (DNS, NTP) | BCP 38 filtering, disable open resolvers |

      ### Security program elements
      - **User awareness** (everyone, ongoing, phishing simulations), **training** (role-specific, for IT staff), **physical access control** (badges, locked closets, cameras, mantraps).
      - Password policy: length over complexity, no reuse, password managers; **MFA** (something you know / have / are); **certificates**.
      - Defence in depth: firewalls/IPS, segmentation, AAA, logging and monitoring (SIEM), patch management, backups.
    `,
    visual: { md: '~~~text\n    Threat ──exploits──▶ Vulnerability ──▶ Impact on Confidentiality / Integrity / Availability\n       ▲                     ▲\n   threat intel           Mitigation: patch, harden, encrypt, segment, train, monitor\n~~~', caption: 'Relationship between threats, vulnerabilities and mitigations.' },
    realWorld: `
      Most breaches start with phishing or stolen credentials, not exotic exploits — which is why MFA, least privilege, segmentation and logging matter as much as firewalls. Network engineers contribute by hardening devices (SSH, AAA, ACLs on VTY, SNMPv3), enabling Layer 2 protections, and sending logs to a SIEM.
    `,
    packet: `
      A TCP SYN flood sends many SYNs with spoofed sources; the server allocates half-open connections and never receives the final ACK. An ARP poisoning attack sends unsolicited ARP replies so victims map the gateway IP to the attacker's MAC.
    `,
    config: `
      Device-hardening examples tied to these threats:
      ~~~ios
      R1(config)# security passwords min-length 12
      R1(config)# login block-for 120 attempts 5 within 60
      R1(config)# service password-encryption
      R1(config)# no ip http server
      R1(config)# no cdp run                     ! or per interface toward untrusted networks
      R1(config)# interface g0/1
      R1(config-if)# ip verify unicast source reachable-via rx   ! uRPF anti-spoofing
      ~~~
    `,
    verify: `«show login», «show running-config | include security|login», «show ip interface g0/1 | include verify», plus syslog/SIEM alerts for failed logins.`,
    troubleshoot: `When users report credential pop-ups or redirects, check for rogue DHCP/RA/APs and ARP anomalies (DAI drops, MAC flaps). Repeated failed logins in logs suggest brute-force attempts — confirm «login block-for» and AAA lockout policies.`,
    traps: ['Vulnerability = weakness; threat = potential danger; exploit = the technique/code.', 'User awareness ≠ training: awareness is for everyone; training is formal and role-based.', 'MFA combines different factor types (know / have / are) — two passwords are not MFA.'],
    quiz: [
      q('dsc1', 'F', 'An unpatched IOS version is an example of a…', [['Threat', 'A threat is the potential danger (attacker/event).'], ['Vulnerability', 'Correct — a weakness.'], ['Exploit', 'The exploit is the code/technique.'], ['Mitigation', 'Patching would be the mitigation.']], 1),
      q('dsc2', 'F', 'Which is an example of multifactor authentication?', [['Password and PIN', 'Both are "something you know".'], ['Password and a code from an authenticator app', 'Know + have.'], ['Two different passwords', 'Same factor.'], ['Username and password', 'Single factor.']], 1),
      q('dsc3', 'F', 'Which mitigation best addresses ARP poisoning man-in-the-middle attacks on a LAN?', [['Storm control', 'Rate-based.'], ['Dynamic ARP Inspection', 'Correct.'], ['NAT', 'Unrelated.'], ['HSRP', 'Gateway redundancy.']], 1),
    ],
    lab: { task: 'List three threats to an unprotected access switch and the feature that mitigates each.', solution: 'Rogue DHCP server → DHCP snooping. ARP spoofing → DAI. MAC flooding / unauthorised devices → port security (or 802.1X). User-connected switch → BPDU Guard. Broadcast storm → storm control. Rogue IPv6 router → RA Guard.' },
    summary: ['Vulnerability, threat, exploit, risk, mitigation; CIA triad.', 'Phishing, DoS, spoofing, MITM, malware, password attacks.', 'Awareness, training, physical control; MFA; defence in depth.'],
    cards: [['Define exploit', 'Code or technique that takes advantage of a vulnerability.'], ['CIA triad', 'Confidentiality, Integrity, Availability.']],
    refs: [BLUEPRINT],
  },
];
