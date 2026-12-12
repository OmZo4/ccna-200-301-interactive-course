import type { StaticTopo, TroubleLab } from '../types';

const t = (nodes: StaticTopo['nodes'], links: StaticTopo['links'], w = 760, h = 300): StaticTopo => ({ w, h, nodes, links });

export const LABS: TroubleLab[] = [
  // 1
  {
    id: 'no-internet', title: 'A PC cannot access the Internet', difficulty: 'Easy', objectives: ['1.3', '1.6'],
    topo: t([
      { id: 'PC1', label: 'PC1', kind: 'pc', x: 70, y: 150, sub: '192.168.10.25' },
      { id: 'SW1', label: 'SW1', kind: 'switch', x: 250, y: 150 },
      { id: 'R1', label: 'R1', kind: 'router', x: 440, y: 150, sub: 'G0/0 .1' },
      { id: 'ISP', label: 'Internet', kind: 'cloud', x: 650, y: 150 },
    ], [{ id: 'a', a: 'PC1', b: 'SW1' }, { id: 'b', a: 'SW1', b: 'R1', bPort: 'G0/0' }, { id: 'c', a: 'R1', b: 'ISP', aPort: 'G0/1', style: 'wan' }]),
    symptoms: 'The user of **PC1** says "the Internet is down". Other users in the same office are browsing normally. PC1 was recently re-imaged by a technician who configured a static address.',
    outputs: {
      PC1: {
        'ipconfig /all': 'Ethernet adapter Ethernet:\n   Physical Address. . . . . . . . . : 00-50-79-66-68-25\n   DHCP Enabled. . . . . . . . . . . : No\n   IPv4 Address. . . . . . . . . . . : 192.168.10.25(Preferred)\n   Subnet Mask . . . . . . . . . . . : 255.255.255.0\n   Default Gateway . . . . . . . . . : 192.168.1.1\n   DNS Servers . . . . . . . . . . . : 10.99.0.53',
        'ping 192.168.10.1': 'Pinging 192.168.10.1 with 32 bytes of data:\nReply from 192.168.10.1: bytes=32 time<1ms TTL=255\nReply from 192.168.10.1: bytes=32 time<1ms TTL=255\nReply from 192.168.10.1: bytes=32 time<1ms TTL=255\nReply from 192.168.10.1: bytes=32 time<1ms TTL=255',
        'ping 8.8.8.8': 'Pinging 8.8.8.8 with 32 bytes of data:\nPING: transmit failed. General failure.\nPING: transmit failed. General failure.\nPING: transmit failed. General failure.\nPING: transmit failed. General failure.',
        'route print': 'IPv4 Route Table\n===========================================================================\nActive Routes:\nNetwork Destination        Netmask          Gateway       Interface  Metric\n          0.0.0.0          0.0.0.0      192.168.1.1   192.168.10.25    281\n     192.168.10.0    255.255.255.0         On-link    192.168.10.25    281',
        'tracert 8.8.8.8': 'Tracing route to 8.8.8.8 over a maximum of 30 hops\n  1  Transmit error: code 1231.\nTrace complete.',
      },
      R1: {
        'show ip interface brief': 'Interface              IP-Address      OK? Method Status                Protocol\nGigabitEthernet0/0     192.168.10.1    YES manual up                    up\nGigabitEthernet0/1     203.0.113.2     YES manual up                    up',
        'show ip route': 'Gateway of last resort is 203.0.113.1 to network 0.0.0.0\n\nS*    0.0.0.0/0 [1/0] via 203.0.113.1\n      192.168.10.0/24 is variably subnetted, 2 subnets, 2 masks\nC        192.168.10.0/24 is directly connected, GigabitEthernet0/0\nL        192.168.10.1/32 is directly connected, GigabitEthernet0/0\n      203.0.113.0/24 is variably subnetted, 2 subnets, 2 masks\nC        203.0.113.0/30 is directly connected, GigabitEthernet0/1\nL        203.0.113.2/32 is directly connected, GigabitEthernet0/1',
        'show ip nat translations': 'Pro Inside global         Inside local          Outside local         Outside global\ntcp 203.0.113.2:51022     192.168.10.31:51022   142.250.75.14:443     142.250.75.14:443\ntcp 203.0.113.2:51870     192.168.10.44:51870   151.101.1.69:443      151.101.1.69:443',
      },
    },
    causes: [
      { t: 'R1 has no default route to the ISP', why: 'R1 has «S* 0.0.0.0/0 via 203.0.113.1» and other users are translated by NAT, so the edge works.' },
      { t: 'PC1\'s default gateway (192.168.1.1) is not in its subnet', why: 'Correct. 192.168.1.1 is outside 192.168.10.0/24, so Windows cannot send to it ("General failure", transmit error 1231). The real gateway is 192.168.10.1.' },
      { t: 'NAT is missing on R1', why: 'Other hosts appear in the NAT table, so PAT works.' },
      { t: 'The DNS server is wrong', why: 'Even a ping to an IP (8.8.8.8) fails, so the problem is below DNS.' },
    ],
    correct: 1,
    hints: ['Other users work — focus on PC1 itself.', 'Compare the PC\'s gateway with its own subnet.', 'Windows "General failure" often means it has no usable route/next hop.'],
    solution: 'PC1 was configured with default gateway **192.168.1.1**, which is not in its subnet 192.168.10.0/24. Local traffic works (it can ping 192.168.10.1 directly), but remote traffic has no valid next hop. Set the gateway to **192.168.10.1** (or re-enable DHCP).',
    fix: 'Windows (PowerShell, admin):\nRemove-NetRoute -InterfaceAlias "Ethernet" -DestinationPrefix 0.0.0.0/0 -Confirm:$false\nNew-NetRoute -InterfaceAlias "Ethernet" -DestinationPrefix 0.0.0.0/0 -NextHop 192.168.10.1\n! or simply: netsh interface ip set address "Ethernet" dhcp',
    why: 'A host decides "local vs remote" with its own mask and sends remote traffic to the gateway, which must be reachable on the local subnet. A typo in a static configuration is one of the most common single-user faults (objective 1.3/1.6).',
  },
  // 2
  {
    id: 'same-vlan', title: 'Two PCs in the same VLAN cannot communicate', difficulty: 'Easy', objectives: ['2.1', '2.4'],
    topo: t([
      { id: 'PCA', label: 'PC-A', kind: 'pc', x: 70, y: 220, sub: '10.10.10.11 VLAN 10' },
      { id: 'SW1', label: 'SW1', kind: 'switch', x: 250, y: 120 },
      { id: 'SW2', label: 'SW2', kind: 'switch', x: 510, y: 120 },
      { id: 'PCB', label: 'PC-B', kind: 'pc', x: 690, y: 220, sub: '10.10.10.12 VLAN 10' },
    ], [{ id: 'a', a: 'PCA', b: 'SW1', bPort: 'Gi0/5' }, { id: 't', a: 'SW1', b: 'SW2', aPort: 'Gi0/24', bPort: 'Gi0/24', style: 'trunk' }, { id: 'b', a: 'SW2', b: 'PCB', aPort: 'Gi0/7' }]),
    symptoms: 'PC-A and PC-B are both supposed to be in **VLAN 10** (10.10.10.0/24). They cannot ping each other. Both have link lights. The trunk between SW1 and SW2 works for other VLANs.',
    outputs: {
      SW1: {
        'show vlan brief': 'VLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------\n1    default                          active    Gi0/1, Gi0/2\n10   SALES                            active    Gi0/5, Gi0/6\n20   ENG                              active    Gi0/8',
        'show interfaces trunk': 'Port        Mode             Encapsulation  Status        Native vlan\nGi0/24      on               802.1q         trunking      1\n\nPort        Vlans allowed on trunk\nGi0/24      1-4094\n\nPort        Vlans allowed and active in management domain\nGi0/24      1,10,20\n\nPort        Vlans in spanning tree forwarding state and not pruned\nGi0/24      1,10,20',
        'show mac address-table vlan 10': 'Vlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n  10    0050.7966.0a0a    DYNAMIC     Gi0/5',
      },
      SW2: {
        'show vlan brief': 'VLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------\n1    default                          active    Gi0/1, Gi0/2, Gi0/3\n10   SALES                            active    Gi0/6\n20   ENG                              active    Gi0/7, Gi0/8',
        'show interfaces g0/7 switchport': 'Name: Gi0/7\nSwitchport: Enabled\nAdministrative Mode: static access\nOperational Mode: static access\nAccess Mode VLAN: 20 (ENG)\nTrunking Native Mode VLAN: 1 (default)\nVoice VLAN: none',
        'show interfaces trunk': 'Port        Mode             Encapsulation  Status        Native vlan\nGi0/24      on               802.1q         trunking      1\n\nPort        Vlans allowed on trunk\nGi0/24      1-4094\n\nPort        Vlans allowed and active in management domain\nGi0/24      1,10,20',
        'show mac address-table vlan 10': 'Vlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n  10    0050.7966.0a0a    DYNAMIC     Gi0/24',
      },
      PCB: { 'ipconfig': 'IPv4 Address. . . . . . . . . . . : 10.10.10.12\nSubnet Mask . . . . . . . . . . . : 255.255.255.0\nDefault Gateway . . . . . . . . . : 10.10.10.1' },
    },
    causes: [
      { t: 'VLAN 10 is not allowed on the trunk', why: 'Both trunks allow 1-4094 and VLAN 10 is active; PC-A\'s MAC is even learned on SW2 Gi0/24 in VLAN 10.' },
      { t: 'SW2 Gi0/7 (PC-B) is an access port in VLAN 20 instead of VLAN 10', why: 'Correct — «show interfaces g0/7 switchport» shows Access Mode VLAN 20.' },
      { t: 'Native VLAN mismatch', why: 'Both sides use native VLAN 1.' },
      { t: 'PC-B has the wrong subnet mask', why: 'PC-B\'s IP settings are correct for 10.10.10.0/24.' },
    ],
    correct: 1,
    hints: ['Check where each PC\'s MAC address appears.', 'PC-B\'s port number is Gi0/7 — in which VLAN is Gi0/7 on SW2?'],
    solution: 'PC-B is connected to **SW2 Gi0/7**, which is an access port in **VLAN 20**. Frames from PC-B are placed in VLAN 20 and can never reach VLAN 10. Move the port to VLAN 10.',
    fix: 'SW2(config)# interface g0/7\nSW2(config-if)# switchport mode access\nSW2(config-if)# switchport access vlan 10\nSW2# show vlan brief',
    why: 'An access port\'s VLAN determines the broadcast domain of everything plugged into it. "Same subnet" on the hosts means nothing if the switch ports are in different VLANs.',
  },
  // 3
  {
    id: 'trunk-vlan20', title: 'A trunk is not carrying VLAN 20', difficulty: 'Medium', objectives: ['2.1'],
    topo: t([
      { id: 'PC1', label: 'PC (VLAN 20)', kind: 'pc', x: 80, y: 220 },
      { id: 'ASW1', label: 'ASW1', kind: 'switch', x: 250, y: 120 },
      { id: 'DSW1', label: 'DSW1', kind: 'l3switch', x: 520, y: 120, sub: 'SVI Vlan20 .1' },
      { id: 'PC2', label: 'PC (VLAN 10)', kind: 'pc', x: 80, y: 60 },
    ], [{ id: 'a', a: 'PC1', b: 'ASW1' }, { id: 'c', a: 'PC2', b: 'ASW1' }, { id: 't', a: 'ASW1', b: 'DSW1', aPort: 'Gi0/48', bPort: 'Gi1/0/10', style: 'trunk' }]),
    symptoms: 'After a change last night, users in **VLAN 20** on ASW1 cannot reach their gateway 10.20.0.1 on DSW1 and get APIPA addresses. Users in VLAN 10 on the same switch are fine.',
    outputs: {
      ASW1: {
        'show interfaces trunk': 'Port        Mode             Encapsulation  Status        Native vlan\nGi0/48      on               802.1q         trunking      999\n\nPort        Vlans allowed on trunk\nGi0/48      10,20,999\n\nPort        Vlans allowed and active in management domain\nGi0/48      10,20,999\n\nPort        Vlans in spanning tree forwarding state and not pruned\nGi0/48      10,20,999',
        'show vlan brief': 'VLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------\n1    default                          active    \n10   USERS                            active    Gi0/1-20\n20   VOICE-DATA                       active    Gi0/21-40\n999  NATIVE                           active',
      },
      DSW1: {
        'show interfaces trunk': 'Port        Mode             Encapsulation  Status        Native vlan\nGi1/0/10    on               802.1q         trunking      999\n\nPort        Vlans allowed on trunk\nGi1/0/10    10\n\nPort        Vlans allowed and active in management domain\nGi1/0/10    10\n\nPort        Vlans in spanning tree forwarding state and not pruned\nGi1/0/10    10',
        'show running-config interface g1/0/10': 'interface GigabitEthernet1/0/10\n description Uplink to ASW1\n switchport trunk native vlan 999\n switchport trunk allowed vlan 10\n switchport mode trunk\nend',
        'show ip interface brief | include Vlan': 'Vlan10                 10.10.0.1       YES manual up                    up\nVlan20                 10.20.0.1       YES manual up                    up',
        'show logging | include CONFIG': '*Dec 11 23:14:02: %SYS-5-CONFIG_I: Configured from console by jdoe on vty0 (10.99.0.15)',
      },
    },
    causes: [
      { t: 'VLAN 20 does not exist on ASW1', why: 'ASW1 shows VLAN 20 active.' },
      { t: 'DSW1\'s trunk allowed list was replaced with only VLAN 10 (missing "add")', why: 'Correct — DSW1 Gi1/0/10 allows only 10; someone typed «switchport trunk allowed vlan 10» instead of «add».' },
      { t: 'Native VLAN mismatch', why: 'Both use 999.' },
      { t: 'SVI Vlan20 is down', why: 'Vlan20 is up/up (other ports or the default autostate keep it up).' },
    ],
    correct: 1,
    hints: ['Compare the "allowed on trunk" line on both ends.', 'What does «switchport trunk allowed vlan X» do without the keyword add?'],
    solution: 'On DSW1 Gi1/0/10 the allowed list is **10 only** (also 999 is missing). Frames tagged VLAN 20 from ASW1 are dropped by DSW1. The change last night replaced the list instead of adding to it.',
    fix: 'DSW1(config)# interface g1/0/10\nDSW1(config-if)# switchport trunk allowed vlan 10,20,999\nDSW1# show interfaces trunk',
    why: '«switchport trunk allowed vlan <list>» **replaces** the allowed list. Use «switchport trunk allowed vlan add <vlan>» for incremental changes. A VLAN must be allowed **and active** on both ends to cross a trunk.',
  },
  // 4
  {
    id: 'etherchannel', title: 'An EtherChannel is not forming', difficulty: 'Medium', objectives: ['2.1'],
    topo: t([
      { id: 'SW1', label: 'SW1', kind: 'switch', x: 200, y: 150 },
      { id: 'SW2', label: 'SW2', kind: 'switch', x: 560, y: 150 },
    ], [{ id: 'po', a: 'SW1', b: 'SW2', lanes: 2, label: 'Gi0/1-2 ↔ Gi0/1-2' }]),
    symptoms: 'A new 2-link bundle between SW1 and SW2 should form **Port-channel 1** (trunk). STP is blocking one of the two links and «show etherchannel summary» shows the bundle is not in use.',
    outputs: {
      SW1: {
        'show etherchannel summary': 'Flags:  D - down        P - bundled in port-channel\n        I - stand-alone s - suspended\n        S - Layer2      U - in use\n\nGroup  Port-channel  Protocol    Ports\n------+-------------+-----------+-----------------------------------------------\n1      Po1(SD)         LACP      Gi0/1(I)    Gi0/2(I)',
        'show running-config interface g0/1': 'interface GigabitEthernet0/1\n switchport mode trunk\n channel-group 1 mode passive\nend',
        'show lacp neighbor': 'Flags:  S - Device is requesting Slow LACPDUs\n        A - Device is in Active mode       P - Device is in Passive mode\n\nChannel group 1 neighbors\n(no neighbors found)',
      },
      SW2: {
        'show etherchannel summary': 'Group  Port-channel  Protocol    Ports\n------+-------------+-----------+-----------------------------------------------\n1      Po1(SD)         LACP      Gi0/1(I)    Gi0/2(I)',
        'show running-config interface g0/1': 'interface GigabitEthernet0/1\n switchport mode trunk\n channel-group 1 mode passive\nend',
      },
    },
    causes: [
      { t: 'Speed mismatch between members', why: 'No evidence; both ports are identical and stand-alone (I), not suspended (s).' },
      { t: 'Both sides are LACP passive, so neither initiates negotiation', why: 'Correct — passive + passive never forms a bundle; no LACP neighbours are seen.' },
      { t: 'One side uses PAgP', why: 'Both show Protocol LACP.' },
      { t: 'The trunk native VLANs differ', why: 'That would suspend ports, and both have default native VLAN.' },
    ],
    correct: 1,
    hints: ['Look at the channel-group mode on both switches.', 'Which LACP mode actively sends LACPDUs?'],
    solution: 'Both switches use «channel-group 1 mode **passive**». Passive ports only respond to LACPDUs; with nobody initiating, LACP never negotiates and the ports operate stand-alone (I). STP then blocks one of them.',
    fix: 'SW1(config)# interface range g0/1 - 2\nSW1(config-if-range)# channel-group 1 mode active\nSW1# show etherchannel summary\n! expect Po1(SU) with Gi0/1(P) Gi0/2(P)',
    why: 'LACP forms with active–active or active–passive. At least one side must be active. Static «on» only pairs with «on».',
  },
  // 5
  {
    id: 'ospf-stuck', title: 'OSPF neighbours are stuck', difficulty: 'Hard', objectives: ['3.3'],
    topo: t([
      { id: 'R1', label: 'R1', kind: 'router', x: 200, y: 150, sub: 'RID 1.1.1.1' },
      { id: 'R2', label: 'R2', kind: 'router', x: 560, y: 150, sub: 'RID 2.2.2.2' },
    ], [{ id: 'l', a: 'R1', b: 'R2', aPort: 'G0/1', bPort: 'G0/1', label: '10.0.12.0/30' }]),
    symptoms: 'R1 and R2 were just connected through a provider Ethernet circuit. OSPF neighbours appear but never reach FULL, and no OSPF routes are learned.',
    outputs: {
      R1: {
        'show ip ospf neighbor': 'Neighbor ID     Pri   State           Dead Time   Address         Interface\n2.2.2.2           1   EXSTART/DR      00:00:36    10.0.12.2       GigabitEthernet0/1',
        'show ip ospf interface g0/1': 'GigabitEthernet0/1 is up, line protocol is up\n  Internet Address 10.0.12.1/30, Area 0, Attached via Network Statement\n  Process ID 1, Router ID 1.1.1.1, Network Type BROADCAST, Cost: 1\n  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5',
        'show interfaces g0/1 | include MTU': '  MTU 1500 bytes, BW 1000000 Kbit/sec, DLY 10 usec,',
        'show logging | include OSPF': '%OSPF-5-ADJCHG: Process 1, Nbr 2.2.2.2 on GigabitEthernet0/1 from EXSTART to DOWN, Neighbor Down: Too many retransmissions\n%OSPF-5-ADJCHG: Process 1, Nbr 2.2.2.2 on GigabitEthernet0/1 from DOWN to INIT, Received Hello',
      },
      R2: {
        'show ip ospf neighbor': 'Neighbor ID     Pri   State           Dead Time   Address         Interface\n1.1.1.1           1   EXCHANGE/BDR    00:00:33    10.0.12.1       GigabitEthernet0/1',
        'show ip ospf interface g0/1': 'GigabitEthernet0/1 is up, line protocol is up\n  Internet Address 10.0.12.2/30, Area 0, Attached via Network Statement\n  Process ID 10, Router ID 2.2.2.2, Network Type BROADCAST, Cost: 1\n  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5',
        'show interfaces g0/1 | include MTU': '  MTU 1400 bytes, BW 1000000 Kbit/sec, DLY 10 usec,',
        'show running-config interface g0/1': 'interface GigabitEthernet0/1\n ip address 10.0.12.2 255.255.255.252\n mtu 1400\nend',
      },
    },
    causes: [
      { t: 'Area mismatch', why: 'Both are in area 0, and an area mismatch prevents even INIT/2-WAY.' },
      { t: 'Hello/dead timer mismatch', why: 'Both are 10/40.' },
      { t: 'Different OSPF process IDs (1 vs 10)', why: 'Process IDs are locally significant and do not need to match.' },
      { t: 'MTU mismatch (1500 vs 1400)', why: 'Correct — the DBD exchange fails, leaving neighbours in EXSTART/EXCHANGE with "too many retransmissions".' },
    ],
    correct: 3,
    hints: ['Which states are the neighbours stuck in?', 'What is checked during the Database Description exchange?'],
    solution: 'R2 Gi0/1 has «mtu 1400» while R1 uses 1500. OSPF compares the interface MTU in DBD packets; the mismatch prevents the database exchange, leaving R1 in **EXSTART** and R2 in **EXCHANGE**.',
    fix: 'R2(config)# interface g0/1\nR2(config-if)# no mtu          ! back to 1500 (or set both sides to the provider\'s supported value)\nR1# show ip ospf neighbor       ! expect FULL\n! (last resort, not recommended: ip ospf mtu-ignore on both sides)',
    why: 'Neighbours must agree on area, subnet, timers, authentication and stub flags to reach 2-WAY; to synchronise databases (FULL) the MTU must also match. Stuck in ExStart/Exchange = MTU (or duplicate RID).',
  },
  // 6
  {
    id: 'no-default', title: 'A router has no default route', difficulty: 'Medium', objectives: ['3.1', '3.2', '3.3'],
    topo: t([
      { id: 'PC', label: 'Users', kind: 'pc', x: 60, y: 150, sub: '10.1.1.0/24' },
      { id: 'R1', label: 'R1 (branch)', kind: 'router', x: 240, y: 150 },
      { id: 'R2', label: 'R2 (edge)', kind: 'router', x: 470, y: 150 },
      { id: 'ISP', label: 'ISP', kind: 'cloud', x: 680, y: 150 },
    ], [{ id: 'a', a: 'PC', b: 'R1' }, { id: 'b', a: 'R1', b: 'R2', aPort: 'G0/1', bPort: 'G0/1', label: 'OSPF area 0' }, { id: 'c', a: 'R2', b: 'ISP', aPort: 'G0/2', style: 'wan' }]),
    symptoms: 'Users behind **R1** can reach servers at HQ (learned via OSPF) but nothing on the Internet. R2 can ping 8.8.8.8.',
    outputs: {
      R1: {
        'show ip route': 'Gateway of last resort is not set\n\n      10.0.0.0/8 is variably subnetted, 5 subnets, 3 masks\nC        10.0.12.0/30 is directly connected, GigabitEthernet0/1\nL        10.0.12.1/32 is directly connected, GigabitEthernet0/1\nC        10.1.1.0/24 is directly connected, GigabitEthernet0/0\nL        10.1.1.1/32 is directly connected, GigabitEthernet0/0\nO        10.50.0.0/16 [110/2] via 10.0.12.2, 01:12:44, GigabitEthernet0/1',
        'show ip ospf neighbor': 'Neighbor ID     Pri   State           Dead Time   Address         Interface\n2.2.2.2           0   FULL/  -        00:00:34    10.0.12.2       GigabitEthernet0/1',
        'ping 8.8.8.8': 'Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to 8.8.8.8, timeout is 2 seconds:\n.....\nSuccess rate is 0 percent (0/5)',
      },
      R2: {
        'show ip route static': 'S*    0.0.0.0/0 [1/0] via 198.51.100.1',
        'show running-config | section router ospf': 'router ospf 1\n router-id 2.2.2.2\n network 10.0.12.0 0.0.0.3 area 0\n network 10.50.0.0 0.0.255.255 area 0',
        'show ip ospf database external': '            OSPF Router with ID (2.2.2.2) (Process ID 1)\n(no Type-5 AS External Link States)',
      },
    },
    causes: [
      { t: 'The OSPF adjacency between R1 and R2 is down', why: 'It is FULL and HQ routes are learned.' },
      { t: 'R2 does not advertise its default route into OSPF (default-information originate missing)', why: 'Correct — R2 has a static default but no Type 5 LSA is generated.' },
      { t: 'R1 needs ip routing enabled', why: 'Routers route by default, and HQ traffic works.' },
      { t: 'NAT is missing on R1', why: 'NAT belongs at the Internet edge (R2); and R1 has no route at all for 8.8.8.8.' },
    ],
    correct: 1,
    hints: ['Look for "Gateway of last resort" on R1.', 'Does OSPF advertise static routes automatically?'],
    solution: 'R2 has «ip route 0.0.0.0 0.0.0.0 198.51.100.1» but OSPF does not advertise it: there is no «default-information originate». R1 therefore has no gateway of last resort and drops Internet-bound packets.',
    fix: 'R2(config)# router ospf 1\nR2(config-router)# default-information originate\nR1# show ip route\n! expect: O*E2 0.0.0.0/0 [110/1] via 10.0.12.2\n! Alternative on R1: ip route 0.0.0.0 0.0.0.0 10.0.12.2',
    why: 'OSPF advertises networks enabled on interfaces; a static default route must be injected explicitly with «default-information originate». Without any default, the routing lookup for Internet destinations fails.',
  },
  // 7
  {
    id: 'apipa', title: 'DHCP clients are receiving APIPA addresses', difficulty: 'Medium', objectives: ['1.7', '1.6'],
    topo: t([
      { id: 'PC', label: 'Win11 PC', kind: 'pc', x: 70, y: 150, sub: 'VLAN 30' },
      { id: 'SW1', label: 'SW1', kind: 'switch', x: 230, y: 150 },
      { id: 'R1', label: 'R1', kind: 'router', x: 420, y: 150, sub: 'G0/0.30 10.30.0.1' },
      { id: 'SRV', label: 'DHCP server', kind: 'server', x: 640, y: 150, sub: '10.99.0.10' },
    ], [{ id: 'a', a: 'PC', b: 'SW1' }, { id: 'b', a: 'SW1', b: 'R1', style: 'trunk' }, { id: 'c', a: 'R1', b: 'SRV', aPort: 'G0/1' }]),
    symptoms: 'A new VLAN 30 was created for a new team. All PCs in VLAN 30 show **169.254.x.x** addresses. PCs in VLANs 10 and 20, using the same central DHCP server, work. The DHCP server team confirms a scope for 10.30.0.0/24 exists.',
    outputs: {
      PC: {
        'ipconfig': 'Ethernet adapter Ethernet:\n   Autoconfiguration IPv4 Address. . : 169.254.88.12\n   Subnet Mask . . . . . . . . . . . : 255.255.0.0\n   Default Gateway . . . . . . . . . :',
        'ipconfig /renew': 'An error occurred while renewing interface Ethernet : unable to contact your DHCP server. Request has timed out.',
      },
      R1: {
        'show running-config | section interface GigabitEthernet0/0': 'interface GigabitEthernet0/0\n no ip address\ninterface GigabitEthernet0/0.10\n encapsulation dot1Q 10\n ip address 10.10.0.1 255.255.255.0\n ip helper-address 10.99.0.10\ninterface GigabitEthernet0/0.20\n encapsulation dot1Q 20\n ip address 10.20.0.1 255.255.255.0\n ip helper-address 10.99.0.10\ninterface GigabitEthernet0/0.30\n encapsulation dot1Q 30\n ip address 10.30.0.1 255.255.255.0',
        'show ip interface brief': 'Interface              IP-Address      OK? Method Status                Protocol\nGigabitEthernet0/0     unassigned      YES unset  up                    up\nGigabitEthernet0/0.10  10.10.0.1       YES manual up                    up\nGigabitEthernet0/0.20  10.20.0.1       YES manual up                    up\nGigabitEthernet0/0.30  10.30.0.1       YES manual up                    up\nGigabitEthernet0/1     10.99.0.1       YES manual up                    up',
        'show ip interface g0/0.30 | include Helper': '  Helper address is not set',
      },
      SW1: {
        'show interfaces trunk': 'Port        Mode             Encapsulation  Status        Native vlan\nGi0/24      on               802.1q         trunking      1\n\nPort        Vlans allowed and active in management domain\nGi0/24      1,10,20,30',
        'show vlan brief': 'VLAN Name                             Status    Ports\n30   NEWTEAM                          active    Gi0/1-12',
      },
    },
    causes: [
      { t: 'VLAN 30 is not allowed on the trunk to R1', why: 'SW1 shows VLAN 30 allowed and active on Gi0/24, and R1 G0/0.30 is up.' },
      { t: 'The ip helper-address is missing on G0/0.30', why: 'Correct — VLAN 30 broadcasts never get relayed to 10.99.0.10.' },
      { t: 'The DHCP pool is exhausted', why: 'It is a brand-new scope and no client got an address.' },
      { t: 'PCs need static addresses', why: 'DHCP is the intended design.' },
    ],
    correct: 1,
    hints: ['Compare the configuration of .30 with .10 and .20.', 'Routers do not forward broadcasts unless…'],
    solution: 'The new sub-interface **G0/0.30** has no «ip helper-address». DHCP Discovers from VLAN 30 are broadcasts that stop at R1, so clients never receive an Offer and fall back to APIPA.',
    fix: 'R1(config)# interface g0/0.30\nR1(config-subif)# ip helper-address 10.99.0.10\nPC> ipconfig /renew',
    why: 'A relay agent is required on every client-facing gateway interface when the DHCP server is on another subnet. The server then uses giaddr (10.30.0.1) to choose the 10.30.0.0/24 scope.',
  },
  // 8
  {
    id: 'dns', title: 'DNS resolution fails', difficulty: 'Medium', objectives: ['4.4', '1.6'],
    topo: t([
      { id: 'PC', label: 'Linux PC', kind: 'pc', x: 80, y: 150, sub: '10.10.0.50' },
      { id: 'R1', label: 'R1', kind: 'router', x: 330, y: 150 },
      { id: 'DNS', label: 'DNS 10.99.0.53', kind: 'server', x: 580, y: 70 },
      { id: 'WEB', label: 'intranet 10.99.0.80', kind: 'server', x: 580, y: 230 },
    ], [{ id: 'a', a: 'PC', b: 'R1' }, { id: 'b', a: 'R1', b: 'DNS' }, { id: 'c', a: 'R1', b: 'WEB' }]),
    symptoms: 'After a server migration, users report that **https://intranet.corp.example** "does not exist". Other internal and Internet sites work by name.',
    outputs: {
      PC: {
        'ping 10.99.0.80': 'PING 10.99.0.80 56(84) bytes of data.\n64 bytes from 10.99.0.80: icmp_seq=1 ttl=63 time=0.61 ms\n64 bytes from 10.99.0.80: icmp_seq=2 ttl=63 time=0.58 ms',
        'nslookup intranet.corp.example': 'Server:\t\t10.99.0.53\nAddress:\t10.99.0.53#53\n\nintranet.corp.example\tcanonical name = web01.corp.example.\n** server can\'t find web01.corp.example: NXDOMAIN',
        'nslookup www.cisco.com': 'Server:\t\t10.99.0.53\nAddress:\t10.99.0.53#53\n\nNon-authoritative answer:\nwww.cisco.com\tcanonical name = www.cisco.com.akadns.net.\n...\nAddress: 23.215.0.137',
        'resolvectl status': 'Global\n       Protocols: +LLMNR -mDNS -DNSOverTLS DNSSEC=no/unsupported\nLink 2 (eth0)\n    Current DNS Server: 10.99.0.53\n           DNS Servers: 10.99.0.53',
        'dig web02.corp.example A +short': '10.99.0.80',
      },
    },
    causes: [
      { t: 'The PC is configured with the wrong DNS server', why: 'Other names resolve through 10.99.0.53, and resolvectl shows it correctly.' },
      { t: 'The CNAME for intranet points to web01, which no longer has an A record (the server was renamed web02)', why: 'Correct — the alias target returns NXDOMAIN; web02 resolves to the right IP.' },
      { t: 'The web server is down', why: 'It answers pings at 10.99.0.80.' },
      { t: 'An ACL blocks UDP 53', why: 'Other queries to the same server succeed.' },
    ],
    correct: 1,
    hints: ['nslookup shows a canonical name — follow it.', 'What is the name of the new server?'],
    solution: '«intranet.corp.example» is a **CNAME** to **web01.corp.example**, but after the migration the server is **web02** and web01\'s A record was deleted. The alias now points to a non-existent name (NXDOMAIN).',
    fix: 'On the DNS server (zone corp.example):\nintranet   IN CNAME web02.corp.example.\n! or recreate: web01 IN A 10.99.0.80\nThen clear caches:  resolvectl flush-caches   /  ipconfig /flushdns',
    why: 'CNAMEs must point to names that resolve. When migrating servers, update aliases (and lower TTLs beforehand). Objective 4.4 expects you to diagnose A, AAAA, CNAME, MX, NS and PTR problems.',
  },
  // 9
  {
    id: 'nat-missing', title: 'NAT translations are missing', difficulty: 'Medium', objectives: ['4.3'],
    topo: t([
      { id: 'LAN', label: 'LAN 192.168.1.0/24', kind: 'pc', x: 80, y: 150 },
      { id: 'R1', label: 'R1', kind: 'router', x: 360, y: 150, sub: 'G0/0 in · G0/1 out' },
      { id: 'ISP', label: 'Internet', kind: 'cloud', x: 650, y: 150 },
    ], [{ id: 'a', a: 'LAN', b: 'R1', bPort: 'G0/0' }, { id: 'b', a: 'R1', b: 'ISP', aPort: 'G0/1', style: 'wan' }]),
    symptoms: 'A new branch router was deployed. Users cannot reach the Internet. R1 itself can ping 8.8.8.8. «show ip nat translations» is empty.',
    outputs: {
      R1: {
        'show ip nat translations': '',
        'show ip nat statistics': 'Total active translations: 0 (0 static, 0 dynamic; 0 extended)\nOutside interfaces:\n  GigabitEthernet0/0\nInside interfaces:\n  GigabitEthernet0/1\nHits: 0  Misses: 0\nDynamic mappings:\n-- Inside Source\n[Id: 1] access-list 1 interface GigabitEthernet0/1 refcount 0',
        'show access-lists 1': 'Standard IP access list 1\n    10 permit 192.168.1.0, wildcard bits 0.0.0.255',
        'show ip route static': 'S*    0.0.0.0/0 [1/0] via 203.0.113.1',
        'show running-config | include ip nat': ' ip nat outside\n ip nat inside\nip nat inside source list 1 interface GigabitEthernet0/1 overload',
        'show running-config interface g0/0': 'interface GigabitEthernet0/0\n ip address 192.168.1.1 255.255.255.0\n ip nat outside\nend',
      },
    },
    causes: [
      { t: 'ACL 1 does not match the LAN', why: 'ACL 1 permits 192.168.1.0/24 correctly.' },
      { t: 'The ip nat inside / outside roles are reversed on G0/0 and G0/1', why: 'Correct — statistics show G0/0 (LAN) as outside and G0/1 (WAN) as inside.' },
      { t: 'The overload keyword is missing', why: 'The rule includes overload.' },
      { t: 'There is no default route', why: 'S* 0.0.0.0/0 exists.' },
    ],
    correct: 1,
    hints: ['Read «show ip nat statistics» carefully: which interface is listed as inside?'],
    solution: 'The interface roles are swapped: LAN **G0/0** is configured «ip nat outside» and WAN **G0/1** «ip nat inside». Traffic from the LAN enters an "outside" interface, so the inside-source rule never matches.',
    fix: 'R1(config)# interface g0/0\nR1(config-if)# ip nat inside\nR1(config-if)# interface g0/1\nR1(config-if)# ip nat outside\nR1# show ip nat translations',
    why: 'Inside source NAT translates packets travelling from an «ip nat inside» interface to an «ip nat outside» interface. Wrong or missing roles are the most common NAT fault.',
  },
  // 10
  {
    id: 'acl', title: 'An ACL blocks legitimate traffic', difficulty: 'Medium', objectives: ['4.6'],
    topo: t([
      { id: 'USERS', label: 'Users VLAN 10', kind: 'pc', x: 80, y: 150, sub: '10.10.0.0/24' },
      { id: 'R1', label: 'R1', kind: 'router', x: 330, y: 150, sub: 'G0/0.10 ACL in' },
      { id: 'WEB', label: 'Web 10.99.0.80', kind: 'server', x: 600, y: 70 },
      { id: 'DNS', label: 'DNS 10.99.0.53', kind: 'server', x: 600, y: 230 },
    ], [{ id: 'a', a: 'USERS', b: 'R1' }, { id: 'b', a: 'R1', b: 'WEB' }, { id: 'c', a: 'R1', b: 'DNS' }]),
    symptoms: 'A security ACL was applied inbound on the users\' gateway. Users can open **https://10.99.0.80** by IP, but **https://portal.corp.example** fails. Pings to the server fail too (that is intended).',
    outputs: {
      R1: {
        'show access-lists USERS-IN': 'Extended IP access list USERS-IN\n    10 permit tcp 10.10.0.0 0.0.0.255 host 10.99.0.80 eq 443 (5210 matches)\n    20 permit tcp 10.10.0.0 0.0.0.255 host 10.99.0.53 eq domain (0 matches)\n    30 deny ip any any log (1873 matches)',
        'show ip interface g0/0.10 | include access list': '  Outgoing access list is not set\n  Inbound  access list is USERS-IN',
        'show logging | include IPACCESSLOG': '%SEC-6-IPACCESSLOGP: list USERS-IN denied udp 10.10.0.41(53122) -> 10.99.0.53(53), 12 packets\n%SEC-6-IPACCESSLOGDP: list USERS-IN denied icmp 10.10.0.41 -> 10.99.0.80 (8/0), 4 packets',
      },
    },
    causes: [
      { t: 'The ACL is applied in the wrong direction', why: 'Inbound on the users\' gateway is correct (near the source), and HTTPS matches line 10.' },
      { t: 'Line 20 permits DNS over TCP only; normal DNS queries use UDP 53', why: 'Correct — the log shows UDP 53 denied and line 20 has 0 matches.' },
      { t: 'The wildcard 0.0.0.255 is wrong for a /24', why: 'It is correct.' },
      { t: 'The implicit deny blocks HTTPS', why: 'Line 10 has thousands of matches.' },
    ],
    correct: 1,
    hints: ['Look at the match counters.', 'Read the log message: which protocol and port is denied?'],
    solution: 'Line 20 permits **tcp** port 53, but DNS queries use **UDP 53**. They fall through to «deny ip any any log». Name resolution fails, so the portal URL does not work even though HTTPS by IP does.',
    fix: 'R1(config)# ip access-list extended USERS-IN\nR1(config-ext-nacl)# 15 permit udp 10.10.0.0 0.0.0.255 host 10.99.0.53 eq domain\nR1# show access-lists USERS-IN',
    why: 'Extended ACLs must match the exact protocol. Use counters and «log» entries to see what is hit; insert corrections with sequence numbers above the deny.',
  },
  // 11
  {
    id: 'stp-block', title: 'STP blocks an unexpected port', difficulty: 'Hard', objectives: ['2.5'],
    topo: t([
      { id: 'DSW1', label: 'DSW1 (core)', kind: 'l3switch', x: 190, y: 70 },
      { id: 'DSW2', label: 'DSW2 (core)', kind: 'l3switch', x: 570, y: 70 },
      { id: 'OLD', label: 'OLD-SW (closet)', kind: 'switch', x: 380, y: 240 },
    ], [
      { id: 'c', a: 'DSW1', b: 'DSW2', aPort: 'Te1/1/1', bPort: 'Te1/1/1', label: '10G' },
      { id: 'a', a: 'DSW1', b: 'OLD', aPort: 'Gi1/0/1', bPort: 'Fa0/23', label: '100M' },
      { id: 'b', a: 'DSW2', b: 'OLD', aPort: 'Gi1/0/1', bPort: 'Fa0/24', label: '100M', style: 'blocked' },
    ]),
    symptoms: 'Traffic between the two core switches is slow. Engineers discover that the 10 Gbps link DSW1–DSW2 is **blocked** by STP for VLAN 1, and traffic between the cores goes through an old access switch over two 100 Mbps links.',
    outputs: {
      DSW1: {
        'show spanning-tree vlan 1': 'VLAN0001\n  Spanning tree enabled protocol rstp\n  Root ID    Priority    32769\n             Address     0003.6b11.2201\n             Cost        19\n             Port        1 (GigabitEthernet1/0/1)\n  Bridge ID  Priority    32769  (priority 32768 sys-id-ext 1)\n             Address     7c21.0ea4.5500\nInterface           Role Sts Cost      Prio.Nbr Type\n------------------- ---- --- --------- -------- --------------------\nGi1/0/1             Root FWD 19        128.1    P2p\nTe1/1/1             Desg FWD 2         128.49   P2p',
        'show running-config | include spanning-tree': 'spanning-tree mode rapid-pvst\nspanning-tree extend system-id',
      },
      DSW2: {
        'show spanning-tree vlan 1': 'VLAN0001\n  Root ID    Priority    32769\n             Address     0003.6b11.2201\n             Cost        19\n             Port        1 (GigabitEthernet1/0/1)\n  Bridge ID  Priority    32769  (priority 32768 sys-id-ext 1)\n             Address     7c21.0ea4.6600\nInterface           Role Sts Cost      Prio.Nbr Type\n------------------- ---- --- --------- -------- --------------------\nGi1/0/1             Root FWD 19        128.1    P2p\nTe1/1/1             Altn BLK 2         128.49   P2p',
      },
      'OLD': {
        'show spanning-tree vlan 1 | include Root|This': '  Root ID    Priority    32769\n             This bridge is the root',
        'show version | include uptime|cisco': 'cisco WS-C2960-24TT-L (PowerPC405) processor\nOLD-SW uptime is 9 years, 41 weeks',
      },
    },
    causes: [
      { t: 'The 10G link has a duplex mismatch', why: 'No interface errors are shown; STP role Alternate explains the blocking.' },
      { t: 'The old access switch became root bridge because all priorities are default and it has the lowest MAC address', why: 'Correct — OLD-SW (MAC 0003.6b11.2201) is root, so both cores use their 100M links as root ports and the core link becomes alternate on DSW2.' },
      { t: 'BPDU Guard err-disabled the 10G link', why: 'The port is Altn BLK, not err-disabled.' },
      { t: 'PortFast is enabled on the core link', why: 'PortFast would not cause it to block.' },
    ],
    correct: 1,
    hints: ['Who is the root bridge?', 'With equal priorities, what decides the root election?'],
    solution: 'No priorities were configured, so the switch with the **lowest MAC** — the 10-year-old access switch — won the root election. The cores reach the root via their 100 Mbps links (cost 19) and the 10G core link ends up as an **alternate (blocking)** port on DSW2.',
    fix: 'DSW1(config)# spanning-tree vlan 1-4094 root primary      ! or priority 4096\nDSW2(config)# spanning-tree vlan 1-4094 root secondary    ! or priority 8192\n! Protect it: on DSW1/DSW2 downlinks toward access switches\nDSW1(config-if)# spanning-tree guard root',
    why: 'Root election: lowest priority, then lowest MAC — older switches often have lower MACs. Always set root primary/secondary on the core/distribution and use Root Guard toward access switches.',
  },
  // 12
  {
    id: 'wifi-auth', title: 'A wireless client cannot authenticate', difficulty: 'Medium', objectives: ['1.5', '1.6'],
    topo: t([
      { id: 'LAP', label: 'Laptop', kind: 'pc', x: 80, y: 150 },
      { id: 'AP', label: 'AP-2F-07', kind: 'ap', x: 260, y: 150 },
      { id: 'WLC', label: 'WLC 9800', kind: 'wlc', x: 470, y: 150 },
      { id: 'ISE', label: 'ISE (RADIUS)', kind: 'server', x: 670, y: 150, sub: '10.99.0.20' },
    ], [{ id: 'a', a: 'LAP', b: 'AP', style: 'wan', label: '802.11' }, { id: 'b', a: 'AP', b: 'WLC', label: 'CAPWAP' }, { id: 'c', a: 'WLC', b: 'ISE', label: 'RADIUS' }]),
    symptoms: 'Since this morning **no user** can join the corporate SSID **CORP** (WPA2/WPA3-Enterprise, PEAP). The guest SSID (PSK) on the same APs works. Last night the security team rotated RADIUS shared secrets.',
    outputs: {
      LAP: {
        'netsh wlan show interfaces': '    Name                   : Wi-Fi\n    State                  : authenticating\n    SSID                   : CORP\n    BSSID                  : 70:6d:15:aa:20:47\n    Radio type             : 802.11ax\n    Authentication         : WPA2-Enterprise\n    Cipher                 : CCMP\n    Signal                 : 91%',
      },
      WLC: {
        'show wireless client summary': 'MAC Address    AP Name     Type ID   State             Protocol Method\n---------------------------------------------------------------------\n8c3b.ad12.9f01 AP-2F-07    WLAN 1    Authenticating    11ax(5)  Dot1x\n4c1d.96aa.0c22 AP-2F-07    WLAN 2    Run               11ax(5)  None',
        'show radius statistics': '                                 Auth.      Acct.       Both\n          Maximum inQ length:         NA         NA          1\n             Number of packets sent:     214         12         226\n       Number of invalid response:        214          0        214\n           Number of timeouts:          0          0          0\n  Average response delay(ms):          3          2          3',
        'show logging | include RADIUS': '%RADIUS-3-INVALIDPACKET: Invalid packet posted to RADIUS input queue: Bad authenticator (server 10.99.0.20:1812)',
      },
    },
    causes: [
      { t: 'Weak signal / RF interference', why: 'Signal is 91 % and guest clients on the same AP connect.' },
      { t: 'The RADIUS shared secret on the WLC no longer matches ISE after the rotation', why: 'Correct — every response is "invalid" with "Bad authenticator", which is what a shared-secret mismatch produces; there are no timeouts, so ISE is reachable.' },
      { t: 'ISE is unreachable', why: 'There are zero timeouts — ISE answers every request.' },
      { t: 'Clients do not support WPA3', why: 'The SSID is in transition mode and the client negotiates WPA2-Enterprise; the failure is between WLC and RADIUS.' },
    ],
    correct: 1,
    hints: ['Is the RADIUS server answering?', 'What does "Bad authenticator" mean in RADIUS?'],
    solution: 'The WLC sends Access-Requests and ISE replies, but the WLC rejects every reply as invalid (**bad authenticator**) — the RADIUS **shared secret** configured on the WLC does not match the new one on ISE after last night\'s rotation. 802.1X therefore never completes. The PSK guest SSID does not use RADIUS, so it still works.',
    fix: 'WLC(config)# radius server ISE1\nWLC(config-radius-server)# key <new-shared-secret>\n! Verify: test aaa group radius <user> <password> new-code ; client state should reach "Run"',
    why: '802.1X depends on a healthy authenticator ↔ RADIUS relationship. Invalid responses point to a shared-secret mismatch; timeouts point to reachability; Access-Rejects point to user credentials or policy.',
  },
  // 13
  {
    id: 'duplex', title: 'An interface has a duplex mismatch', difficulty: 'Easy', objectives: ['1.1'],
    topo: t([
      { id: 'SW1', label: 'SW1', kind: 'switch', x: 230, y: 150 },
      { id: 'FS', label: 'File server', kind: 'server', x: 560, y: 150 },
    ], [{ id: 'a', a: 'SW1', b: 'FS', aPort: 'Gi0/10', label: '?' }]),
    symptoms: 'Users complain that copying files from the **file server** is extremely slow, although pings to it are fast. The server was moved to a new switch last week.',
    outputs: {
      SW1: {
        'show interfaces g0/10': 'GigabitEthernet0/10 is up, line protocol is up (connected)\n  Hardware is Gigabit Ethernet, address is 7c21.0ea4.550a\n  Description: FILESERVER\n  Full-duplex, 100Mb/s, media type is 10/100/1000BaseTX\n     5 minute input rate 1832000 bits/sec, 520 packets/sec\n     1903 runts, 0 giants, 0 throttles\n     8817 input errors, 6914 CRC, 0 frame, 0 overrun, 0 ignored\n     0 output errors, 0 collisions, 1 interface resets\n     0 late collision, 0 deferred',
        'show interfaces status | include Gi0/10': 'Gi0/10    FILESERVER         connected    20         full    100 10/100/1000BaseTX',
        'show running-config interface g0/10': 'interface GigabitEthernet0/10\n description FILESERVER\n switchport access vlan 20\n switchport mode access\n speed 100\n duplex full\nend',
      },
      FS: {
        'ethtool eth0': 'Settings for eth0:\n\tSupported link modes:   10baseT/Half 10baseT/Full 100baseT/Half 100baseT/Full 1000baseT/Full\n\tSpeed: 100Mb/s\n\tDuplex: Half\n\tAuto-negotiation: on',
        'ip -s link show eth0': '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500\n    TX: bytes  packets  errors  dropped carrier collsns\n    912873221  812331   0       0       0       10422\n    (late collisions: 3871)',
      },
    },
    causes: [
      { t: 'The cable is faulty', why: 'A bad cable shows CRC errors but would not explain half duplex + late collisions on the server.' },
      { t: 'Duplex mismatch: switch hard-coded 100/full, server auto-negotiation fell back to half duplex', why: 'Correct — switch (full) sees CRC and runts; server (half) sees collisions and late collisions.' },
      { t: 'The server is in the wrong VLAN', why: 'It is reachable by ping, so the VLAN is correct.' },
      { t: 'Speed mismatch', why: 'Both run 100 Mb/s; a pure speed mismatch would keep the link down.' },
    ],
    correct: 1,
    hints: ['Compare duplex on both ends.', 'Which side shows collisions and which side shows CRC errors?'],
    solution: 'SW1 Gi0/10 is hard-coded «speed 100 / duplex full». The server autonegotiates; it can sense the speed (100) but not the duplex, so it falls back to **half duplex**. Result: duplex mismatch — CRC/runts on the switch, late collisions on the server, terrible throughput under load.',
    fix: 'SW1(config)# interface g0/10\nSW1(config-if)# no speed\nSW1(config-if)# no duplex          ! back to auto on both sides → 1000/full\nSW1# clear counters g0/10\nSW1# show interfaces g0/10 | include duplex|CRC',
    why: 'Auto-negotiation must be enabled on both sides (or both hard-coded identically). Half-duplex side: collisions/late collisions; full-duplex side: CRC and runts (objective 1.1).',
  },
];

export const labById = (id: string) => LABS.find((l) => l.id === id);
