import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const d5: Lesson[] = [
  {
    id: 'd5-mgmt', domain: '5', title: 'Network management approaches: device, cloud, controller, automation and Infrastructure as Code', objectives: ['5.3'], scope: 'exam', minutes: 45,
    learn: ['Compare device-based, cloud-based, controller-based and automation-based management', 'Explain SDN concepts: overlay, underlay, fabric, northbound/southbound APIs', 'Describe Infrastructure as Code and its benefits', 'Recognise REST APIs, JSON/YAML, NETCONF/RESTCONF'],
    intuition: `
      Managing devices one by one with the CLI is like adjusting every streetlight in a city by climbing each pole. A **controller** is a central control room. **Cloud** management puts the control room on the Internet. **Automation** writes scripts so robots climb the poles. **Infrastructure as Code** writes down how every light should be in a version-controlled blueprint, and robots make reality match it.
    `,
    technical: `
      ### Approaches
      | Approach | How it works | Pros | Cons | Examples |
      |---|---|---|---|---|
      | **Device-based (traditional)** | Each device configured individually via CLI/GUI (SSH, console), SNMP monitoring | Full control, no dependencies | Slow, error-prone, configuration drift, doesn't scale | IOS CLI |
      | **Controller-based** | A central controller holds intent/policy and programs devices via **southbound APIs**; admins/apps use **northbound APIs** | Consistency, fabric-wide policy, visibility | Controller is a critical system; learning curve | Cisco Catalyst Center (formerly DNA Center), SD-Access, Catalyst SD-WAN Manager, ACI APIC, WLC |
      | **Cloud-based** | Devices register to a cloud dashboard over the Internet; vendor runs the controller | Zero-touch provisioning, no on-prem servers, easy multi-site | Requires Internet, subscription, data in cloud | Cisco Meraki, Catalyst cloud monitoring |
      | **Automation-based** | Scripts/tools push configuration and collect state across many devices | Speed, repeatability, fewer errors | Needs skills, testing, source of truth | Ansible, Python (Netmiko, NAPALM), Terraform |
      | **Infrastructure as Code (IaC)** | Desired state defined in declarative files stored in **Git**, applied by tools, often through CI/CD pipelines | Versioning, peer review, rollback, idempotence, documentation | Process discipline required | Ansible playbooks, Terraform, GitOps |

      ### SDN vocabulary
      - **Underlay**: the physical network (routers/switches running IP routing such as IS-IS/OSPF).
      - **Overlay**: virtual networks/tunnels on top (VXLAN, LISP, IPsec in SD-WAN).
      - **Fabric**: underlay + overlay managed as one system.
      - **Northbound API (NBI)**: between controller and applications/administrators — typically **REST** (HTTPS + JSON).
      - **Southbound API (SBI)**: between controller and devices — NETCONF, RESTCONF, gNMI, OpenFlow, SSH/CLI, SNMP.
      - The controller centralises much of the **control/management plane**; devices keep forwarding (data plane).

      ### APIs and data formats (awareness)
      - **REST**: HTTP verbs **GET** (read), **POST** (create), **PUT** (replace), **PATCH** (modify), **DELETE**; stateless; status codes 200 OK, 201 Created, 204 No Content, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 500 Server Error.
      - **JSON**: «{"hostname": "R1", "interfaces": [{"name": "Gi0/0", "enabled": true}]}» — objects {}, arrays [], strings, numbers, booleans, null.
      - **YAML**: indentation-based, used by Ansible.
      - **YANG** data models; **NETCONF** (SSH, TCP 830, XML) and **RESTCONF** (HTTPS, JSON/XML).

      ### IaC principles
      - **Declarative** (describe the end state) vs imperative (list steps).
      - **Idempotent**: running it twice gives the same result, no extra changes.
      - **Source of truth** in version control; changes via pull requests and automated tests; **drift detection** compares live state with the code.
    `,
    visual: { md: '~~~text\n         Apps / scripts / admins\n                 │  Northbound API (REST/JSON over HTTPS)\n        ┌────────▼─────────┐\n        │    Controller     │  intent, policy, assurance\n        └──┬─────┬─────┬───┘\n           │ Southbound APIs (NETCONF / RESTCONF / SSH / SNMP / gNMI)\n        [SW1]  [SW2]  [R1] ...   ← data plane stays on devices\n\n   IaC: Git repo (YAML/Jinja/Terraform) ──PR/review──▶ CI pipeline tests ──▶ Ansible/Terraform apply ──▶ devices\n~~~', caption: 'Controller-based architecture and an IaC pipeline.' },
    realWorld: `
      A retailer manages 3,000 stores with Meraki cloud dashboards; a bank runs SD-Access via Catalyst Center in HQ campuses and SD-WAN to branches; the network automation team keeps device configs as Jinja templates + YAML variables in Git and deploys with Ansible after peer review.
    `,
    packet: `
      A REST call is an HTTPS request: «GET https://controller/api/v1/network-device» with an authentication token header returns a JSON body listing devices. A NETCONF session runs over SSH (TCP 830) exchanging XML RPCs such as «<get-config>».
    `,
    config: `
      Enabling programmatic interfaces on IOS XE (so controllers/automation can use them):
      ~~~ios
      R1(config)# netconf-yang                      ! NETCONF over SSH, TCP 830
      R1(config)# restconf                          ! RESTCONF over HTTPS
      R1(config)# ip http secure-server
      R1(config)# ip http authentication local
      ~~~
      Example RESTCONF request (from a PC):
      ~~~text
      GET https://10.0.0.1/restconf/data/ietf-interfaces:interfaces
      Accept: application/yang-data+json
      ~~~
    `,
    verify: `«show netconf-yang status», «show platform software yang-management process» (IOS XE), and on controllers the device inventory/compliance pages. For IaC, «git log» shows who changed what and when.`,
    troubleshoot: `
      - Controller cannot manage a device → reachability, credentials, NETCONF/SSH disabled, certificate trust.
      - Configuration drift → someone changed a device manually; reconcile with the source of truth.
      - API returns 401/403 → token expired or insufficient role; 404 → wrong URL; 400 → malformed JSON.
    `,
    traps: [
      '**Northbound** = controller ↔ applications (REST); **southbound** = controller ↔ devices (NETCONF, RESTCONF, OpenFlow, SSH).',
      'Controller-based networks centralise control/management; devices still forward traffic.',
      'Cloud-based management (Meraki) needs Internet connectivity to the cloud for management.',
      'IaC is declarative, version-controlled and idempotent.',
      'REST: GET read, POST create, PUT replace, PATCH update, DELETE remove.',
    ],
    quiz: [
      q('d5m1', '5.3', 'Which interface does a controller use to program network devices?', [['Northbound API', 'Used by applications to talk to the controller.'], ['Southbound API', 'Correct.'], ['Eastbound API', 'Not a standard term on the exam.'], ['The console port only', 'No.']], 1),
      q('d5m2', '5.3', 'What is a key benefit of Infrastructure as Code?', [['Eliminates the need for testing', 'Testing is part of IaC pipelines.'], ['Configurations are version-controlled, reviewable and repeatable', 'Correct.'], ['Removes the need for device credentials', 'No.'], ['Works only with SNMP', 'No.']], 1),
      q('d5m3', '5.3', 'Which management approach has devices register to a vendor-hosted dashboard over the Internet?', [['Device-based', 'Per-device CLI.'], ['Controller-based on-premises', 'Controller is local.'], ['Cloud-based', 'Correct (e.g. Meraki).'], ['Out-of-band console', 'No.']], 2),
      q('d5m4', '5.3', 'Which HTTP method is used to retrieve data from a REST API?', [['POST', 'Create.'], ['GET', 'Correct.'], ['PUT', 'Replace.'], ['DELETE', 'Remove.']], 1),
    ],
    drag: [match('d5md1', '5.3', 'Match each management approach to an example.', [['Device-based', 'SSH to each router and use the CLI'], ['Controller-based', 'Catalyst Center programming switches via APIs'], ['Cloud-based', 'Meraki dashboard'], ['Automation-based', 'Ansible playbook pushing VLANs to 200 switches'], ['Infrastructure as Code', 'Desired state in Git applied by a CI/CD pipeline']], 'Approaches can be combined.')],
    lab: { task: 'For a company with 5 campuses (Catalyst switches), 300 small branches and a 6-person network team, propose a management approach for each part and justify it.', solution: 'Campuses: controller-based (Catalyst Center/SD-Access) for policy and assurance. Branches: cloud-based (Meraki) or SD-WAN controller for zero-touch deployment without local IT. Team: adopt IaC (configs/templates in Git, Ansible) for repeatable changes and drift detection; keep device CLI for break-fix.' },
    summary: ['Device-based CLI vs controller vs cloud vs automation vs IaC.', 'NBI REST/JSON; SBI NETCONF/RESTCONF/SSH/OpenFlow.', 'Underlay/overlay/fabric.', 'IaC: declarative, Git, idempotent, CI/CD, drift detection.'],
    cards: [['Northbound API typical format', 'REST over HTTPS with JSON.'], ['NETCONF transport/port', 'SSH, TCP 830.'], ['Idempotent means…', 'Applying the same config again produces no further change.']],
    refs: [BLUEPRINT, rfc(6241, 'NETCONF'), rfc(8040, 'RESTCONF'), rfc(7950, 'YANG 1.1')],
  },
  {
    id: 'd5-snmp', domain: '5', title: 'SNMP in network operations', objectives: ['5.4'], scope: 'exam', minutes: 35,
    learn: ['Describe SNMP managers, agents, MIBs and OIDs', 'Compare Get/Set/Trap/Inform operations', 'Compare SNMPv1, v2c and v3 security', 'Configure basic SNMPv2c and SNMPv3 on IOS'],
    intuition: `
      SNMP is a doctor's check-up system for network devices. The **manager** (NMS) regularly asks each **agent** "what's your temperature, how busy are your interfaces?" (polls), and agents can also call the doctor immediately when something bad happens (traps). The **MIB** is the standard list of questions that can be asked.
    `,
    technical: `
      ### Components
      - **SNMP manager / NMS**: monitoring software (e.g. SolarWinds, PRTG, LibreNMS, Catalyst Center).
      - **SNMP agent**: software on the device answering requests and sending notifications.
      - **MIB (Management Information Base)**: a structured database of variables, each identified by an **OID** (object identifier) such as 1.3.6.1.2.1.1.5.0 (sysName).

      ### Operations
      | Message | Direction | Purpose |
      |---|---|---|
      | **Get / GetNext / GetBulk** (v2c+) | manager → agent | read values |
      | **Set** | manager → agent | change values (rarely used; avoid RW communities) |
      | **Trap** | agent → manager | unsolicited notification, **not acknowledged** |
      | **Inform** (v2c+) | agent → manager | notification that **is acknowledged** |
      | Response | agent → manager | answer to get/set |
      Ports: agent listens on **UDP 161**; manager receives traps/informs on **UDP 162**.

      ### Versions
      | Version | Authentication | Encryption | Notes |
      |---|---|---|---|
      | v1 | community string (plaintext) | none | obsolete |
      | **v2c** | community string (plaintext) | none | adds GetBulk, Inform; widely used but insecure |
      | **v3** | **usernames**, HMAC (SHA/MD5) | **AES/DES** | security levels: **noAuthNoPriv**, **authNoPriv**, **authPriv** — use authPriv |
      Communities: **RO** (read-only) and **RW** (read-write). Restrict with an ACL.

      ### SNMP vs streaming telemetry
      Modern networks increasingly use **model-driven telemetry** (gNMI/NETCONF dial-out push) for high-frequency data; SNMP remains universal for basic monitoring.
    `,
    visual: { md: '~~~text\n   NMS (manager) 10.99.0.50\n      │  GetRequest sysUpTime / ifInOctets  (UDP 161) ──▶ [R1 agent]\n      │ ◀── Response (values)\n      │ ◀── Trap: linkDown Gi0/1  (UDP 162, unacknowledged)\n      │ ◀── Inform: BGP down (UDP 162) ──▶ ack\n~~~', caption: 'SNMP polling and notifications.' },
    realWorld: `
      Every NMS polls interface counters (ifInOctets/ifOutOctets) every 1–5 minutes to graph utilisation, polls CPU/memory/temperature, and receives traps for link down, power supply failure, or authentication failure. Security teams require SNMPv3 authPriv and ACL-restricted access.
    `,
    packet: `
      An SNMPv2c GetRequest is a UDP datagram to port 161 carrying the community string in clear text and a list of OIDs; the response carries OID/value pairs. A trap is sent from the device to UDP 162 with an OID identifying the event and variable bindings.
    `,
    config: `
      ~~~ios
      ! SNMPv2c (read-only, restricted to the NMS)
      R1(config)# access-list 20 permit host 10.99.0.50
      R1(config)# snmp-server community N0tPublic RO 20
      R1(config)# snmp-server location DC1-Row4-Rack12
      R1(config)# snmp-server contact noc@corp.example
      R1(config)# snmp-server host 10.99.0.50 version 2c N0tPublic
      R1(config)# snmp-server enable traps                       ! or specific: snmp-server enable traps snmp linkdown linkup
      ! SNMPv3 authPriv
      R1(config)# snmp-server group NMS-GROUP v3 priv
      R1(config)# snmp-server user nmsuser NMS-GROUP v3 auth sha AuthP@ss123 priv aes 128 PrivP@ss123
      R1(config)# snmp-server host 10.99.0.50 version 3 priv nmsuser
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show snmp                  ! packet counters, traps sent
      R1# show snmp community
      R1# show snmp user
      R1# show snmp group
      R1# show snmp host
      ~~~
      From the NMS: «snmpwalk -v2c -c N0tPublic 10.0.0.1 1.3.6.1.2.1.1» or «snmpget -v3 -l authPriv -u nmsuser -a SHA -A … -x AES -X … 10.0.0.1 sysUpTime.0».
    `,
    troubleshoot: `
      - NMS gets timeouts → wrong community/credentials, ACL on the community blocks the NMS, UDP 161 filtered, wrong SNMP version.
      - No traps arrive → «snmp-server host» missing/wrong, traps not enabled, UDP 162 filtered, wrong source interface («snmp-server trap-source loopback0»).
      - SNMPv3 "unknown user/authentication failure" → mismatched auth/priv passwords or algorithms.
    `,
    traps: [
      'Agent = UDP **161**; traps/informs to manager = UDP **162**.',
      'Trap = **unacknowledged**; Inform = **acknowledged**.',
      'v1/v2c use **community strings in clear text**; **v3** adds authentication (users, HMAC) and encryption (authPriv).',
      'RO vs RW communities; restrict with an ACL.',
      'MIB = database; OID = identifier of a variable.',
    ],
    quiz: [
      q('d5s1', '5.4', 'Which SNMP message is sent by an agent and acknowledged by the manager?', [['Trap', 'Traps are not acknowledged.'], ['Inform', 'Correct.'], ['Get', 'Sent by the manager.'], ['Set', 'Sent by the manager.']], 1),
      q('d5s2', '5.4', 'Which SNMP version provides authentication and encryption?', [['v1', 'Community strings only.'], ['v2c', 'Community strings only.'], ['v3 with authPriv', 'Correct.'], ['v3 with noAuthNoPriv', 'No authentication or encryption.']], 2),
      q('d5s3', '5.4', 'On which port does an SNMP manager receive traps?', [['UDP 161', 'Agent port for polling.'], ['UDP 162', 'Correct.'], ['TCP 162', 'SNMP uses UDP.'], ['UDP 514', 'Syslog.']], 1),
    ],
    drag: [match('d5sd1', '5.4', 'Match each SNMP term to its definition.', [['Manager (NMS)', 'Polls devices and receives notifications'], ['Agent', 'Software on the device that answers SNMP requests'], ['MIB', 'Structured database of manageable objects'], ['OID', 'Numeric identifier of a MIB object'], ['Trap', 'Unacknowledged notification from agent'], ['Community string', 'Shared plaintext "password" in v1/v2c']], 'Core SNMP vocabulary for objective 5.4.')],
    lab: { task: 'Terminal Lab "SNMP and syslog": configure an RO community restricted by ACL 20 to host 10.99.0.50, set location and contact, and point traps to 10.99.0.50 using v2c.', solution: '~~~ios\nconfigure terminal\naccess-list 20 permit host 10.99.0.50\nsnmp-server community N0tPublic RO 20\nsnmp-server location DC1-Rack12\nsnmp-server contact noc@corp.example\nsnmp-server host 10.99.0.50 version 2c N0tPublic\nend\nshow running-config\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-snmp' } },
    summary: ['Manager polls agents (UDP 161); agents send traps/informs (UDP 162).', 'MIBs hold objects identified by OIDs.', 'v2c communities are cleartext; v3 authPriv adds users, HMAC, AES.', 'Configure community + ACL, location/contact, host, traps.'],
    cards: [['SNMP agent port', 'UDP 161.'], ['Trap vs inform', 'Trap unacknowledged; inform acknowledged.'], ['SNMPv3 most secure level', 'authPriv.']],
    refs: [rfc(3411, 'Architecture for SNMP Management Frameworks'), rfc(3414, 'User-based Security Model for SNMPv3'), rfc(3416, 'SNMPv2 Protocol Operations'), BLUEPRINT],
  },
  {
    id: 'd5-syslog', domain: '5', title: 'Syslog: message format, severity levels and facilities', objectives: ['5.6'], scope: 'exam', minutes: 35,
    learn: ['Read every part of an IOS syslog message', 'Memorise severity levels 0–7', 'Explain facilities', 'Configure logging destinations, levels, timestamps and NTP for accurate times'],
    intuition: `
      Syslog is the device's diary. Each entry says **when** something happened, **which subsystem** it concerns, **how serious** it is, and **what** happened. Severity numbers run backwards from what you might expect: **0 is the end of the world**, 7 is chatter for debugging.
    `,
    technical: `
      ### IOS message format
      ~~~text
      *Dec 12 22:03:11.104: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to up
       └─ timestamp ──────┘   └facility┘ │ └mnemonic┘ └─────────────────── description ───────────────────────┘
                                         └ severity (5 = notification)
      ~~~
      Optional: a sequence number before the timestamp («service sequence-numbers»). An asterisk before the time means the clock is not authoritative (not NTP-synchronised).

      ### Severity levels (lower = more severe)
      | Level | Keyword | Meaning | Example |
      |---|---|---|---|
      | **0** | emergencies | system unusable | |
      | **1** | alerts | immediate action needed | temperature critical |
      | **2** | critical | critical conditions | |
      | **3** | errors | error conditions | «%LINK-3-UPDOWN» |
      | **4** | warnings | warning conditions | «%CDP-4-NATIVE_VLAN_MISMATCH» |
      | **5** | notifications | normal but significant | «%LINEPROTO-5-UPDOWN», «%SYS-5-CONFIG_I» |
      | **6** | informational | informational | «%SEC-6-IPACCESSLOGP» |
      | **7** | debugging | debug output | |
      Mnemonic: "**E**very **A**wesome **C**isco **E**ngineer **W**ill **N**eed **I**ce cream **D**aily".
      Configuring a level means "**this level and everything more severe**": «logging trap warnings» (4) sends levels 0–4.

      ### Facilities
      - In the **IOS message**, the facility is the subsystem that produced it: LINK, LINEPROTO, SYS, OSPF, SPANTREE, SEC, DHCPD, PM, CDP…
      - In the **syslog protocol** (RFC 5424), facility is a code (0–23, e.g. local0–local7 = 16–23) that the receiving server uses to sort messages; IOS sends **local7** by default («logging facility local5» to change).
      - Priority value (PRI) = facility × 8 + severity.

      ### Destinations
      | Destination | Command | Default |
      |---|---|---|
      | Console | «logging console <level>» | debugging (7) |
      | VTY (SSH/Telnet) | «terminal monitor» per session + «logging monitor <level>» | off until terminal monitor |
      | Buffer (RAM) | «logging buffered <size> <level>» | varies |
      | Syslog server | «logging host <ip>» + «logging trap <level>» | informational (6) |
      Syslog uses **UDP 514** by default (TCP/TLS optional).

      ### Accurate time
      Logs are useless without correct timestamps: «service timestamps log datetime msec localtime show-timezone», «clock timezone», and **NTP** («ntp server <ip>»; NTP uses UDP 123; stratum = distance from the reference clock).
    `,
    visual: { md: '~~~text\n 0 emergencies  ██████████  most severe\n 1 alerts       █████████\n 2 critical     ████████\n 3 errors       ███████\n 4 warnings     ██████      ← logging trap warnings sends 0–4\n 5 notifications█████\n 6 informational████        ← default for logging trap (syslog server)\n 7 debugging    ███         least severe\n~~~', caption: 'Severity levels: configuring level N includes all levels 0 to N.' },
    realWorld: `
      All devices send logs to central syslog servers/SIEM (Splunk, Elastic, Graylog) at level 6 (or 5 to reduce noise), with NTP-synchronised timestamps so events from many devices can be correlated. Alerts are built on key messages: link down, OSPF adjacency changes, STP topology changes, power supply failures, login failures.
    `,
    packet: `
      A syslog message is a UDP datagram to port 514 containing «<PRI>» (facility × 8 + severity), timestamp, hostname/IP and the message text. Example: local7 (23) × 8 + 5 = <189>.
    `,
    config: `
      ~~~ios
      R1(config)# service timestamps log datetime msec localtime show-timezone
      R1(config)# service sequence-numbers
      R1(config)# clock timezone CET 1
      R1(config)# ntp server 10.99.0.123
      R1(config)# logging buffered 32768 informational
      R1(config)# logging console warnings
      R1(config)# logging host 10.99.0.60
      R1(config)# logging trap notifications           ! send 0–5 to the server
      R1(config)# logging source-interface loopback0
      R1(config)# logging facility local6
      R1(config)# line vty 0 15
      R1(config-line)# logging synchronous
      R1# terminal monitor                               ! see logs in this SSH session
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show logging
      Syslog logging: enabled (0 messages dropped, 0 flushes)
          Console logging: level warnings, 12 messages logged
          Monitor logging: level debugging, 0 messages logged
          Buffer logging:  level informational, 210 messages logged
          Trap logging: level notifications, 98 message lines logged
              Logging to 10.99.0.60  (udp port 514, audit disabled, link up)
      Log Buffer (32768 bytes):
      *Dec 12 22:01:44.517: %SYS-5-CONFIG_I: Configured from console by admin on vty0 (10.99.0.10)
      R1# show ntp status
      R1# show ntp associations
      R1# show clock detail
      ~~~
    `,
    troubleshoot: `
      - No logs on the server → «logging host» missing, level too low/strict, UDP 514 filtered, wrong source interface/IP not allowed on the server.
      - Logs not visible over SSH → «terminal monitor» not entered (per session).
      - Timestamps wrong or starting with «*» → NTP not synchronised; check «show ntp associations».
      - Console flooded → lower «logging console» level or disable it.
    `,
    traps: [
      '**0 emergencies … 7 debugging**; lower number = more severe.',
      'Setting level N includes **N and all lower numbers** (more severe).',
      'In «%LINK-3-UPDOWN», LINK = facility, 3 = severity (errors), UPDOWN = mnemonic.',
      'Syslog = **UDP 514**; NTP = UDP 123.',
      'Default «logging trap» level = **informational (6)**.',
      '«terminal monitor» is needed to see logs in a VTY session.',
    ],
    quiz: [
      q('d5l1', '5.6', 'In «%OSPF-5-ADJCHG: Process 1, Nbr 2.2.2.2 on Gi0/1 from LOADING to FULL», what is the severity?', [['OSPF', 'That is the facility.'], ['5 — notifications', 'Correct.'], ['ADJCHG', 'That is the mnemonic.'], ['1 — the process ID', 'The process ID is in the description.']], 1),
      q('d5l2', '5.6', '«logging trap warnings» is configured. Which severities are sent to the syslog server?', [['4 only', 'Configured level includes all more severe levels.'], ['0 through 4', 'Correct.'], ['4 through 7', 'Inverted.'], ['All levels', 'No.']], 1),
      q('d5l3', '5.6', 'Which severity level is "errors"?', [['2', 'Critical.'], ['3', 'Correct.'], ['4', 'Warnings.'], ['6', 'Informational.']], 1),
      q('d5l4', '5.6', 'An engineer connected via SSH does not see log messages. What should they enter?', [['logging console', 'Affects the console line only.'], ['terminal monitor', 'Correct.'], ['logging synchronous', 'Controls line output formatting.'], ['debug all', 'Dangerous and does not enable display.']], 1),
    ],
    drag: [order('d5ld1', '5.6', 'Order the syslog severity levels from 0 to 7.', ['Emergencies', 'Alerts', 'Critical', 'Errors', 'Warnings', 'Notifications', 'Informational', 'Debugging'], '"Every Awesome Cisco Engineer Will Need Ice cream Daily".'), match('d5ld2', '5.6', 'Match each part of «%LINK-3-UPDOWN: Interface Gi0/1, changed state to down».', [['LINK', 'Facility'], ['3', 'Severity (errors)'], ['UPDOWN', 'Mnemonic'], ['Interface Gi0/1, changed state to down', 'Description']], 'Facility-Severity-Mnemonic: description.')],
    lab: { task: 'Terminal Lab "SNMP and syslog" also asks you to send logs to 10.99.0.60 at level notifications and configure an NTP server. Complete it and read «show logging».', solution: '~~~ios\nconfigure terminal\nlogging host 10.99.0.60\nlogging trap notifications\nntp server 10.99.0.123\nend\nshow logging\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-snmp' } },
    summary: ['Format: timestamp %FACILITY-SEVERITY-MNEMONIC: description.', 'Severities 0 emergencies … 7 debugging; level N includes 0–N.', 'Destinations: console, monitor (terminal monitor), buffer, server (UDP 514).', 'Use NTP and service timestamps for correlation.'],
    cards: [['Severity 4 keyword', 'Warnings.'], ['Severity 6 keyword', 'Informational.'], ['Syslog port', 'UDP 514.'], ['Command to view logs in an SSH session', '«terminal monitor».']],
    refs: [rfc(5424, 'The Syslog Protocol'), rfc(5905, 'NTPv4'), BLUEPRINT],
  },
  {
    id: 'd5-ansible', domain: '5', title: 'Configuration management with Ansible', objectives: ['5.5'], scope: 'exam', minutes: 45,
    learn: ['Describe Ansible architecture: control node, inventory, modules, playbooks', 'Read and write simple YAML playbooks for Cisco IOS', 'Run ad-hoc commands and playbooks', 'Compare Ansible with Puppet/Chef/Terraform (awareness)'],
    intuition: `
      Ansible is a stage director with a script. The **inventory** is the cast list, the **playbook** is the script, each **task** is a stage direction, and **modules** are the actors' skills ("configure a VLAN", "run show version"). The director needs no special software installed on the actors — it just talks to them over SSH.
    `,
    technical: `
      ### Architecture
      - **Control node**: the Linux machine (or container) where Ansible runs. Managed devices need **no agent** — Ansible is **agentless**, using **SSH** (network_cli) or APIs (NETCONF, HTTPAPI).
      - **Inventory**: list of hosts and groups (INI or YAML), with variables (ansible_host, ansible_network_os, credentials via Ansible Vault).
      - **Modules**: units of work, e.g. «cisco.ios.ios_command» (run show commands), «cisco.ios.ios_config» (push config lines), «cisco.ios.ios_vlans», «cisco.ios.ios_interfaces» (resource modules, declarative), «cisco.ios.ios_facts».
      - **Playbook**: YAML file with one or more **plays**; each play targets hosts and runs **tasks** in order. **Roles** package reusable tasks/templates; **Jinja2 templates** generate configs from variables.
      - **Push model**: the control node pushes changes (Puppet/Chef traditionally use agents and a pull model).
      - **Idempotence**: well-written tasks only change what differs from the desired state; results show «ok» (no change) or «changed».

      ### Inventory example (YAML)
      ~~~yaml
      all:
        children:
          access_switches:
            hosts:
              sw1: { ansible_host: 10.0.0.11 }
              sw2: { ansible_host: 10.0.0.12 }
        vars:
          ansible_connection: ansible.netcommon.network_cli
          ansible_network_os: cisco.ios.ios
          ansible_user: automation
          ansible_password: "{{ vault_password }}"
      ~~~
      ### Playbook example
      ~~~yaml
      ---
      - name: Standard VLANs and backup
        hosts: access_switches
        gather_facts: false
        tasks:
          - name: Ensure VLANs exist
            cisco.ios.ios_vlans:
              config:
                - vlan_id: 10
                  name: SALES
                - vlan_id: 20
                  name: ENG
              state: merged

          - name: Run show commands
            cisco.ios.ios_command:
              commands:
                - show vlan brief
                - show version | include uptime
            register: out

          - name: Display output
            ansible.builtin.debug:
              var: out.stdout_lines

          - name: Save configuration when changed
            cisco.ios.ios_config:
              save_when: changed
      ~~~
      ### Running
      ~~~text
      $ ansible-playbook -i inventory.yml vlans.yml --check --diff     # dry run, show differences
      $ ansible-playbook -i inventory.yml vlans.yml
      $ ansible access_switches -i inventory.yml -m cisco.ios.ios_command -a "commands='show ip int brief'"   # ad-hoc
      ~~~
      ### Related tools (awareness)
      | Tool | Model | Language |
      |---|---|---|
      | **Ansible** | agentless, push | YAML playbooks |
      | Puppet | agent-based (mostly), pull | Puppet DSL (manifests) |
      | Chef | agent-based, pull | Ruby (recipes, cookbooks) |
      | Terraform | API-driven, declarative state | HCL |
    `,
    visual: { md: '~~~text\n  [Control node: ansible-playbook]\n        │ reads inventory.yml + playbook.yml (+ vault, templates)\n        ├── SSH ──▶ sw1  task 1 ok | task 2 changed\n        ├── SSH ──▶ sw2  task 1 ok | task 2 ok\n        └── SSH ──▶ sw3  task 1 failed (unreachable)\n  PLAY RECAP: sw1 ok=3 changed=1  sw2 ok=3 changed=0  sw3 unreachable=1\n~~~', caption: 'Agentless push execution and the play recap.' },
    realWorld: `
      Teams use Ansible to back up configs nightly, push standard configurations (NTP, AAA, banners, SNMP) to hundreds of devices, audit compliance (does every switch have BPDU Guard on access ports?), and orchestrate upgrades. Playbooks live in Git and run from AWX/Automation Platform with RBAC and logs.
    `,
    packet: `
      For network_cli, Ansible opens an **SSH** session to each device (TCP 22), enters privileged mode if configured («become: yes», «become_method: enable»), sends CLI commands and parses the output. No agent runs on the switch.
    `,
    config: `
      Device prerequisites for Ansible (network_cli): reachable management IP, SSH enabled, a user with sufficient privilege:
      ~~~ios
      SW1(config)# ip domain name corp.local
      SW1(config)# crypto key generate rsa modulus 2048
      SW1(config)# username automation privilege 15 secret Aut0m@tion!
      SW1(config)# line vty 0 15
      SW1(config-line)# login local
      SW1(config-line)# transport input ssh
      ~~~
    `,
    verify: `
      Read the **PLAY RECAP**: «ok» (task ran, nothing to change), «changed» (configuration modified), «failed», «unreachable», «skipped». Use «--check --diff» to preview, and re-run to confirm idempotence (second run should report changed=0).
    `,
    troubleshoot: `
      - «unreachable» → SSH/connectivity/credentials/host key issues.
      - «failed» with authentication errors → wrong user/password/vault, missing enable («become»).
      - YAML errors → indentation (spaces, not tabs), missing colons/dashes.
      - Every run shows «changed» → non-idempotent task (e.g. raw config lines that differ from how IOS stores them).
    `,
    traps: [
      'Ansible is **agentless** and **push**-based; uses **SSH** (or APIs) and **YAML** playbooks.',
      'Inventory = hosts/groups; playbook = plays → tasks → modules.',
      'Puppet/Chef are typically **agent**-based **pull** models.',
      '«--check» performs a dry run.',
    ],
    quiz: [
      q('d5a1', '5.5', 'Which statement about Ansible is true?', [['It requires an agent on each managed device', 'Ansible is agentless.'], ['It uses YAML playbooks and connects over SSH or APIs', 'Correct.'], ['It uses a pull model where devices fetch configuration', 'That describes agent-based tools like Puppet.'], ['Playbooks are written in Ruby', 'Chef uses Ruby.']], 1),
      q('d5a2', '5.5', 'Which file lists the devices Ansible manages and their groups?', [['Playbook', 'Defines tasks.'], ['Inventory', 'Correct.'], ['Module', 'Unit of work.'], ['Template', 'Generates text from variables.']], 1),
      q('d5a3', '5.5', 'Which module would you use to run «show version» on Cisco IOS devices and capture the output?', [['cisco.ios.ios_config', 'Pushes configuration.'], ['cisco.ios.ios_command', 'Correct.'], ['ansible.builtin.copy', 'Copies files to servers.'], ['cisco.ios.ios_vlans', 'Manages VLAN configuration.']], 1),
    ],
    drag: [match('d5ad1', '5.5', 'Match each Ansible component to its role.', [['Control node', 'Machine where Ansible runs'], ['Inventory', 'List of managed hosts and groups'], ['Playbook', 'YAML file of plays and tasks'], ['Module', 'Reusable unit that performs an action'], ['Vault', 'Encrypts secrets such as passwords']], 'Agentless: nothing is installed on the switches.')],
    lab: { task: 'Write a playbook task list that (1) ensures VLAN 30 named VOICE exists on all access switches and (2) captures «show vlan brief». Then explain what the second run of the playbook should report.', solution: '~~~yaml\n- name: VLAN 30\n  hosts: access_switches\n  gather_facts: false\n  tasks:\n    - cisco.ios.ios_vlans:\n        config:\n          - vlan_id: 30\n            name: VOICE\n        state: merged\n    - cisco.ios.ios_command:\n        commands: [show vlan brief]\n      register: out\n~~~\nThe second run should report changed=0 for the VLAN task (idempotence) because VLAN 30 already exists.' },
    summary: ['Agentless push over SSH/APIs; YAML playbooks.', 'Inventory, plays, tasks, modules, roles, templates, vault.', 'ios_command (show), ios_config / resource modules (configure).', 'Idempotence; --check --diff; play recap.'],
    cards: [['Is Ansible agent-based?', 'No — agentless (SSH/APIs).'], ['Playbook format', 'YAML.'], ['Module to run show commands on IOS', 'cisco.ios.ios_command.']],
    refs: [BLUEPRINT, '[Ansible documentation — Network automation](https://docs.ansible.com/ansible/latest/network/index.html)', '[cisco.ios Ansible collection](https://docs.ansible.com/ansible/latest/collections/cisco/ios/index.html)'],
  },
  {
    id: 'd5-ai', domain: '5', title: 'AI in network operations: predictive, generative and agentic AI', objectives: ['5.1'], scope: 'exam', minutes: 45,
    learn: ['Distinguish predictive AI, generative AI and agentic AI', 'Describe AIOps use cases: anomaly detection, root cause analysis, capacity planning', 'Describe the role of agentic AI: goals, planning, tool use, actions, human-in-the-loop', 'Identify risks and guardrails for AI in operations'],
    intuition: `
      **Predictive AI** is a weather forecaster: it learns from history to predict "this link will be congested at 9 am". **Generative AI** is a writer: it produces new text, configs or summaries from a prompt. **Agentic AI** is an assistant with hands: given a goal ("find why Branch 12 is slow"), it plans steps, uses tools (show commands, APIs, ticketing), evaluates results and can act — ideally with a human approving risky actions.
    `,
    technical: `
      ### Three kinds of AI
      | | **Predictive AI / ML** | **Generative AI** | **Agentic AI** |
      |---|---|---|---|
      | Does | classifies, forecasts, detects anomalies from data | creates content (text, code, configs, summaries) | pursues a **goal** autonomously over multiple steps |
      | Based on | statistical/ML models trained on telemetry | large language models (LLMs) | an LLM + **planning**, **memory**, **tools/APIs**, feedback loop |
      | Network examples | baseline traffic, predict failures/capacity, detect anomalies, Wi-Fi client issue prediction | explain a log, draft an ACL, summarise an incident, write a playbook, natural-language queries | triage a ticket: gather show outputs via APIs, correlate, propose/implement a fix, verify, document |
      | Output | a score/prediction | a draft | **actions** + results |

      ### AIOps (AI for IT operations)
      Platforms (e.g. Cisco AI Assistant / AI-driven assurance in Catalyst Center, Meraki, ThousandEyes, Splunk) use ML to: build **dynamic baselines**, detect **anomalies**, **correlate** events to reduce alert noise, suggest **root causes**, and forecast **capacity**.

      ### Agentic AI in network operations (objective 5.1)
      An **AI agent** loop: **perceive** (collect telemetry, logs, tickets) → **reason/plan** (decide next steps toward a goal) → **act** (call tools: show commands, APIs, change systems) → **observe** results → repeat until done → report.
      - **Tools** are exposed via APIs (controller APIs, NETCONF/RESTCONF, ticketing, CMDB, monitoring). Emerging standards such as the **Model Context Protocol (MCP)** describe how agents discover and call tools.
      - **Multi-agent** systems split work among specialised agents (diagnostics agent, change agent, documentation agent).
      - Roles in operations: automated troubleshooting and triage, closed-loop remediation for known issues, compliance checking, change preparation, documentation, chat-based "ask the network" interfaces.
      - **Autonomy levels**: suggest only → act with **human approval (human-in-the-loop)** → act autonomously within strict guardrails for low-risk, well-understood tasks.

      ### Risks and guardrails
      - **Hallucinations**: plausible but wrong output (invented commands, wrong syntax, false root causes) → always validate.
      - **Over-privileged agents**: least privilege, read-only by default, scoped credentials, approval gates for changes, change windows, rollback plans.
      - **Data leakage**: sensitive configs/credentials sent to external models → data classification and approved tools (next lesson).
      - **Prompt injection**: malicious text in logs/tickets/web pages instructing the agent → treat tool output as data, validate actions.
      - **Auditability**: log every agent action; keep humans accountable.
    `,
    visual: { md: '~~~text\n             Goal: "Users at Branch 12 report slow Wi-Fi"\n                         │\n   ┌───────── AI agent (LLM + planner + memory) ─────────┐\n   │ 1 Plan: check WAN, AP health, client RF stats         │\n   │ 2 Act:  call controller API → AP list, RF metrics     │◀── tools: Catalyst Center API,\n   │ 3 Observe: AP-3 channel 6 utilisation 92 %             │    ThousandEyes, ITSM, CLI (read-only)\n   │ 4 Reason: co-channel interference likely               │\n   │ 5 Propose: change AP-3 to channel 11 (needs approval) ─┼──▶ Human approves ✓\n   │ 6 Act + verify: utilisation 35 %, close ticket, document│\n   └────────────────────────────────────────────────────────┘\n~~~', caption: 'An agentic troubleshooting loop with human approval for changes.' },
    realWorld: `
      NOC teams use AI assistants to summarise incidents, query telemetry in natural language and draft configurations; AIOps platforms suppress alert storms by correlating thousands of events into one incident; early agentic deployments automatically gather diagnostics for every new ticket and propose remediations that engineers approve.
    `,
    packet: `
      An agent acting on the network ultimately generates normal management traffic — REST calls to a controller, NETCONF/SSH sessions to devices — authenticated with its own service account. That is why AAA, RBAC, command authorization (TACACS+) and accounting logs remain the control points for AI-driven operations.
    `,
    config: `
      Practical guardrails expressed in device configuration — give an AI agent a read-only, audited account:
      ~~~ios
      R1(config)# username ai-agent privilege 1 secret Ag3ntR3adOnly!
      R1(config)# aaa new-model
      R1(config)# aaa authentication login default group tacacs+ local
      R1(config)# aaa authorization commands 1 default group tacacs+ local     ! TACACS+ policy permits only show commands
      R1(config)# aaa accounting commands 1 default start-stop group tacacs+   ! log every command the agent runs
      ~~~
    `,
    verify: `Review accounting logs (who/what/when), require change tickets for any write action, and compare the agent's claimed results with independent show output.`,
    troubleshoot: `If an AI tool proposes a fix: confirm the symptom with your own data, check the proposed commands exist and fit your platform/version, test in a lab or with «--check», apply in a change window with rollback, verify, and document. Treat AI output as a junior engineer's draft, not as truth.`,
    traps: [
      '**Predictive** = forecasts/detects from data; **generative** = creates content; **agentic** = plans and **acts** toward a goal using tools.',
      'Agentic AI should use **least privilege** and **human-in-the-loop** approval for risky changes.',
      'AI output can **hallucinate** commands — always validate.',
      'AIOps reduces alert noise through correlation and anomaly detection.',
    ],
    quiz: [
      q('d5i1', '5.1', 'Which describes agentic AI in network operations?', [['A model that forecasts link utilisation', 'Predictive AI.'], ['An LLM that writes a summary when asked', 'Generative AI without autonomy.'], ['A system that plans multi-step tasks toward a goal and uses tools/APIs to act and verify results', 'Correct.'], ['A rules-based script with fixed steps', 'Traditional automation, no reasoning/planning.']], 2),
      q('d5i2', '5.1', 'An AIOps platform learns normal traffic per hour and alerts when a link deviates. What type of AI is this?', [['Generative', 'It does not create content.'], ['Predictive / ML anomaly detection', 'Correct.'], ['Agentic', 'It does not plan or act.'], ['Symbolic expert system', 'Not the best description.']], 1),
      q('d5i3', '5.1', 'Which is the most important guardrail before allowing an AI agent to change production configurations?', [['Giving it privilege 15 on all devices for speed', 'Violates least privilege.'], ['Human approval, least-privilege credentials and full audit logging', 'Correct.'], ['Disabling AAA accounting to reduce load', 'Removes auditability.'], ['Letting it learn by trial and error in production', 'Unsafe.']], 1),
    ],
    drag: [match('d5id1', '5.1', 'Match each example to the type of AI.', [['Forecasting when a WAN link will saturate', 'Predictive AI'], ['Drafting an ACL from a natural-language request', 'Generative AI'], ['Gathering diagnostics via APIs, finding the cause, proposing and verifying a fix', 'Agentic AI'], ['Correlating 500 alarms into one incident', 'Predictive AI / AIOps'], ['Summarising a long syslog excerpt', 'Generative AI']], 'Agentic = goal + plan + tools + actions.')],
    lab: { task: 'Design guardrails for an AI agent that will triage "VLAN missing on trunk" tickets: what can it do without approval, what needs approval, and how is it audited?', solution: 'Without approval: read-only show commands via API/TACACS-authorised account (show interfaces trunk, show vlan brief, show cdp neighbors), correlate and write findings to the ticket. With approval: change commands (switchport trunk allowed vlan add X), presented as a diff with rollback, during a change window. Audit: TACACS+ command accounting, ticket history, and automated post-change verification output attached to the ticket.' },
    summary: ['Predictive: forecast/detect; generative: create; agentic: plan + tools + act.', 'AIOps: baselines, anomalies, correlation, root cause, capacity.', 'Agent loop: perceive → plan → act → observe.', 'Guardrails: least privilege, human-in-the-loop, logging, validation, prompt-injection awareness.'],
    cards: [['Agentic AI defining trait', 'Pursues a goal by planning and taking actions with tools, then verifying.'], ['Main risk of generative output', 'Hallucination — plausible but wrong content.'], ['Human-in-the-loop', 'A person approves the agent\'s risky actions before execution.']],
    refs: [BLUEPRINT, '[NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework)'],
  },
  {
    id: 'd5-prompts', domain: '5', title: 'Prompting generative AI for network operations: classification, format, persona, instructions, validation', objectives: ['5.2'], scope: 'exam', minutes: 45,
    learn: ['Select an effective prompt using persona, context, instructions, constraints and output format', 'Apply data classification before sharing data with AI tools', 'Sanitise configurations and logs', 'Validate AI-generated configurations and recommendations'],
    intuition: `
      Asking an AI for help is like briefing a capable contractor who knows nothing about your company. A vague brief ("fix my network") gets a vague result. A good brief says **who they should act as**, **what the situation is**, **exactly what you want**, **what rules to follow**, and **what the deliverable should look like** — without handing over the keys to the building (secrets).
    `,
    technical: `
      ### Elements of a good operational prompt (objective 5.2)
      | Element | Purpose | Example |
      |---|---|---|
      | **Persona / role** | sets expertise and tone | "Act as a senior Cisco network engineer (CCNP level)." |
      | **Context** | platform, versions, topology, symptoms | "Catalyst 9300 running IOS XE 17.9; trunk Gi1/0/48 to DSW1." |
      | **Instructions / task** | the precise ask | "Identify why VLAN 20 is not crossing the trunk using the output below." |
      | **Constraints** | rules and boundaries | "Use only IOS XE commands; do not change the native VLAN; if unsure, say so." |
      | **Output format** | usable structure | "Return: 1) root cause in one sentence, 2) fix as a CLI block, 3) verification commands, 4) rollback commands." / JSON / table |
      | **Examples** (optional) | show desired style | a sample answer |
      Better prompts are **specific, scoped, and verifiable**. Ask for assumptions and confidence; ask for verification and rollback steps; break large tasks into steps.

      **Weak**: "Configure OSPF."
      **Strong**: "Act as a Cisco network engineer. Generate IOS XE configuration for single-area OSPFv2 (process 10, area 0) on R1 with router ID 1.1.1.1, enabling OSPF on G0/0/0 (10.0.12.1/30, point-to-point) and G0/0/1 (192.168.10.1/24, passive). Output only a CLI block followed by a list of show commands to verify adjacency and routes. Do not include any other interfaces."

      ### Data classification and secure AI use
      Before pasting anything into an AI tool, classify it according to your organisation's policy (typical levels):
      | Classification | Network examples | AI usage |
      |---|---|---|
      | **Public** | vendor docs, RFCs, generic questions | any approved tool |
      | **Internal** | sanitised topology descriptions | approved enterprise tools |
      | **Confidential** | full configs, IP plans, customer names, logs with user data | only approved, contractually protected (enterprise/on-prem) tools, after sanitising |
      | **Restricted / secret** | passwords, pre-shared keys, SNMP communities, private keys, TACACS/RADIUS keys, VPN secrets, personal data | **never** share |
      **Sanitise**: remove or replace passwords/secrets/keys, public IPs, hostnames, customer identifiers; replace with placeholders (e.g. «<SNMP_COMMUNITY>», 203.0.113.0/24 documentation addresses). Consider whether the tool retains or trains on input, data residency, and regulatory obligations. Use organisation-approved tools only.

      ### Validating AI-generated configurations and recommendations
      1. **Read every line** — understand what it does; reject commands you can't explain.
      2. **Check syntax/existence** against official documentation for your platform and software version (AI may invent commands or mix NX-OS/IOS syntax).
      3. **Check logic** against requirements and the existing config (conflicts, ACL order, implicit deny, overlapping subnets, missing «no shutdown», wrong wildcard vs mask).
      4. **Test**: lab/simulator/virtual router (CML), Ansible «--check --diff», configuration validation tools (e.g. Batfish).
      5. **Peer review** and change management; plan **rollback** («configure replace», archive).
      6. **Apply incrementally** in a maintenance window; **verify** with show commands and monitoring; **document**.
      Treat recommendations as hypotheses: confirm the diagnosis with your own evidence.
    `,
    visual: { md: '~~~text\n ROLE        Act as a senior Cisco enterprise network engineer.\n CONTEXT     Catalyst 9300, IOS XE 17.9. Users in VLAN 20 on SW2 cannot reach their gateway on DSW1.\n             Output of "show interfaces trunk" from both switches is below (secrets removed).\n TASK        Identify the most likely root cause.\n CONSTRAINTS Use only IOS XE syntax. Don\'t propose changes to VLANs other than 20. Say if data is insufficient.\n FORMAT      1) Root cause (1 sentence) 2) Fix (CLI block) 3) Verification (show commands) 4) Rollback (CLI block)\n DATA        <sanitised outputs>\n~~~', caption: 'A structured prompt template for network operations.' },
    realWorld: `
      Many organisations publish an AI usage policy: approved tools only, no secrets or customer data, label AI-assisted changes in change tickets, and require the same review/testing as human-written changes. Engineers keep prompt templates for common tasks (log triage, config generation, documentation).
    `,
    packet: `
      Sending a configuration to an external AI service transmits it over HTTPS to a third party — the data leaves your control. If the configuration contains «snmp-server community», «tacacs server … key», «crypto isakmp key» or «username … secret», you have disclosed credentials (even hashed secrets aid offline attacks).
    `,
    config: `
      Sanitising before sharing — example:
      ~~~text
      BEFORE                                          AFTER (safe to share)
      hostname NYC-CORE-01                            hostname CORE-01
      snmp-server community Xk9!rT RO 20               snmp-server community <SNMP_RO> RO 20
      tacacs server ISE  / key 7 0822455D0A16          tacacs server <AAA>  / key <REDACTED>
      ip address 198.51.47.10 255.255.255.0            ip address 203.0.113.10 255.255.255.0
      username admin secret 9 $9$abcd...               username <USER> secret <REDACTED>
      ~~~
    `,
    verify: `Before applying AI output: «show running-config» to compare, lab test, «--check --diff», peer review. After applying: show commands requested in the prompt's verification section plus monitoring/alerts.`,
    troubleshoot: `
      - AI gives generic answers → add platform, version, topology, outputs, and a specific output format.
      - AI proposes non-existent commands → state the exact platform/OS and require "only commands valid on IOS XE 17.x; cite the configuration guide section".
      - Conflicting advice → ask for assumptions and confidence; verify with documentation and evidence.
    `,
    traps: [
      'Prompt elements: **persona, context, instructions, constraints, output format** (+ examples).',
      'Never share **secrets** (passwords, keys, communities) or restricted data with AI tools; sanitise confidential data.',
      'Validate AI configs: understand, check syntax for the platform/version, test, peer review, rollback plan, verify.',
      'Choose the prompt that is **specific**, includes **data classification-safe** content, and requests a **structured output**.',
    ],
    quiz: [
      q('d5p1', '5.2', 'Which prompt is most appropriate for generating a configuration?', [['"Write a Cisco config for my network."', 'No context, constraints or format.'], ['"Here is my full running-config including SNMP community and TACACS key; fix it."', 'Leaks secrets and is vague.'], ['"As a Cisco engineer, generate IOS XE commands to add VLAN 30 named VOICE and allow it on trunk Gi1/0/48 without removing existing VLANs. Output a CLI block, then verification and rollback commands."', 'Correct: persona, context, constraints, output format, no secrets.'], ['"Make VLANs better."', 'Vague.']], 2),
      q('d5p2', '5.2', 'Which data should never be pasted into an external generative AI tool?', [['A public RFC excerpt', 'Public data.'], ['A generic question about OSPF timers', 'No sensitive data.'], ['A TACACS+ shared key and SNMP community strings', 'Correct — restricted secrets.'], ['A sanitised topology using documentation addresses', 'Acceptable with approved tools.']], 2),
      q('d5p3', '5.2', 'An AI assistant returns an ACL configuration. What is the best next step?', [['Paste it into production immediately', 'No validation.'], ['Review each line, verify syntax for your platform, test in a lab, peer review, then apply with a rollback plan', 'Correct.'], ['Ask the AI if it is correct and apply if it says yes', 'Self-validation is not validation.'], ['Discard it — AI output is never useful', 'Overly dismissive; it can be a good draft.']], 1),
      q('d5p4', '5.2', 'Which prompt element specifies that the answer must be a JSON object with keys "cause" and "fix"?', [['Persona', 'Sets role.'], ['Context', 'Background information.'], ['Output format', 'Correct.'], ['Data classification', 'Governs what data may be shared.']], 2),
    ],
    drag: [match('d5pd1', '5.2', 'Match each prompt fragment to its element.', [['"Act as a senior Cisco network engineer."', 'Persona'], ['"Catalyst 9300, IOS XE 17.9, trunk Gi1/0/48 to DSW1."', 'Context'], ['"Find why VLAN 20 does not cross the trunk."', 'Instructions'], ['"Do not modify the native VLAN; say if unsure."', 'Constraints'], ['"Return root cause, fix, verification, rollback."', 'Output format']], 'Good prompts include all five elements and only classification-appropriate data.'), order('d5pd2', '5.2', 'Order the steps to validate an AI-generated configuration.', ['Read and understand every line', 'Check commands against official docs for your platform/version', 'Test in a lab or with a dry run', 'Peer review and change approval with rollback plan', 'Apply in a maintenance window and verify', 'Document the change'], 'Same discipline as any human-written change.')],
    lab: { task: 'Rewrite this prompt so it is effective and safe: "here\'s my router config (attached, includes passwords) — why can\'t branch users reach the internet?"', solution: 'Example: "Act as a Cisco network engineer. Context: ISR4331 on IOS XE 17.9 at a branch; users in 192.168.10.0/24 cannot reach the Internet; they can ping the router. Below are sanitised outputs of show ip interface brief, show ip route, show ip nat translations and the NAT/ACL configuration (secrets and public IPs replaced). Task: identify the most likely root cause. Constraints: IOS XE syntax only; state assumptions; say if more data is needed. Format: 1) root cause, 2) fix CLI, 3) verification commands, 4) rollback."' },
    summary: ['Prompt = persona + context + instructions + constraints + output format (+ examples).', 'Classify data; never share secrets; sanitise confidential data; approved tools only.', 'Validate: understand, check docs, test, review, rollback, verify, document.'],
    cards: [['Five elements of an operational prompt', 'Persona, context, instructions, constraints, output format.'], ['Can you paste SNMP communities into a public AI tool?', 'No — they are secrets (restricted).'], ['First step when you receive AI-generated config', 'Read and understand every line, then verify against official documentation.']],
    refs: [BLUEPRINT, '[NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework)'],
  },
];
