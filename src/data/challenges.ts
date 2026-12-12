import { createDevice, exec, intfStatus, ospfNeighbors, routingTable, type Device, type DevKind, type Env, type Session } from '../engine/ios';
import { parseList } from './util';
import type { TermTask } from '../components/Terminal';

export interface Challenge {
  id: string;
  title: string;
  obj: string[];
  lesson?: string;
  intro: string;
  make: () => Device;
  tasks: TermTask[];
  suggestions: string[];
}

const G = (n: number) => `GigabitEthernet0/${n}`;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => G(a + k));

/** build a device and run setup commands silently */
function dev(kind: DevKind, hostname: string, intfs: string[], env: Env = {}, setup: string[] = []): Device {
  const d = createDevice({ kind, intfs, env });
  const sess: Session = { mode: 'priv', ctx: [] };
  exec(d, sess, 'configure terminal');
  exec(d, sess, `hostname ${hostname}`);
  for (const c of setup) exec(d, sess, c);
  exec(d, sess, 'end');
  d.history = [];
  return d;
}

const has = (d: Device, line: string) => d.extraGlobal.includes(line);
const I = (d: Device, n: string) => d.intfs[n];

export const CHALLENGES: Challenge[] = [
  {
    id: 'basic', title: 'Basic device setup and saving the configuration', obj: ['F'], lesson: 'f-ios',
    intro: 'A brand-new switch. Configure identity and basic access security, then save. Afterwards, try «reload» to prove your configuration survives.',
    make: () => createDevice({ kind: 'switch', intfs: range(1, 4), env: { connected: [G(1)] } }),
    tasks: [
      { text: 'Set the hostname to **SW1**', check: (d) => d.hostname === 'SW1' },
      { text: 'Configure an **enable secret**', check: (d) => !!d.enableSecret },
      { text: 'Console line: set a password and «login»', check: (d) => !!d.lines['con 0'].password && d.lines['con 0'].login === 'login' },
      { text: 'Console line: «logging synchronous»', check: (d) => d.lines['con 0'].logsync },
      { text: 'Add a MOTD banner, e.g. «banner motd #Authorized access only#»', check: (d) => d.extraGlobal.some((x) => x.startsWith('banner motd')) },
      { text: 'Save: startup-config contains hostname SW1', check: (d) => !!d.startup && d.startup.includes('hostname SW1') },
    ],
    suggestions: ['enable', 'configure terminal', 'hostname SW1', 'enable secret Cl@ss123', 'banner motd #Authorized access only#', 'line console 0', 'password C0nsole!', 'login', 'logging synchronous', 'end', 'copy running-config startup-config', 'show running-config', 'reload'],
  },
  {
    id: 'vlan', title: 'VLANs, access ports and a voice VLAN', obj: ['2.1', '2.2'], lesson: 'd2-vlans',
    intro: 'Create VLANs and assign access ports. Gi0/1 has an IP phone with a PC behind it.',
    make: () => dev('switch', 'SW1', range(1, 8), { connected: range(1, 4) }),
    tasks: [
      { text: 'VLAN **10** named **SALES**', check: (d) => d.vlans[10] === 'SALES' },
      { text: 'VLAN **20** named **ENG**', check: (d) => d.vlans[20] === 'ENG' },
      { text: 'VLAN **11** named **VOICE**', check: (d) => d.vlans[11] === 'VOICE' },
      { text: 'Gi0/1: «switchport mode access», access VLAN 10, voice VLAN 11', check: (d) => I(d, G(1)).mode === 'access' && I(d, G(1)).accessVlan === 10 && I(d, G(1)).voiceVlan === 11 },
      { text: 'Gi0/2: access port in VLAN 20', check: (d) => I(d, G(2)).mode === 'access' && I(d, G(2)).accessVlan === 20 },
      { text: 'Gi0/5 – Gi0/8: shut down (unused ports)', check: (d) => [5, 6, 7, 8].every((n) => I(d, G(n)).shutdown) },
    ],
    suggestions: ['enable', 'configure terminal', 'vlan 10', 'name SALES', 'vlan 20', 'name ENG', 'vlan 11', 'name VOICE', 'exit', 'interface g0/1', 'switchport mode access', 'switchport access vlan 10', 'switchport voice vlan 11', 'interface g0/2', 'switchport access vlan 20', 'interface range g0/5 - 8', 'shutdown', 'end', 'show vlan brief', 'show interfaces g0/1 switchport'],
  },
  {
    id: 'trunk', title: '802.1Q trunk configuration', obj: ['2.1'], lesson: 'd2-trunks',
    intro: 'Gi0/24 connects to the distribution switch. Make it a static trunk following best practices.',
    make: () => dev('switch', 'ASW1', [...range(1, 4), G(24)], { connected: [G(1), G(24)] }, ['vlan 10', 'vlan 20']),
    tasks: [
      { text: 'Create VLANs 30 and 999', check: (d) => !!d.vlans[30] && !!d.vlans[999] },
      { text: 'Gi0/24: «switchport mode trunk»', check: (d) => I(d, G(24)).mode === 'trunk' },
      { text: 'Gi0/24: disable DTP with «switchport nonegotiate»', check: (d) => I(d, G(24)).extra.includes('switchport nonegotiate') },
      { text: 'Gi0/24: native VLAN 999', check: (d) => I(d, G(24)).nativeVlan === 999 },
      { text: 'Gi0/24: allowed VLANs exactly 10, 20, 30, 999 (use «add» for 30)', check: (d) => { const l = parseList(I(d, G(24)).allowed); return l !== null && [10, 20, 30, 999].every((v) => l.includes(v)) && l.length === 4; } },
    ],
    suggestions: ['enable', 'configure terminal', 'vlan 30', 'vlan 999', 'exit', 'interface g0/24', 'switchport mode trunk', 'switchport nonegotiate', 'switchport trunk native vlan 999', 'switchport trunk allowed vlan 10,20,999', 'switchport trunk allowed vlan add 30', 'end', 'show interfaces trunk'],
  },
  {
    id: 'roas', title: 'Router-on-a-stick', obj: ['2.1'], lesson: 'd2-intervlan',
    intro: 'R1 G0/0 connects to a switch trunk carrying VLANs 10 and 20. Configure sub-interfaces so R1 is the default gateway for both VLANs.',
    make: () => dev('router', 'R1', [G(0), G(1)], { connected: [G(0)] }),
    tasks: [
      { text: 'Bring up the physical interface G0/0 («no shutdown»)', check: (d) => !I(d, G(0)).shutdown },
      { text: 'G0/0.10: «encapsulation dot1Q 10», IP 192.168.10.1/24', check: (d) => I(d, G(0) + '.10')?.encapVlan === 10 && I(d, G(0) + '.10')?.ip === '192.168.10.1' && I(d, G(0) + '.10')?.mask === '255.255.255.0' },
      { text: 'G0/0.20: «encapsulation dot1Q 20», IP 192.168.20.1/24', check: (d) => I(d, G(0) + '.20')?.encapVlan === 20 && I(d, G(0) + '.20')?.ip === '192.168.20.1' },
      { text: 'Both sub-interfaces are up/up and appear as connected routes', check: (d) => routingTable(d).filter((r) => r.code === 'C').length >= 2 },
    ],
    suggestions: ['enable', 'configure terminal', 'interface g0/0', 'no shutdown', 'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 192.168.10.1 255.255.255.0', 'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 192.168.20.1 255.255.255.0', 'end', 'show ip interface brief', 'show ip route'],
  },
  {
    id: 'svi', title: 'SVIs and a routed port on a Layer 3 switch', obj: ['2.1'], lesson: 'd2-intervlan',
    intro: 'DSW1 is a Layer 3 switch. Route between VLANs 10 and 20 with SVIs and connect to the core router with a routed port.',
    make: () => dev('l3switch', 'DSW1', ['GigabitEthernet1/0/1', 'GigabitEthernet1/0/2', 'GigabitEthernet1/0/24'], { connected: ['GigabitEthernet1/0/1', 'GigabitEthernet1/0/2', 'GigabitEthernet1/0/24'], hosts: ['10.0.0.2'] }, ['vlan 10', 'vlan 20', 'interface g1/0/1', 'switchport mode access', 'switchport access vlan 10', 'interface g1/0/2', 'switchport mode access', 'switchport access vlan 20']),
    tasks: [
      { text: 'Enable routing: «ip routing»', check: (d) => d.ipRouting },
      { text: 'Interface Vlan10: 192.168.10.1/24, up/up', check: (d) => I(d, 'Vlan10')?.ip === '192.168.10.1' && intfStatus(d, I(d, 'Vlan10'))[1] === 'up' },
      { text: 'Interface Vlan20: 192.168.20.1/24, up/up', check: (d) => I(d, 'Vlan20')?.ip === '192.168.20.1' && intfStatus(d, I(d, 'Vlan20'))[1] === 'up' },
      { text: 'Gi1/0/24: routed port («no switchport») with 10.0.0.1/30', check: (d) => { const i = I(d, 'GigabitEthernet1/0/24'); return !i.switchport && i.ip === '10.0.0.1' && i.mask === '255.255.255.252'; } },
      { text: 'Default route via 10.0.0.2', check: (d) => d.routes.some((r) => r.net === '0.0.0.0' && r.nh === '10.0.0.2') },
    ],
    suggestions: ['enable', 'configure terminal', 'ip routing', 'interface vlan 10', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown', 'interface vlan 20', 'ip address 192.168.20.1 255.255.255.0', 'interface g1/0/24', 'no switchport', 'ip address 10.0.0.1 255.255.255.252', 'exit', 'ip route 0.0.0.0 0.0.0.0 10.0.0.2', 'end', 'show ip interface brief', 'show ip route', 'ping 10.0.0.2'],
  },
  {
    id: 'etherchannel', title: 'EtherChannel with LACP', obj: ['2.1'], lesson: 'd2-etherchannel',
    intro: 'Gi0/1 and Gi0/2 connect to SW2, whose ports are already in LACP **passive** mode. Build Port-channel 1 as a trunk.',
    make: () => dev('switch', 'SW1', range(1, 4), { connected: [G(1), G(2)], lacpPeer: { 1: 'passive' } }),
    tasks: [
      { text: 'Create VLANs 10 and 20', check: (d) => !!d.vlans[10] && !!d.vlans[20] },
      { text: 'Gi0/1 and Gi0/2 in channel-group 1 with a mode that will bundle with passive', check: (d) => [1, 2].every((n) => I(d, G(n)).channelGroup === 1 && I(d, G(n)).channelMode === 'active') },
      { text: 'Port-channel1: trunk allowing VLANs 10 and 20', check: (d) => { const p = I(d, 'Port-channel1'); const l = p ? parseList(p.allowed) : null; return !!p && p.mode === 'trunk' && !!l && l.includes(10) && l.includes(20); } },
      { text: 'Bundle is up: «show etherchannel summary» shows Po1(SU) with members (P)', check: (d) => !!I(d, 'Port-channel1') && intfStatus(d, I(d, 'Port-channel1'))[1] === 'up' },
    ],
    suggestions: ['enable', 'configure terminal', 'vlan 10', 'vlan 20', 'exit', 'interface range g0/1 - 2', 'channel-group 1 mode active', 'exit', 'interface port-channel 1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20', 'end', 'show etherchannel summary', 'show interfaces trunk'],
  },
  {
    id: 'stp', title: 'Rapid PVST+, root placement, PortFast and BPDU Guard', obj: ['2.5'], lesson: 'd2-stp',
    intro: 'DSW1 must be root for VLAN 10 and backup root for VLAN 20. The current root (another switch) has the default priority. Gi0/1 connects to a PC.',
    make: () => dev('switch', 'DSW1', [...range(1, 4), G(24)], { connected: [G(1), G(24)], stpRoot: { priority: 32768, mac: '0011.2233.4455', viaPort: 'Gi0/24', cost: 4 } }, ['vlan 10', 'vlan 20', 'interface g0/24', 'switchport mode trunk', 'interface g0/1', 'switchport mode access', 'switchport access vlan 10']),
    tasks: [
      { text: 'Enable Rapid PVST+', check: (d) => d.stpMode === 'rapid-pvst' },
      { text: 'VLAN 10 priority 24576 (e.g. «spanning-tree vlan 10 root primary»)', check: (d) => d.stpPri[10] === 24576 },
      { text: 'VLAN 20 priority 28672 («root secondary»)', check: (d) => d.stpPri[20] === 28672 },
      { text: 'Gi0/1: PortFast', check: (d) => I(d, G(1)).portfast },
      { text: 'Gi0/1: BPDU Guard', check: (d) => I(d, G(1)).bpduguard },
    ],
    suggestions: ['enable', 'configure terminal', 'spanning-tree mode rapid-pvst', 'spanning-tree vlan 10 root primary', 'spanning-tree vlan 20 root secondary', 'interface g0/1', 'spanning-tree portfast', 'spanning-tree bpduguard enable', 'end', 'show spanning-tree vlan 10', 'show spanning-tree vlan 20'],
  },
  {
    id: 'static', title: 'Static, host, default and floating routes', obj: ['3.2', '3.1'], lesson: 'd3-static',
    intro: 'R1 connects to R2 (10.0.12.2) and R3 (10.0.13.2). Server 10.4.4.80 lives in 10.4.4.0/24 behind them.',
    make: () => dev('router', 'R1', [G(0), G(1), G(2)], { connected: [G(0), G(1), G(2)], hosts: ['10.4.4.80', '8.8.8.8', '10.0.12.2', '10.0.13.2'] }, [
      'interface g0/0', 'ip address 10.1.1.1 255.255.255.0', 'no shutdown', 'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown', 'interface g0/2', 'ip address 10.0.13.1 255.255.255.252', 'no shutdown']),
    tasks: [
      { text: 'Network route: 10.4.4.0/24 via 10.0.13.2', check: (d) => d.routes.some((r) => r.net === '10.4.4.0' && r.mask === '255.255.255.0' && r.nh === '10.0.13.2' && r.ad === 1) },
      { text: 'Host route: 10.4.4.80/32 via 10.0.12.2', check: (d) => d.routes.some((r) => r.net === '10.4.4.80' && r.mask === '255.255.255.255' && r.nh === '10.0.12.2') },
      { text: 'Default route via 10.0.12.2', check: (d) => d.routes.some((r) => r.net === '0.0.0.0' && r.nh === '10.0.12.2') },
      { text: 'Floating static: 10.4.4.0/24 via 10.0.12.2 with AD 5', check: (d) => d.routes.some((r) => r.net === '10.4.4.0' && r.nh === '10.0.12.2' && r.ad === 5) },
      { text: 'Bonus: «shutdown» G0/2 and watch the floating route appear in «show ip route»', check: (d) => I(d, G(2)).shutdown && routingTable(d).some((r) => r.net === '10.4.4.0' && r.ad === 5) },
    ],
    suggestions: ['enable', 'configure terminal', 'ip route 10.4.4.0 255.255.255.0 10.0.13.2', 'ip route 10.4.4.80 255.255.255.255 10.0.12.2', 'ip route 0.0.0.0 0.0.0.0 10.0.12.2', 'ip route 10.4.4.0 255.255.255.0 10.0.12.2 5', 'end', 'show ip route', 'show ip route 10.4.4.80', 'configure terminal', 'interface g0/2', 'shutdown', 'do show ip route static'],
  },
  {
    id: 'ospf', title: 'Single-area OSPFv2', obj: ['3.3'], lesson: 'd3-ospf-config',
    intro: 'R1: G0/0 = user LAN 10.1.1.0/24, G0/1 = link to R2 (10.0.12.2, RID 2.2.2.2, already configured for OSPF area 0, point-to-point). R2 advertises 10.4.4.0/24 and a default route.',
    make: () => dev('router', 'R1', [G(0), G(1)], { connected: [G(0), G(1)], hosts: ['10.4.4.80', '10.0.12.2'], ospfPeers: { [G(1)]: { rid: '2.2.2.2', ip: '10.0.12.2', area: '0', routes: [{ net: '10.4.4.0', len: 24, cost: 2 }, { net: '0.0.0.0', len: 0, cost: 1 }] } } }, [
      'interface g0/0', 'ip address 10.1.1.1 255.255.255.0', 'no shutdown', 'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown']),
    tasks: [
      { text: 'Start OSPF process 1 with router-id 1.1.1.1', check: (d) => d.ospf?.pid === 1 && d.ospf.rid === '1.1.1.1' },
      { text: 'Enable OSPF area 0 on G0/0 and G0/1 (network statements with wildcards, or «ip ospf 1 area 0»)', check: (d) => ['10.1.1.1', '10.0.12.1'].every((ip) => d.ospf?.networks.some((n) => { const w = n.wild.split('.').map(Number), a = n.ip.split('.').map(Number), b = ip.split('.').map(Number); return n.area === '0' && a.every((x, k) => (x & ~w[k] & 255) === (b[k] & ~w[k] & 255)); }) || Object.values(d.intfs).some((i) => i.ip === ip && i.ospfArea?.area === '0')) },
      { text: 'Make G0/0 passive (users only)', check: (d) => !!d.ospf?.passive.includes(G(0)) },
      { text: 'G0/1: «ip ospf network point-to-point»', check: (d) => I(d, G(1)).ospfNet === 'point-to-point' },
      { text: 'Neighbor 2.2.2.2 is FULL', check: (d) => ospfNeighbors(d).some((n) => n.rid === '2.2.2.2') },
      { text: 'OSPF route to 10.4.4.0/24 and default route O*E2 are installed', check: (d) => routingTable(d).some((r) => r.code === 'O' && r.net === '10.4.4.0') },
    ],
    suggestions: ['enable', 'configure terminal', 'interface g0/1', 'ip ospf network point-to-point', 'exit', 'router ospf 1', 'router-id 1.1.1.1', 'network 10.1.1.0 0.0.0.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0', 'passive-interface g0/0', 'end', 'show ip ospf neighbor', 'show ip route ospf', 'show ip protocols', 'show ip ospf interface brief', 'ping 10.4.4.80'],
  },
  {
    id: 'hsrp', title: 'HSRP gateway redundancy', obj: ['3.4'], lesson: 'd3-fhrp',
    intro: 'R1 (192.168.1.2) and R2 (192.168.1.3, priority 100, preempt) share the LAN. Make R1 the Active gateway for virtual IP 192.168.1.254.',
    make: () => dev('router', 'R1', [G(0), G(1)], { connected: [G(0)], hsrpPeer: { priority: 100, preempt: true, ip: '192.168.1.3' } }, ['interface g0/0', 'ip address 192.168.1.2 255.255.255.0', 'no shutdown']),
    tasks: [
      { text: 'Group 1 virtual IP 192.168.1.254', check: (d) => I(d, G(0)).hsrp?.ip === '192.168.1.254' && I(d, G(0)).hsrp?.group === 1 },
      { text: 'Priority higher than R2 (e.g. 110)', check: (d) => (I(d, G(0)).hsrp?.priority ?? 0) > 100 },
      { text: 'Enable preemption', check: (d) => !!I(d, G(0)).hsrp?.preempt },
      { text: 'Read «show standby brief»: R1 is Active', check: (d) => { const h = I(d, G(0)).hsrp; return !!h && !!h.ip && h.priority > 100 && h.preempt; } },
    ],
    suggestions: ['enable', 'configure terminal', 'interface g0/0', 'standby 1 ip 192.168.1.254', 'standby 1 priority 110', 'standby 1 preempt', 'end', 'show standby brief'],
  },
  {
    id: 'ssh', title: 'Secure SSH management access', obj: ['4.1'], lesson: 'd2-mgmt-access',
    intro: 'Enable SSHv2-only remote management with local authentication.',
    make: () => createDevice({ kind: 'switch', intfs: range(1, 4), env: { connected: [G(1)] } }),
    tasks: [
      { text: 'Hostname other than "Switch"', check: (d) => d.hostname !== 'Switch' },
      { text: 'IP domain name configured', check: (d) => !!d.domain },
      { text: 'RSA keys of at least 2048 bits', check: (d) => (d.rsa ?? 0) >= 2048 },
      { text: '«ip ssh version 2»', check: (d) => d.sshV2 },
      { text: 'Local user with privilege 15 and a secret', check: (d) => Object.values(d.users).some((u) => u.priv === 15) },
      { text: 'VTY 0 4: «login local» and «transport input ssh»', check: (d) => d.lines['vty 0 4'].login === 'login local' && d.lines['vty 0 4'].transport === 'ssh' },
    ],
    suggestions: ['enable', 'configure terminal', 'hostname SW1', 'ip domain name corp.local', 'crypto key generate rsa modulus 2048', 'ip ssh version 2', 'username admin privilege 15 secret Adm1nP@ss', 'line vty 0 4', 'login local', 'transport input ssh', 'end', 'show ip ssh', 'show running-config'],
  },
  {
    id: 'aaa', title: 'AAA with TACACS+ and local fallback', obj: ['4.1'], lesson: 'd4-aaa',
    intro: 'Centralise administrator logins on TACACS+ server 10.99.0.20, keeping a local account for emergencies.',
    make: () => dev('router', 'R1', [G(0), G(1)], { connected: [G(0)] }),
    tasks: [
      { text: 'Local fallback user with privilege 15 (create it FIRST)', check: (d) => Object.values(d.users).some((u) => u.priv === 15) },
      { text: '«aaa new-model»', check: (d) => has(d, 'aaa new-model') },
      { text: 'TACACS+ server ISE-TAC with address 10.99.0.20 and a key', check: (d) => d.blocks.some((b) => b.header === 'tacacs server ISE-TAC' && b.lines.some((l) => l.includes('10.99.0.20')) && b.lines.some((l) => l.startsWith('key'))) },
      { text: 'Login authentication: «aaa authentication login default group tacacs+ local»', check: (d) => has(d, 'aaa authentication login default group tacacs+ local') },
      { text: 'Exec authorization with the same order', check: (d) => has(d, 'aaa authorization exec default group tacacs+ local') },
    ],
    suggestions: ['enable', 'configure terminal', 'username admin privilege 15 secret Adm1nP@ss', 'aaa new-model', 'tacacs server ISE-TAC', 'address ipv4 10.99.0.20', 'key T@csecret', 'exit', 'aaa authentication login default group tacacs+ local', 'aaa authorization exec default group tacacs+ local', 'aaa accounting exec default start-stop group tacacs+', 'end', 'show running-config'],
  },
  {
    id: 'acl', title: 'Standard ACLs on interfaces and VTY lines', obj: ['4.6'], lesson: 'd4-acl-std',
    intro: 'Only the management subnet 10.99.0.0/24 may SSH to R1. Hosts of 192.168.10.0/24 may reach the server LAN on G0/1, except the guest PC 192.168.10.66.',
    make: () => dev('router', 'R1', [G(0), G(1)], { connected: [G(0), G(1)] }, ['interface g0/0', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown', 'interface g0/1', 'ip address 10.99.1.1 255.255.255.0', 'no shutdown']),
    tasks: [
      { text: 'Named standard ACL **MGMT** permitting 10.99.0.0/24', check: (d) => d.acls.MGMT?.type === 'standard' && d.acls.MGMT.lines.some((l) => l.text === 'permit 10.99.0.0 0.0.0.255') },
      { text: 'Apply MGMT to VTY lines 0–4 with «access-class MGMT in»', check: (d) => d.lines['vty 0 4'].accessClass === 'MGMT' },
      { text: 'ACL 10: deny host 192.168.10.66 **before** permitting 192.168.10.0/24', check: (d) => { const a = d.acls['10']; if (!a) return false; const i1 = a.lines.findIndex((l) => /^deny (host )?192\.168\.10\.66( 0\.0\.0\.0)?$/.test(l.text)); const i2 = a.lines.findIndex((l) => l.text === 'permit 192.168.10.0 0.0.0.255'); return i1 >= 0 && i2 > i1; } },
      { text: 'Apply ACL 10 outbound on G0/1 (standard ACL near the destination)', check: (d) => I(d, G(1)).aclOut === '10' },
    ],
    suggestions: ['enable', 'configure terminal', 'ip access-list standard MGMT', 'permit 10.99.0.0 0.0.0.255', 'exit', 'line vty 0 4', 'access-class MGMT in', 'exit', 'access-list 10 deny host 192.168.10.66', 'access-list 10 permit 192.168.10.0 0.0.0.255', 'interface g0/1', 'ip access-group 10 out', 'end', 'show access-lists', 'show ip interface g0/1'],
  },
  {
    id: 'nat', title: 'NAT overload (PAT)', obj: ['4.3'], lesson: 'd4-nat',
    intro: 'Three inside hosts (192.168.1.10/.20/.30) are opening web sessions to 198.51.100.80. Configure PAT on the Internet interface G0/1 (203.0.113.2/30, ISP 203.0.113.1).',
    make: () => dev('router', 'R1', [G(0), G(1)], { connected: [G(0), G(1)], hosts: ['8.8.8.8', '198.51.100.80'], natInside: [{ ip: '192.168.1.10', port: 51000, dst: '198.51.100.80', dport: 443 }, { ip: '192.168.1.20', port: 51000, dst: '198.51.100.80', dport: 443 }, { ip: '192.168.1.30', port: 52000, dst: '198.51.100.80', dport: 443 }] }, [
      'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown', 'interface g0/1', 'ip address 203.0.113.2 255.255.255.252', 'no shutdown']),
    tasks: [
      { text: 'G0/0 «ip nat inside», G0/1 «ip nat outside»', check: (d) => I(d, G(0)).nat === 'inside' && I(d, G(1)).nat === 'outside' },
      { text: 'ACL 1 permits 192.168.1.0/24', check: (d) => !!d.acls['1']?.lines.some((l) => l.text === 'permit 192.168.1.0 0.0.0.255') },
      { text: 'PAT rule: «ip nat inside source list 1 interface g0/1 overload»', check: (d) => d.nat.includes(`ip nat inside source list 1 interface ${G(1)} overload`) },
      { text: 'Default route to 203.0.113.1', check: (d) => d.routes.some((r) => r.net === '0.0.0.0' && r.nh === '203.0.113.1') },
      { text: 'Translations appear in «show ip nat translations» (note the port change for the second host)', check: (d) => { const s = { mode: 'priv' as const, ctx: [] as string[] }; return exec(d, s, 'show ip nat translations').out.includes('tcp'); } },
    ],
    suggestions: ['enable', 'configure terminal', 'interface g0/0', 'ip nat inside', 'interface g0/1', 'ip nat outside', 'exit', 'access-list 1 permit 192.168.1.0 0.0.0.255', 'ip nat inside source list 1 interface g0/1 overload', 'ip route 0.0.0.0 0.0.0.0 203.0.113.1', 'end', 'show ip nat translations', 'ping 8.8.8.8'],
  },
  {
    id: 'dhcp', title: 'DHCP server and relay', obj: ['1.7'], lesson: 'd1-dhcp',
    intro: 'R1 serves DHCP for the LAN on G0/0 (192.168.10.0/24, two clients waiting) and relays for the LAN on G0/1 to the central server 10.99.0.10.',
    make: () => dev('router', 'R1', [G(0), G(1)], { connected: [G(0), G(1)], dhcpClients: { [G(0)]: ['0050.7966.4201', '0050.7966.4202'] } }, ['interface g0/0', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown', 'interface g0/1', 'ip address 10.20.0.1 255.255.255.0', 'no shutdown']),
    tasks: [
      { text: 'Exclude 192.168.10.1 – 192.168.10.10', check: (d) => d.dhcpExcluded.some(([a, b]) => a === '192.168.10.1' && b === '192.168.10.10') },
      { text: 'Pool **LAN10** with network 192.168.10.0/24', check: (d) => d.pools.LAN10?.network === '192.168.10.0' && d.pools.LAN10?.mask === '255.255.255.0' },
      { text: 'Pool options: default-router 192.168.10.1 and a DNS server', check: (d) => d.pools.LAN10?.router === '192.168.10.1' && (d.pools.LAN10?.dns.length ?? 0) > 0 },
      { text: 'G0/1: relay to 10.99.0.10 («ip helper-address»)', check: (d) => I(d, G(1)).helper.includes('10.99.0.10') },
      { text: 'Clients on G0/0 received leases («show ip dhcp binding»)', check: (d) => { const s = { mode: 'priv' as const, ctx: [] as string[] }; return exec(d, s, 'show ip dhcp binding').out.includes('192.168.10.11'); } },
    ],
    suggestions: ['enable', 'configure terminal', 'ip dhcp excluded-address 192.168.10.1 192.168.10.10', 'ip dhcp pool LAN10', 'network 192.168.10.0 255.255.255.0', 'default-router 192.168.10.1', 'dns-server 10.99.0.53', 'exit', 'interface g0/1', 'ip helper-address 10.99.0.10', 'end', 'show ip dhcp binding', 'show ip dhcp pool', 'show ip interface g0/1'],
  },
  {
    id: 'l2sec', title: 'DHCP snooping and Dynamic ARP Inspection', obj: ['4.7'], lesson: 'd4-l2sec',
    intro: 'Protect VLAN 10 against rogue DHCP servers and ARP spoofing. Gi0/24 is the uplink toward the DHCP relay; Gi0/1–4 are user ports.',
    make: () => dev('switch', 'ASW1', [...range(1, 4), G(24)], { connected: [G(1), G(24)] }, ['vlan 10', 'interface range g0/1 - 4', 'switchport mode access', 'switchport access vlan 10', 'interface g0/24', 'switchport mode trunk']),
    tasks: [
      { text: 'Enable DHCP snooping globally', check: (d) => has(d, 'ip dhcp snooping') },
      { text: 'Enable DHCP snooping for VLAN 10', check: (d) => d.extraGlobal.some((x) => /^ip dhcp snooping vlan .*\b10\b/.test(x)) },
      { text: 'Disable Option 82 insertion', check: (d) => has(d, 'no ip dhcp snooping information option') },
      { text: 'Trust Gi0/24 for DHCP snooping', check: (d) => I(d, G(24)).extra.includes('ip dhcp snooping trust') },
      { text: 'Rate-limit DHCP on Gi0/1 to 10 pps', check: (d) => I(d, G(1)).extra.includes('ip dhcp snooping limit rate 10') },
      { text: 'Enable DAI for VLAN 10 and trust Gi0/24 for ARP inspection', check: (d) => d.extraGlobal.some((x) => /^ip arp inspection vlan .*\b10\b/.test(x)) && I(d, G(24)).extra.includes('ip arp inspection trust') },
    ],
    suggestions: ['enable', 'configure terminal', 'ip dhcp snooping', 'ip dhcp snooping vlan 10', 'no ip dhcp snooping information option', 'ip arp inspection vlan 10', 'interface g0/24', 'ip dhcp snooping trust', 'ip arp inspection trust', 'interface g0/1', 'ip dhcp snooping limit rate 10', 'end', 'show running-config'],
  },
  {
    id: 'portsec', title: 'Port security and err-disabled ports', obj: ['4.7'], lesson: 'd4-l2sec2',
    intro: 'Gi0/2 has an IP phone and a PC (2 MACs). Gi0/3 has a PC and someone\'s personal switch with a laptop (2 MACs).',
    make: () => dev('switch', 'ASW1', range(1, 4), { connected: [G(1), G(2), G(3)], macs: [{ vlan: 10, mac: '0050.7966.0201', port: 'Gi0/2' }, { vlan: 10, mac: '0011.2233.0202', port: 'Gi0/2' }, { vlan: 10, mac: '0050.7966.0301', port: 'Gi0/3' }, { vlan: 10, mac: '00aa.bbcc.0302', port: 'Gi0/3' }] }, ['vlan 10']),
    tasks: [
      { text: 'Gi0/2: access mode, VLAN 10, port security enabled', check: (d) => I(d, G(2)).mode === 'access' && I(d, G(2)).accessVlan === 10 && I(d, G(2)).psec },
      { text: 'Gi0/2: maximum 2, sticky learning, violation restrict', check: (d) => I(d, G(2)).psecMax === 2 && I(d, G(2)).psecSticky && I(d, G(2)).psecViolation === 'restrict' },
      { text: 'Gi0/3: access mode with port security at default settings', check: (d) => I(d, G(3)).mode === 'access' && I(d, G(3)).psec && I(d, G(3)).psecMax === 1 },
      { text: 'Observe: Gi0/3 is err-disabled («show interfaces status», «show port-security interface g0/3»)', check: (d) => intfStatus(d, I(d, G(3)))[1].includes('err') },
    ],
    suggestions: ['enable', 'configure terminal', 'interface g0/2', 'switchport mode access', 'switchport access vlan 10', 'switchport port-security maximum 2', 'switchport port-security mac-address sticky', 'switchport port-security violation restrict', 'switchport port-security', 'interface g0/3', 'switchport mode access', 'switchport port-security', 'end', 'show port-security', 'show port-security interface g0/3', 'show interfaces status', 'show mac address-table'],
  },
  {
    id: 'snmp', title: 'SNMP, syslog and NTP', obj: ['5.4', '5.6'], lesson: 'd5-snmp',
    intro: 'Integrate R1 with the NOC: NMS 10.99.0.50, syslog server 10.99.0.60, NTP server 10.99.0.123.',
    make: () => dev('router', 'R1', [G(0)], { connected: [G(0)] }),
    tasks: [
      { text: 'ACL 20 permitting host 10.99.0.50', check: (d) => !!d.acls['20']?.lines.some((l) => /permit (host )?10\.99\.0\.50/.test(l.text)) },
      { text: 'Read-only community restricted by ACL 20', check: (d) => d.extraGlobal.some((x) => /^snmp-server community \S+ RO 20$/.test(x)) },
      { text: 'SNMP location and contact', check: (d) => d.extraGlobal.some((x) => x.startsWith('snmp-server location')) && d.extraGlobal.some((x) => x.startsWith('snmp-server contact')) },
      { text: 'Send v2c traps to 10.99.0.50', check: (d) => d.extraGlobal.some((x) => x.startsWith('snmp-server host 10.99.0.50')) },
      { text: 'Syslog to 10.99.0.60 at level notifications', check: (d) => has(d, 'logging host 10.99.0.60') && d.extraGlobal.some((x) => x === 'logging trap notifications' || x === 'logging trap 5') },
      { text: 'NTP server 10.99.0.123', check: (d) => has(d, 'ntp server 10.99.0.123') },
    ],
    suggestions: ['enable', 'configure terminal', 'access-list 20 permit host 10.99.0.50', 'snmp-server community N0tPublic RO 20', 'snmp-server location DC1-Rack12', 'snmp-server contact noc@corp.example', 'snmp-server host 10.99.0.50 version 2c N0tPublic', 'logging host 10.99.0.60', 'logging trap notifications', 'ntp server 10.99.0.123', 'end', 'show running-config', 'show logging'],
  },
  {
    id: 'ipv6', title: 'IPv6 addressing, EUI-64 and static routing', obj: ['1.4', '3.2'], lesson: 'd1-ipv6-config',
    intro: 'Enable IPv6 on R1: a static address on the LAN, an EUI-64 address on the uplink, and an IPv6 default route.',
    make: () => dev('router', 'R1', [G(0), G(1)], { connected: [G(0), G(1)] }, ['interface g0/0', 'no shutdown', 'interface g0/1', 'no shutdown']),
    tasks: [
      { text: '«ipv6 unicast-routing»', check: (d) => d.ipv6Routing },
      { text: 'G0/0: 2001:db8:acad:10::1/64', check: (d) => I(d, G(0)).ipv6.some((a) => a.toUpperCase() === '2001:DB8:ACAD:10::1/64') },
      { text: 'G0/0: link-local FE80::1', check: (d) => I(d, G(0)).ipv6ll === 'FE80::1' },
      { text: 'G0/1: 2001:db8:acad:20::/64 with «eui-64»', check: (d) => I(d, G(1)).ipv6.some((a) => a.toUpperCase().startsWith('2001:DB8:ACAD:20:')) },
      { text: 'Default route ::/0 via 2001:db8:acad:20::2', check: (d) => d.v6routes.some((r) => r.prefix === '::/0' && r.nh.toLowerCase().startsWith('2001:db8:acad:20::2')) },
    ],
    suggestions: ['enable', 'configure terminal', 'ipv6 unicast-routing', 'interface g0/0', 'ipv6 address 2001:db8:acad:10::1/64', 'ipv6 address fe80::1 link-local', 'interface g0/1', 'ipv6 address 2001:db8:acad:20::/64 eui-64', 'exit', 'ipv6 route ::/0 2001:db8:acad:20::2', 'end', 'show ipv6 interface brief', 'show ipv6 route'],
  },
];

export const FREEPLAY: { id: string; title: string; make: () => Device }[] = [
  { id: 'free-switch', title: 'Free play: Layer 2 access switch (2960-style)', make: () => createDevice({ kind: 'switch', intfs: [...range(1, 8), G(24)], env: { connected: [G(1), G(2), G(24)], macs: [{ vlan: 1, mac: '0050.7966.0001', port: 'Gi0/1' }, { vlan: 1, mac: '0050.7966.0002', port: 'Gi0/2' }], cdp: [{ dev: 'DSW1', local: 'Gig 0/24', hold: 151, cap: 'R S I', platform: 'C9300-24T', port: 'Gig 1/0/10' }] } }) },
  { id: 'free-l3', title: 'Free play: Layer 3 switch (Catalyst 9300-style)', make: () => createDevice({ kind: 'l3switch', intfs: ['GigabitEthernet1/0/1', 'GigabitEthernet1/0/2', 'GigabitEthernet1/0/3', 'GigabitEthernet1/0/4', 'GigabitEthernet1/0/24'], env: { connected: ['GigabitEthernet1/0/1', 'GigabitEthernet1/0/2', 'GigabitEthernet1/0/24'] } }) },
  { id: 'free-router', title: 'Free play: Router (ISR 4000-style)', make: () => createDevice({ kind: 'router', intfs: [G(0), G(1), G(2)], env: { connected: [G(0), G(1)], hosts: ['8.8.8.8'] } }) },
];

export const challengeById = (id: string) => CHALLENGES.find((c) => c.id === id);
