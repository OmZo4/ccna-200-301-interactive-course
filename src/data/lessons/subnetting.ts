import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const subnetting: Lesson[] = [
  {
    id: 's-binary', domain: 'S', title: 'Subnetting 1 — Binary and the structure of an IPv4 address', objectives: ['1.3'], scope: 'exam', minutes: 30,
    learn: ['Convert decimal ↔ binary for 0–255 quickly', 'Explain why an IPv4 address is 32 bits in four octets', 'Know the special values 0, 128, 192, 224, 240, 248, 252, 254, 255', 'Understand classful history (A, B, C, D, E)'],
    intuition: `
      Binary is just counting with two fingers instead of ten. Each position is worth **double** the one to its right: 1, 2, 4, 8, 16, 32, 64, 128. To write a number, you switch on the positions that add up to it. Routers see addresses only as 32 switches (bits); dotted decimal is a human convenience.
    `,
    technical: `
      ### Place values of one octet
      | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |
      |---|---|---|---|---|---|---|---|
      An octet has 8 bits → values **0 to 255** (2⁸ = 256 combinations).

      ### Decimal → binary (subtraction method)
      Convert **172**: 172 ≥ 128 → 1 (remainder 44); 44 < 64 → 0; 44 ≥ 32 → 1 (12); 12 < 16 → 0; 12 ≥ 8 → 1 (4); 4 ≥ 4 → 1 (0); 0 → 0; 0 → 0. Result **10101100**.

      ### Binary → decimal (addition method)
      **11000000** = 128 + 64 = **192**. **00011110** = 16 + 8 + 4 + 2 = **30**.

      ### Values to memorise (they are all the possible mask octets)
      | Binary | Decimal | Ones |
      |---|---|---|
      | 00000000 | 0 | 0 |
      | 10000000 | 128 | 1 |
      | 11000000 | 192 | 2 |
      | 11100000 | 224 | 3 |
      | 11110000 | 240 | 4 |
      | 11111000 | 248 | 5 |
      | 11111100 | 252 | 6 |
      | 11111110 | 254 | 7 |
      | 11111111 | 255 | 8 |
      Notice the pattern: each value adds the next bit's weight (128, +64, +32, +16…). And 256 − mask value = the **block size** you will use constantly: 256 − 192 = 64, 256 − 240 = 16, 256 − 252 = 4.

      ### The IPv4 address
      - 32 bits, written as four decimal octets separated by dots: **192.168.10.77** = 11000000.10101000.00001010.01001101.
      - 2³² ≈ 4.3 billion addresses — not enough for the modern Internet, hence private addressing + NAT, and IPv6.

      ### Classful addressing (history, still tested)
      | Class | First octet | Leading bits | Default mask | Purpose |
      |---|---|---|---|---|
      | A | 1–126 | 0 | /8 (255.0.0.0) | Large networks |
      | B | 128–191 | 10 | /16 (255.255.0.0) | Medium |
      | C | 192–223 | 110 | /24 (255.255.255.0) | Small |
      | D | 224–239 | 1110 | — | Multicast |
      | E | 240–255 | 1111 | — | Experimental |
      127.0.0.0/8 is **loopback** (127.0.0.1 = "this host"). 0.0.0.0/8 means "this network". Classes were replaced by **CIDR** (1993), but the router's «show ip route» still groups subnets under their classful network, and some questions still say "Class B address".
    `,
    visual: { widget: 'binary', caption: 'Tap bits to flip them and watch the decimal value; type a decimal to see its binary form.' },
    realWorld: `
      You will rarely convert by hand at work — calculators exist — but you must recognise patterns instantly when reading configs: a mask of 255.255.255.240 tells you "16-address blocks" without thinking, and an ACL wildcard 0.0.0.31 tells you "32 addresses".
    `,
    packet: `
      Inside the IPv4 header, source and destination addresses are raw 32-bit fields. A router's lookup compares bits from the left, which is why "prefix length" (how many leading bits must match) is the natural language of routing.
    `,
    config: `
      IOS displays addresses in dotted decimal and masks either dotted («255.255.255.0») or as prefix length («/24») depending on the command:
      ~~~ios
      R1(config-if)# ip address 192.168.10.1 255.255.255.0   ! dotted mask required here
      R1# show ip route        ! shows prefix lengths, e.g. 192.168.10.0/24
      R1# show ip interface g0/0   ! "Internet address is 192.168.10.1/24"
      ~~~
    `,
    verify: `Check your conversions with the widget, then with the subnet calculator in the next lesson, which shows every address in binary with network and host bits coloured.`,
    troubleshoot: `
      A surprising number of real outages come from a single mistyped octet (e.g. 255.255.225.0 — not a valid mask, because 225 = 11100001 has a 1 after a 0). Valid mask octets are **only** the nine values in the table.
    `,
    traps: [
      '127.x.x.x is loopback, so Class A usable networks are 1–126.',
      '255.255.225.0 is **not** a valid mask: mask bits must be contiguous ones followed by zeros.',
      'Class D (224–239) is multicast and cannot be assigned to an interface as a unicast address.',
    ],
    quiz: [
      q('sb1', 'S', 'What is 11101000 in decimal?', [['224', '224 = 11100000; you are missing the 8 bit.'], ['232', '128 + 64 + 32 + 8 = 232.'], ['236', '236 = 11101100.'], ['200', '200 = 11001000.']], 1),
      q('sb2', 'S', 'Which of these is a valid subnet mask octet?', [['250', '250 = 11111010 — ones and zeros are not contiguous.'], ['248', '248 = 11111000 — five contiguous ones.'], ['244', '244 = 11110100 — not contiguous.'], ['127', '127 = 01111111 — starts with zero, invalid unless all zeros follow.']], 1),
      q('sb3', 'S', 'An address begins with 172. Which historic class is it?', [['A', 'A is 1–126.'], ['B', 'B is 128–191.'], ['C', 'C is 192–223.'], ['D', 'D is 224–239 (multicast).']], 1),
    ],
    drag: [match('sbd1', 'S', 'Match each mask octet to its number of 1 bits.', [['128', '1'], ['192', '2'], ['224', '3'], ['240', '4'], ['248', '5'], ['252', '6'], ['254', '7']], 'Each extra 1 bit adds the next weight: 128, 64, 32, 16, 8, 4, 2.')],
    lab: { task: 'Without a calculator convert: (a) 10.200.33.5 to binary; (b) 11000000.10101000.01100100.11111110 to decimal. Then verify with the widget.', solution: '(a) 00001010.11001000.00100001.00000101. (b) 192.168.100.254.' },
    summary: ['Octet weights: 128 64 32 16 8 4 2 1.', 'Valid mask octets: 0 128 192 224 240 248 252 254 255.', 'Block size = 256 − mask octet.', 'Classes: A 1–126 /8, B 128–191 /16, C 192–223 /24, D multicast, E experimental; 127 = loopback.'],
    cards: [['Binary 11111100 in decimal', '252.'], ['Decimal 224 in binary', '11100000.'], ['First octet range of Class B', '128–191.']],
    refs: [rfc(791, 'IPv4'), rfc(4632, 'Classless Inter-domain Routing (CIDR)')],
  },
  {
    id: 's-masks', domain: 'S', title: 'Subnetting 2 — Masks, CIDR, network and broadcast addresses', objectives: ['1.3'], scope: 'exam', minutes: 40,
    learn: ['Explain the network/host split', 'Convert between dotted masks and CIDR prefixes', 'Find the network, broadcast, first and last host of any address', 'Calculate the number of usable hosts and why we subtract 2'],
    intuition: `
      An IP address is like a **street name + house number**. The mask tells you where the street name ends. Every house on the same street (same network bits) can talk directly; to reach another street you go through the gateway. The **first** number on each street is reserved for the street itself (network address) and the **last** for "everybody on the street" (broadcast).
    `,
    technical: `
      ### Network and host portions
      A **subnet mask** has 1s for the network bits and 0s for host bits. **CIDR notation** writes the number of 1s: 255.255.255.0 = **/24**.
      ~~~text
      Address 192.168.10.77   11000000.10101000.00001010.01001101
      Mask    /26             11111111.11111111.11111111.11000000
                              |<------- network 26 bits ------->|host|
      ~~~
      **Network address** = address AND mask (keep network bits, set host bits to 0).
      **Broadcast address** = network bits + all host bits set to 1.
      **Usable hosts** = everything in between.

      ### Why "2^h − 2"?
      With *h* host bits there are 2^h combinations. The all-zeros combination is the **network address** and the all-ones combination is the **directed broadcast**, so **usable = 2^h − 2**. (Exceptions: **/31** on point-to-point links — RFC 3021 — uses both addresses; **/32** identifies a single host, e.g. a loopback.)

      ### The block-size ("magic number") method — no binary needed
      1. Find the **interesting octet**: the one where the mask is neither 255 nor 0.
      2. **Block size** = 256 − mask value in that octet.
      3. Subnets start at multiples of the block size in that octet: 0, B, 2B, 3B…
      4. The **network** is the multiple at or below the address's octet; the **broadcast** is one less than the next multiple.

      **Example: 192.168.10.77/26** → mask 255.255.255.**192**, block = 256 − 192 = **64**. Multiples: 0, 64, 128, 192. 77 is in the 64 block.
      - Network **192.168.10.64**, broadcast **192.168.10.127**, hosts **.65 – .126**, usable 2⁶ − 2 = **62**.

      **Example in the third octet: 172.16.45.200/20** → mask 255.255.**240**.0, block = 16 in octet 3. Multiples: 0, 16, 32, **48**… 45 is in the 32 block (32–47).
      - Network **172.16.32.0**, broadcast **172.16.47.255**, first host 172.16.32.1, last host 172.16.47.254, usable 2¹² − 2 = **4094**.

      ### Prefix ↔ mask ↔ hosts reference
      | Prefix | Mask | Block | Usable hosts |
      |---|---|---|---|
      | /24 | 255.255.255.0 | 256 (octet 4) | 254 |
      | /25 | .128 | 128 | 126 |
      | /26 | .192 | 64 | 62 |
      | /27 | .224 | 32 | 30 |
      | /28 | .240 | 16 | 14 |
      | /29 | .248 | 8 | 6 |
      | /30 | .252 | 4 | 2 |
      | /31 | .254 | 2 | 2 (point-to-point only) |
      | /32 | .255 | 1 | 1 (host route) |
      | /16 | 255.255.0.0 | — | 65,534 |
      | /20 | 255.255.240.0 | 16 (octet 3) | 4,094 |
      | /22 | 255.255.252.0 | 4 (octet 3) | 1,022 |
      | /23 | 255.255.254.0 | 2 (octet 3) | 510 |
    `,
    visual: { widget: 'subnetcalc', caption: 'Move the prefix slider: network bits (cyan) and host bits (amber) update in binary along with every derived value.' },
    realWorld: `
      Designers size subnets to the number of hosts plus growth: a user VLAN of 100 people gets a /25 (126) or /24; a point-to-point router link gets a /30 or /31; a loopback gets a /32. Mis-sized subnets cause either address exhaustion (DHCP pool full → users get APIPA) or wasted address space.
    `,
    packet: `
      A host ANDs every destination with **its own mask**. If two hosts in the same VLAN have different masks, one may think the other is remote and send traffic to the gateway — leading to asymmetric, confusing behaviour. A packet sent to the **directed broadcast** (e.g. 192.168.10.127) is delivered to all hosts in that subnet; routers drop directed broadcasts by default («no ip directed-broadcast»).
    `,
    config: `
      ~~~ios
      R1(config)# interface g0/0
      R1(config-if)# ip address 192.168.10.65 255.255.255.192
      R1(config-if)# no shutdown
      ~~~
      IOS rejects host bits that make the address the network or broadcast:
      ~~~ios
      R1(config-if)# ip address 192.168.10.64 255.255.255.192
      Bad mask /26 for address 192.168.10.64
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show ip interface brief
      R1# show ip route connected
      C        192.168.10.64/26 is directly connected, GigabitEthernet0/0
      L        192.168.10.65/32 is directly connected, GigabitEthernet0/0
      ~~~
      The «C» route shows the network address the router calculated; the «L» (local) route is the interface's own address as a /32.
    `,
    troubleshoot: `
      - Host configured with the network or broadcast address → it cannot communicate correctly.
      - Gateway outside the host's subnet (e.g. host 192.168.10.70/26, gateway 192.168.10.1) → remote traffic fails. Windows warns but allows it.
      - Mismatched masks between hosts and router interface → partial reachability.
    `,
    traps: [
      'Usable hosts = 2^h − **2**, except /31 (2 usable on point-to-point links) and /32.',
      'The network address and broadcast cannot be assigned to hosts.',
      'When the interesting octet is the 3rd, the broadcast ends in .255 and the network ends in .0 — do not stop at the third octet.',
      'A /24 has 254 usable hosts, not 256.',
    ],
    quiz: [
      q('sm1', 'S', 'What is the broadcast address of 10.1.1.100/27?', [['10.1.1.127', 'Block 32: subnets .96–.127 → broadcast .127.'], ['10.1.1.255', 'That would be the broadcast of a /24.'], ['10.1.1.111', '.111 is inside the .96 subnet, not its end.'], ['10.1.1.96', '.96 is the network address.']], 0),
      q('sm2', 'S', 'How many usable host addresses does a /23 provide?', [['254', 'That is a /24.'], ['510', '32 − 23 = 9 host bits → 2⁹ − 2 = 510.'], ['512', 'Total addresses; subtract network and broadcast.'], ['1022', 'That is a /22.']], 1),
      q('sm3', 'S', 'Which address is a valid host in 172.16.32.0/20?', [['172.16.32.0', 'Network address.'], ['172.16.47.255', 'Broadcast address.'], ['172.16.48.1', 'Outside the range (next subnet starts at .48.0).'], ['172.16.40.0', 'Valid: 172.16.32.1 – 172.16.47.254 includes 172.16.40.0 (its last octet is 0, but host bits are not all zero).']], 3),
      q('sm4', 'S', 'Which prefix corresponds to the mask 255.255.255.248?', [['/27', '/27 = .224.'], ['/28', '/28 = .240.'], ['/29', '248 = 5 ones → 24 + 5 = /29.'], ['/30', '/30 = .252.']], 2),
    ],
    drag: [match('smd1', 'S', 'Match each prefix to the number of usable hosts.', [['/25', '126'], ['/26', '62'], ['/27', '30'], ['/28', '14'], ['/29', '6'], ['/30', '2']], 'Each extra prefix bit halves the block: 128, 64, 32, 16, 8, 4 → minus 2.')],
    lab: { task: 'For each address find network, first host, last host, broadcast and usable hosts: (a) 192.168.5.130/25 (b) 10.10.10.10/30 (c) 172.20.99.1/19.', solution: '(a) 192.168.5.128, .129, .254, .255, 126. (b) 10.10.10.8, .9, .10, .11, 2. (c) Block 32 in octet 3 → 172.20.96.0, 172.20.96.1, 172.20.127.254, 172.20.127.255, 8190.', link: { label: 'Check with the calculator', to: '#subnetting' } },
    summary: ['Network = address AND mask; broadcast = network with all host bits 1.', 'Usable = 2^h − 2 (exceptions /31, /32).', 'Block size = 256 − mask octet; networks are multiples of the block.', 'Memorise /24–/30 masks and host counts.'],
    cards: [['Usable hosts in /28', '14.'], ['Mask for /27', '255.255.255.224.'], ['Network of 192.168.1.200/26', '192.168.1.192.'], ['Broadcast of 172.16.45.200/20', '172.16.47.255.']],
    refs: [rfc(950, 'Internet Standard Subnetting Procedure'), rfc(4632, 'CIDR'), rfc(3021, 'Using 31-Bit Prefixes on IPv4 Point-to-Point Links')],
  },
  {
    id: 's-subnetting', domain: 'S', title: 'Subnetting 3 — Dividing a network into subnets', objectives: ['1.3'], scope: 'exam', minutes: 45,
    learn: ['Borrow host bits to create subnets', 'Calculate number of subnets (2^s) and hosts per subnet (2^h − 2)', 'Choose a mask that meets subnet and host requirements', 'List all subnets of a design quickly'],
    intuition: `
      You own one long street (a /24) and want separate streets for Sales, HR and IT. You **borrow** some digits from the house numbers to become part of the street name. Each borrowed bit **doubles** the number of streets and **halves** the houses on each.
    `,
    technical: `
      ### Borrowing bits
      Starting from a network with prefix *P*, borrowing *s* bits gives a new prefix *P + s*:
      - **Number of subnets = 2^s**
      - **Host bits left h = 32 − (P + s)**, usable hosts per subnet = **2^h − 2**.
      Modern IOS allows the first ("subnet zero") and last subnets to be used (the old "2^s − 2 subnets" rule is obsolete; «ip subnet-zero» is default).

      ### Example 1 — by number of subnets
      **Split 192.168.1.0/24 into at least 5 subnets.**
      - 2² = 4 (too few), 2³ = 8 ≥ 5 → borrow **3** bits → **/27**.
      - Block size 256 − 224 = **32**. Subnets: .0, .32, .64, .96, .128, .160, .192, .224 (8 subnets), each with **30** usable hosts.

      ### Example 2 — by number of hosts
      **Each subnet needs 500 hosts. Starting from 172.16.0.0/16, which mask?**
      - 2^h − 2 ≥ 500 → h = 9 (510). Prefix = 32 − 9 = **/23** (255.255.254.0).
      - Subnets: 172.16.0.0, 172.16.2.0, 172.16.4.0 … (block 2 in octet 3) → 2⁷ = 128 subnets.

      ### Example 3 — both constraints
      **10.0.0.0/8, need 1000 subnets with at least 60 hosts each.**
      - Subnets: 2^s ≥ 1000 → s = 10 → /18 would be the shortest mask meeting that.
      - Hosts: 2^h − 2 ≥ 60 → h = 6 → longest allowed prefix /26.
      - Any prefix from **/18 to /26** works; choose based on growth (e.g. /24 for simplicity: 65,536 subnets, 254 hosts).

      ### Listing subnets in a non-last octet
      172.16.0.0/16 subnetted to /20 → block 16 in octet 3: 172.16.**0**.0, 172.16.**16**.0, 172.16.**32**.0 … 172.16.**240**.0 (16 subnets). The broadcast of 172.16.16.0/20 is 172.16.31.255.

      ### "Which subnet is this host in?" — the 10-second method
      1. Interesting octet and block size from the mask.
      2. Largest multiple of block ≤ the address octet → network.
      3. Next multiple − 1 → broadcast (all later octets 255).

      ### Why it works
      Borrowing a bit means one more bit must match for two addresses to be "on the same subnet". Each mask value 128, 192, 224… is exactly the set of addresses whose first 1, 2, 3… host-octet bits match, and the multiples of the block size are precisely the octet values whose remaining (host) bits are all zero — i.e., network addresses.
    `,
    visual: { widget: 'subnetpractice', caption: 'Unlimited randomly generated questions at three difficulty levels, with hints and a full worked answer.' },
    realWorld: `
      A company receives 10.20.0.0/16 for a new site. The designer allocates /24s per VLAN (users, voice, printers, Wi-Fi, management), /30 or /31 for router links, and /32 loopbacks — and reserves contiguous blocks so routes can be **summarised** later (e.g. advertise 10.20.0.0/16 to HQ instead of 40 individual routes).
    `,
    packet: `
      Each subnet becomes a separate **broadcast domain** (usually one VLAN) and a separate entry in routing tables. Traffic between subnets must be routed — by a router or a Layer 3 switch SVI acting as the default gateway for that subnet.
    `,
    config: `
      Applying a subnet design to a Layer 3 switch:
      ~~~ios
      SW1(config)# ip routing
      SW1(config)# interface vlan 10
      SW1(config-if)# ip address 192.168.1.1 255.255.255.224      ! 192.168.1.0/27
      SW1(config-if)# interface vlan 20
      SW1(config-if)# ip address 192.168.1.33 255.255.255.224     ! 192.168.1.32/27
      SW1(config-if)# interface vlan 30
      SW1(config-if)# ip address 192.168.1.65 255.255.255.224     ! 192.168.1.64/27
      ~~~
      IOS refuses overlapping subnets on two interfaces: «% 192.168.1.0 overlaps with Vlan10».
    `,
    verify: `
      ~~~ios
      SW1# show ip route connected
            192.168.1.0/24 is variably subnetted, 6 subnets, 2 masks
      C        192.168.1.0/27 is directly connected, Vlan10
      L        192.168.1.1/32 is directly connected, Vlan10
      C        192.168.1.32/27 is directly connected, Vlan20
      ...
      ~~~
      "variably subnetted, 2 masks" appears because the /32 local routes count as a second mask.
    `,
    troubleshoot: `
      - Overlapping subnets assigned to two locations → routing ambiguity; LPM may send traffic the wrong way.
      - Running out of addresses in one subnet while others are nearly empty → consider VLSM (next lesson).
      - DHCP scope larger than the interface subnet → offers that clients cannot use.
    `,
    traps: [
      'Subnets = 2^s (subnet zero is allowed); hosts = 2^h − 2.',
      'When asked for "the mask that provides the MOST subnets while supporting N hosts", choose the **longest** prefix that still fits the hosts.',
      'When asked for "the MOST hosts per subnet while giving N subnets", choose the **shortest** prefix that still yields N subnets.',
    ],
    quiz: [
      q('ss1', 'S', 'You need at least 6 subnets from 192.168.50.0/24 with the most hosts per subnet. Which mask?', [['255.255.255.192', '/26 gives only 4 subnets.'], ['255.255.255.224', '/27 gives 8 subnets (≥ 6) with 30 hosts — the most hosts possible while meeting 6 subnets.'], ['255.255.255.240', '/28 gives 16 subnets but only 14 hosts — not the maximum hosts.'], ['255.255.255.248', '/29 gives 6 hosts — far fewer than possible.']], 1),
      q('ss2', 'S', 'Each subnet must support 200 hosts. Which prefix provides the most subnets?', [['/23', '/23 gives 510 hosts — more than needed, fewer subnets.'], ['/24', '254 hosts ≥ 200; the longest prefix that fits, so the most subnets.'], ['/25', '/25 gives only 126 hosts.'], ['/22', '/22 wastes even more addresses.']], 1),
      q('ss3', 'S', 'Which subnet does 10.4.70.9/18 belong to?', [['10.4.0.0', '/18 → block 64 in octet 3: 0–63, 64–127. 70 is in 64.'], ['10.4.64.0', 'Correct: 10.4.64.0 – 10.4.127.255.'], ['10.4.70.0', 'That would be the subnet for a /24.'], ['10.4.128.0', '128 is the next block.']], 1),
    ],
    drag: [order('ssd1', 'S', 'Order the steps to find the subnet of an address using the block-size method.', ['Identify the interesting octet of the mask', 'Compute block size = 256 − mask octet', 'Find the largest multiple of the block ≤ the address octet', 'Set later octets to 0 for the network address', 'Next multiple − 1 (later octets 255) gives the broadcast'], 'This works for any octet, not only the last.')],
    lab: { task: 'Subnet 172.31.0.0/16 to give each building at least 1,000 hosts. State the prefix, the number of subnets, and list the first three subnets with their broadcast addresses.', solution: '2^h − 2 ≥ 1000 → h = 10 → /22 (255.255.252.0), 2⁶ = 64 subnets. 172.31.0.0 (bc 172.31.3.255), 172.31.4.0 (bc 172.31.7.255), 172.31.8.0 (bc 172.31.11.255).', link: { label: 'Practise more', to: '#subnetting' } },
    summary: ['Borrow s bits → 2^s subnets; remaining h bits → 2^h − 2 hosts.', 'Most subnets for N hosts = longest prefix that fits N; most hosts for N subnets = shortest prefix giving N.', 'Block size lists the subnets in the interesting octet.'],
    cards: [['Borrowing 4 bits from a /24 gives…', '16 subnets of /28, 14 hosts each.'], ['Prefix for at least 500 hosts', '/23 (510).'], ['Subnet of 10.4.70.9/18', '10.4.64.0/18.']],
    refs: [rfc(950, 'Internet Standard Subnetting Procedure'), rfc(4632, 'CIDR')],
  },
  {
    id: 's-vlsm', domain: 'S', title: 'Subnetting 4 — VLSM, private ranges, wildcard masks and summarisation', objectives: ['1.3', '4.6'], scope: 'exam', minutes: 45,
    learn: ['Design an addressing plan with VLSM', 'Know the RFC 1918 private ranges and other special ranges', 'Convert masks to wildcard masks', 'Summarise contiguous subnets into one route'],
    intuition: `
      Fixed-length subnetting gives every department the same-size room, even the broom cupboard. **VLSM** (Variable-Length Subnet Masking) lets you cut big rooms for big teams and tiny rooms for two-person point-to-point links, from the same building, without overlap — as long as you place the **largest rooms first**.
    `,
    technical: `
      ### VLSM procedure
      1. List requirements and sort **largest first**.
      2. For each, choose the smallest block that fits (hosts + 2, rounded up to a power of two).
      3. Allocate from the start of the free space, keeping each block on a boundary that is a multiple of its size.
      4. Continue with the next requirement at the next free boundary.

      **Example: 192.168.1.0/24** for Sales 100, Eng 50, Guests 25, Mgmt 10, two WAN links of 2:
      | Subnet | Needed | Block | Prefix | Network | Range | Broadcast |
      |---|---|---|---|---|---|---|
      | Sales | 100 | 128 | /25 | 192.168.1.0 | .1–.126 | .127 |
      | Eng | 50 | 64 | /26 | 192.168.1.128 | .129–.190 | .191 |
      | Guests | 25 | 32 | /27 | 192.168.1.192 | .193–.222 | .223 |
      | Mgmt | 10 | 16 | /28 | 192.168.1.224 | .225–.238 | .239 |
      | WAN-1 | 2 | 4 | /30 | 192.168.1.240 | .241–.242 | .243 |
      | WAN-2 | 2 | 4 | /30 | 192.168.1.244 | .245–.246 | .247 |
      Free: 192.168.1.248/29 for future links or loopbacks.

      ### Public vs private and special IPv4 ranges
      | Range | Use |
      |---|---|
      | **10.0.0.0/8** | Private (RFC 1918) |
      | **172.16.0.0/12** (172.16.0.0 – 172.31.255.255) | Private (RFC 1918) |
      | **192.168.0.0/16** | Private (RFC 1918) |
      | 100.64.0.0/10 | Shared address space for carrier-grade NAT (RFC 6598) |
      | 127.0.0.0/8 | Loopback |
      | 169.254.0.0/16 | Link-local / **APIPA** (no DHCP answer) |
      | 224.0.0.0/4 | Multicast |
      | 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 | Documentation (TEST-NET-1/2/3) |
      Private addresses are not routed on the Internet; reaching the Internet requires **NAT/PAT**.

      ### Wildcard masks
      A **wildcard mask** tells ACLs and OSPF which bits must match: **0 = must match, 1 = ignore**. For a subnet, wildcard = **255.255.255.255 − subnet mask**.
      | Subnet mask | Wildcard |
      |---|---|
      | 255.255.255.0 (/24) | 0.0.0.255 |
      | 255.255.255.192 (/26) | 0.0.0.63 |
      | 255.255.255.252 (/30) | 0.0.0.3 |
      | 255.255.240.0 (/20) | 0.0.15.255 |
      | 255.255.255.255 (host) | 0.0.0.0 (keyword «host») |
      | 0.0.0.0 (everything) | 255.255.255.255 (keyword «any») |
      Wildcards need not be contiguous (e.g. 0.0.1.255 or matching only odd addresses), but on the CCNA you mostly use the subnet-inverse form.

      ### Route summarisation (supernetting)
      Contiguous subnets can be advertised as one shorter prefix if they share leading bits. 172.16.0.0/24 through 172.16.3.0/24 → the third octets 0, 1, 2, 3 are 000000**00**–000000**11**; the first 22 bits match → **172.16.0.0/22**. Summaries shrink routing tables and hide instability, but a summary must not include networks that are located elsewhere.
    `,
    visual: { widget: 'vlsm', caption: 'Edit the base network and requirements: the planner allocates largest-first and shows every subnet. Use the wildcard explorer below it on the Subnetting page.' },
    realWorld: `
      Enterprise IP plans reserve, for example, 10.<site>.0.0/16 per site, then use VLSM inside it: /24 per user VLAN, /26 for printers, /31 for router links, /32 loopbacks. A clean plan makes ACLs and summaries short: "permit 10.20.0.0 0.0.255.255" covers an entire site.
    `,
    packet: `
      A router that receives a packet for 172.16.2.50 with only the summary 172.16.0.0/22 in its table still matches it (LPM), and forwards toward the summarising router, which holds the specific /24.
    `,
    config: `
      Wildcards in ACLs and OSPF:
      ~~~ios
      R1(config)# access-list 10 permit 192.168.1.128 0.0.0.63      ! Eng /26
      R1(config)# router ospf 1
      R1(config-router)# network 192.168.1.240 0.0.0.3 area 0         ! WAN-1 /30
      R1(config-router)# network 10.0.0.0 0.255.255.255 area 0        ! every 10.x interface
      ~~~
      Static summary route toward a branch:
      ~~~ios
      HQ(config)# ip route 172.16.0.0 255.255.252.0 10.0.0.2
      ~~~
    `,
    verify: `
      «show access-lists» shows each entry with "wildcard bits"; «show ip protocols» lists OSPF network statements; «show ip route 172.16.2.50» shows which entry matches a destination.
    `,
    troubleshoot: `
      - VLSM overlap (e.g. allocating a /26 that starts inside an earlier /25) → duplicate subnets; always allocate largest first on proper boundaries.
      - Using a subnet mask instead of a wildcard in an ACL or OSPF network command (e.g. «0.0.0.255» vs «255.255.255.0») → matches the wrong addresses. IOS accepts it silently!
      - 169.254.x.x on a client → DHCP failed (see 1.7).
    `,
    traps: [
      '172.16.0.0/**12** is private (172.16–172.31); 172.32.0.0 is public.',
      'Wildcard 0 = **match**, 1 = **ignore** — the inverse of a subnet mask.',
      'VLSM: allocate the **largest** subnets first.',
      'A summary must cover only contiguous subnets reachable through the same next hop.',
    ],
    quiz: [
      q('sv1', 'S', 'Which address is private (RFC 1918)?', [['172.32.10.1', '172.32 is outside 172.16.0.0/12 (which ends at 172.31.255.255).'], ['192.169.1.1', '192.169 is public.'], ['172.20.5.5', 'Inside 172.16.0.0/12.'], ['100.64.1.1', '100.64.0.0/10 is CGNAT shared space (RFC 6598), not RFC 1918.']], 2),
      q('sv2', 'S', 'What wildcard mask matches the subnet 10.10.16.0/20?', [['0.0.15.255', '255.255.255.255 − 255.255.240.0 = 0.0.15.255.'], ['0.0.16.255', '16 is not a valid inverse-mask value here.'], ['255.255.240.0', 'That is the subnet mask, not the wildcard.'], ['0.0.0.255', 'That matches only a /24.']], 0),
      q('sv3', 'S', 'Which single route summarises 10.1.4.0/24, 10.1.5.0/24, 10.1.6.0/24 and 10.1.7.0/24?', [['10.1.4.0/22', '4–7 = 000001xx → 22 common bits → 10.1.4.0/22.'], ['10.1.0.0/21', 'Valid but also includes 10.1.0.0–10.1.3.255 — not the tightest summary.'], ['10.1.4.0/23', 'Covers only .4 and .5.'], ['10.1.4.0/24', 'Covers only one subnet.']], 0),
      q('sv4', 'S', 'Using VLSM on 192.168.10.0/24, you allocate a /25 for 120 hosts first. Where does the next subnet for 60 hosts start?', [['192.168.10.64', 'That is inside the /25 (0–127).'], ['192.168.10.128', 'Correct: the next free boundary after the /25 is .128, and .128 is a valid /26 boundary.'], ['192.168.10.126', 'Not a /26 boundary.'], ['192.168.10.192', 'Valid boundary but wastes 128–191.']], 1),
    ],
    drag: [match('svd1', 'S', 'Match each range to its purpose.', [['10.0.0.0/8', 'RFC 1918 private'], ['169.254.0.0/16', 'APIPA / link-local'], ['127.0.0.0/8', 'Loopback'], ['224.0.0.0/4', 'Multicast'], ['100.64.0.0/10', 'Carrier-grade NAT shared space'], ['203.0.113.0/24', 'Documentation (TEST-NET-3)']], 'All of these are reserved and must not be used as ordinary public host addresses.')],
    lab: { task: 'Using 10.50.0.0/24, design VLSM for: Users 60, Voice 30, Servers 12, three router links. List network/prefix for each.', solution: 'Users /26 10.50.0.0 (.1–.62); Voice /27 10.50.0.64 (.65–.94); Servers /28 10.50.0.96 (.97–.110); Links /30 10.50.0.112, 10.50.0.116, 10.50.0.120 (or /31s 10.50.0.112, .114, .116). Free from 10.50.0.124 onward.', link: { label: 'Check with the VLSM planner', to: '#subnetting' } },
    summary: ['VLSM: largest first, aligned boundaries, no overlaps.', 'Private: 10/8, 172.16/12, 192.168/16. APIPA 169.254/16. CGNAT 100.64/10.', 'Wildcard = 255.255.255.255 − mask; 0 = match.', 'Summarise contiguous blocks by finding common leading bits.'],
    cards: [['Wildcard for /27', '0.0.0.31.'], ['Private range in 172.x', '172.16.0.0 – 172.31.255.255 (/12).'], ['Summary of 192.168.0.0/24 – 192.168.3.0/24', '192.168.0.0/22.']],
    refs: [rfc(1918, 'Address Allocation for Private Internets'), rfc(6598, 'Shared Address Space'), rfc(5737, 'IPv4 Address Blocks Reserved for Documentation'), rfc(3927, 'Dynamic Configuration of IPv4 Link-Local Addresses')],
  },
];
