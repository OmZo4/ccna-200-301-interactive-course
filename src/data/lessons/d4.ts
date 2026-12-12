import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const d4: Lesson[] = [
  {
    id: 'd4-aaa', domain: '4', title: 'Local usernames, AAA, TACACS+ and RADIUS', objectives: ['4.1'], scope: 'exam', minutes: 50,
    learn: ['Configure local usernames with secrets and privilege levels', 'Explain Authentication, Authorization and Accounting', 'Compare TACACS+ and RADIUS', 'Configure AAA with a TACACS+/RADIUS server and local fallback', 'Troubleshoot AAA lockouts'],
    intuition: `
      **Authentication** is the ID check at the door ("who are you?"). **Authorization** is the list of rooms your badge opens ("what may you do?"). **Accounting** is the CCTV log ("what did you do and when?"). For a few devices, a local guest list works; for hundreds, everyone checks badges against a central security office — a TACACS+ or RADIUS server.
    `,
    technical: `
      ### Local authentication
      - «username NAME [privilege 0-15] secret PASSWORD» — **secret** stores a strong hash (type 9 scrypt or type 8 PBKDF2 on modern IOS, type 5 MD5 on older). «username … password» stores plaintext or weak type 7 — avoid.
      - **Privilege levels**: 0–15. **1** = user EXEC (default), **15** = full privileged access. A user with privilege 15 lands directly in «#» after login.
      - Lines use «login local» to check the local database.

      ### AAA framework
      - «aaa new-model» enables AAA and **changes login behaviour immediately**: lines without an explicit method list use the **default** method list (if none defined, local authentication) — configure a local user first to avoid lockout.
      - **Method lists** define the order of sources: «aaa authentication login default group tacacs+ local» = try TACACS+ servers; **only if they are unreachable** (no response), fall back to the local database. If the server **rejects** the password, there is no fallback.
      - Named method lists can be applied to specific lines: «login authentication VTY-LIST».

      ### TACACS+ vs RADIUS
      | | **TACACS+** | **RADIUS** |
      |---|---|---|
      | Origin | Cisco (now RFC 8907) | IETF open standard (RFC 2865/2866) |
      | Transport | **TCP 49** | **UDP 1812** auth/authz, **1813** accounting (legacy 1645/1646) |
      | Encryption | **Entire payload** encrypted | Only the **password** encrypted |
      | AAA separation | **Separates** authentication, authorization, accounting | **Combines** authentication and authorization |
      | Command authorization | **Yes**, per command | Limited |
      | Typical use | **Device administration** (admins logging into routers/switches) | **Network access** (802.1X, VPN, Wi-Fi users) |
      Cisco ISE supports both.

      ### Configuration (IOS XE modern syntax)
      ~~~ios
      R1(config)# username admin privilege 15 secret Adm1nP@ss          ! local fallback FIRST
      R1(config)# aaa new-model
      R1(config)# tacacs server ISE-TAC
      R1(config-server-tacacs)# address ipv4 10.99.0.20
      R1(config-server-tacacs)# key T@csecret
      R1(config-server-tacacs)# exit
      R1(config)# radius server ISE-RAD
      R1(config-radius-server)# address ipv4 10.99.0.20 auth-port 1812 acct-port 1813
      R1(config-radius-server)# key R@dsecret
      R1(config-radius-server)# exit
      R1(config)# aaa group server tacacs+ TAC-GROUP                    ! optional server group
      R1(config-sg-tacacs+)# server name ISE-TAC
      R1(config)# aaa authentication login default group tacacs+ local
      R1(config)# aaa authorization exec default group tacacs+ local
      R1(config)# aaa authorization commands 15 default group tacacs+ local
      R1(config)# aaa accounting exec default start-stop group tacacs+
      R1(config)# aaa accounting commands 15 default start-stop group tacacs+
      R1(config)# line vty 0 15
      R1(config-line)# login authentication default                    ! (implicit when default is used)
      R1(config-line)# transport input ssh
      ~~~
      Older IOS syntax («tacacs-server host 10.99.0.20 key …», «radius-server host …») still appears in questions.
    `,
    visual: { md: '~~~text\n Admin ──SSH──▶ R1 (AAA client / NAS) ──TACACS+ (TCP 49, fully encrypted)──▶ ISE\n                 1. Authentication: "admin / ****"  → Accept\n                 2. Authorization:  "may admin run exec? privilege 15?" → Yes\n                 3. Authorization:  "may admin run \'reload\'?"  → per-command check\n                 4. Accounting:     "admin started session 10:02; ran \'show run\'; logged out 10:15"\n Server unreachable? → method list falls back to "local" (username admin secret …)\n~~~', caption: 'AAA conversation for device administration.' },
    realWorld: `
      Enterprises authenticate network administrators against Active Directory through ISE via TACACS+, with per-group command authorization (help desk can run show commands only) and full accounting for audits. A local emergency account exists on every device for when ISE is unreachable. RADIUS is used for 802.1X wired/wireless users and VPN logins.
    `,
    packet: `
      TACACS+ uses a TCP session to port 49 and encrypts the whole TACACS+ body with an MD5-based pad derived from the shared key. RADIUS uses UDP; only the User-Password attribute is hidden (using the shared secret), the rest (username, attributes) is visible in a capture — one reason TACACS+ is preferred for admin access.
    `,
    config: `
      Local-only hardening without AAA (smaller networks):
      ~~~ios
      R1(config)# username netops privilege 15 secret 0 N3tOps!
      R1(config)# username helpdesk privilege 1 secret 0 H3lp!
      R1(config)# line vty 0 15
      R1(config-line)# login local
      R1(config-line)# transport input ssh
      R1(config)# login block-for 120 attempts 5 within 60    ! slow brute-force attempts
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show running-config | section aaa
      R1# show aaa servers                    ! server state, requests, failures
      R1# show tacacs                         ! TACACS+ server statistics
      R1# show aaa sessions
      R1# test aaa group tacacs+ admin Adm1nP@ss legacy
      R1# show users
      R1# debug aaa authentication            ! lab only
      ~~~
    `,
    troubleshoot: `
      - Locked out after «aaa new-model» → no local user and no method list reachable; use the console (if console uses default list with local, a local user is needed — always create it before enabling AAA).
      - Server-based login fails, local works → wrong shared key, wrong server IP, ACL blocking TCP 49 / UDP 1812, wrong source interface («ip tacacs source-interface»).
      - Login succeeds but user lands in user EXEC → authorization not returning privilege 15 («aaa authorization exec» missing or server policy).
      - Fallback to local never happens even though the user exists → the server **rejected** (it was reachable) — fallback is only on no response.
    `,
    traps: [
      'TACACS+ = **TCP 49**, encrypts **entire payload**, separates AAA, per-command authorization → device admin.',
      'RADIUS = **UDP 1812/1813**, encrypts **password only**, combines authn+authz → network access (802.1X).',
      'Method list falls back to the next method only on **error/no response**, not on reject.',
      '«aaa new-model» affects login immediately — create a local user first.',
      'Authentication ≠ authorization: proving identity vs granting permissions.',
    ],
    quiz: [
      q('daa1', '4.1', 'Which protocol encrypts the entire packet body and supports per-command authorization?', [['RADIUS', 'Only the password is encrypted.'], ['TACACS+', 'Correct.'], ['LDAP', 'Directory protocol, not a NAS AAA protocol here.'], ['Kerberos', 'Not used by IOS for this.']], 1),
      q('daa2', '4.1', 'With «aaa authentication login default group tacacs+ local», when is the local database used?', [['When TACACS+ rejects the user', 'A reject ends the attempt.'], ['When no TACACS+ server responds', 'Correct.'], ['Always first', 'TACACS+ is listed first.'], ['Never', 'It is the fallback.']], 1),
      q('daa3', '4.1', 'Which ports does RADIUS use for authentication and accounting?', [['TCP 49', 'TACACS+.'], ['UDP 1812 and 1813', 'Correct.'], ['UDP 161 and 162', 'SNMP.'], ['TCP 22', 'SSH.']], 1),
      q('daa4', '4.1', 'Which statement describes authorization?', [['Verifying the user\'s identity', 'Authentication.'], ['Determining what the authenticated user is allowed to do', 'Correct.'], ['Recording what the user did', 'Accounting.'], ['Encrypting the session', 'Not an AAA function.']], 1),
    ],
    drag: [match('daad1', '4.1', 'Match each characteristic to TACACS+ or RADIUS.', [['TCP port 49', 'TACACS+'], ['UDP 1812/1813', 'RADIUS'], ['Encrypts entire payload', 'TACACS+'], ['Encrypts only the password', 'RADIUS'], ['Commonly used for 802.1X network access', 'RADIUS'], ['Per-command authorization for admins', 'TACACS+']], 'TACACS+ for device administration; RADIUS for network access.')],
    lab: { task: 'Terminal Lab "AAA with TACACS+": create a local fallback user, enable AAA, define TACACS+ server ISE-TAC at 10.99.0.20 with a key, and configure login authentication via TACACS+ with local fallback.', solution: '~~~ios\nconfigure terminal\nusername admin privilege 15 secret Adm1nP@ss\naaa new-model\ntacacs server ISE-TAC\n address ipv4 10.99.0.20\n key T@csecret\n exit\naaa authentication login default group tacacs+ local\naaa authorization exec default group tacacs+ local\nend\nshow running-config\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-aaa' } },
    summary: ['username … secret (strong hash), privilege 1 vs 15.', 'AAA = authentication, authorization, accounting; aaa new-model + method lists.', 'Fallback only on server unreachability.', 'TACACS+ TCP 49 full encryption, device admin; RADIUS UDP 1812/1813, password only, network access.'],
    cards: [['TACACS+ port', 'TCP 49.'], ['RADIUS ports', 'UDP 1812 (auth) / 1813 (accounting).'], ['Which AAA protocol encrypts only the password?', 'RADIUS.'], ['Command enabling AAA', '«aaa new-model».']],
    refs: [rfc(8907, 'TACACS+ Protocol'), rfc(2865, 'RADIUS'), rfc(2866, 'RADIUS Accounting'), BLUEPRINT],
  },
  {
    id: 'd4-files', domain: '4', title: 'Managing configurations and software with SFTP/SCP', objectives: ['4.2'], scope: 'exam', minutes: 40,
    learn: ['Navigate the IOS file system (flash:, nvram:, bootflash:)', 'Back up and restore configurations with SCP/SFTP (and TFTP awareness)', 'Upgrade IOS images and verify integrity', 'Enable the device as an SCP server'],
    intuition: `
      Configurations and software images are files. Copying them with **TFTP** is like mailing a postcard (no password, no encryption). **SCP/SFTP** is a sealed, signed parcel delivered over SSH — the right way to move sensitive configs and verified software.
    `,
    technical: `
      ### IOS file systems
      | Prefix | Contents |
      |---|---|
      | «flash:» / «bootflash:» | IOS images, packages (IOS XE), saved files |
      | «nvram:» | startup-config |
      | «system:running-config» | running-config |
      | «usbflash0:» | USB storage |
      | «tftp:», «ftp:», «scp:», «sftp:», «http(s):» | remote locations |
      Commands: «dir flash:», «show flash:», «show file systems», «delete flash:old.bin», «verify /md5 flash:image.bin».

      ### Transfer protocols
      | Protocol | Port | Security |
      |---|---|---|
      | TFTP | UDP 69 | none — no authentication or encryption |
      | FTP | TCP 20/21 | username/password in clear text |
      | **SCP** | TCP 22 (SSH) | authenticated + encrypted |
      | **SFTP** | TCP 22 (SSH) | authenticated + encrypted, file-management features |
      | HTTPS | TCP 443 | TLS |

      ### Device as client (most common)
      ~~~ios
      R1# copy running-config scp://backup@10.99.0.30/configs/R1-2026-12-12.cfg
      R1# copy running-config sftp://backup@10.99.0.30/configs/R1.cfg
      R1# copy scp://backup@10.99.0.30/images/isr4300-17.09.04a.SPA.bin flash:
      R1# copy scp://backup@10.99.0.30/configs/R1.cfg running-config      ! merges into running config
      ~~~
      IOS prompts for the destination file name and password (can also be configured: «ip scp/ip ssh …», «ip ftp username …»).

      ### Device as SCP server
      Requires SSH, AAA authentication and authorization:
      ~~~ios
      R1(config)# aaa new-model
      R1(config)# aaa authentication login default local
      R1(config)# aaa authorization exec default local
      R1(config)# username backup privilege 15 secret B@ckup!
      R1(config)# ip scp server enable
      ~~~
      From a PC: «scp backup@10.0.0.1:running-config ./R1.cfg».

      ### Software upgrade workflow (classic IOS / install mode basics)
      1. Check current version and free space: «show version», «dir flash:».
      2. Copy the image with SCP/SFTP.
      3. Verify integrity: «verify /md5 flash:image.bin <expected-hash>» (or «verify flash:image.bin» for embedded signature).
      4. Point the boot variable: «boot system flash:image.bin» (classic) — IOS XE install mode uses «install add file flash:… activate commit».
      5. Save config, reload, verify «show version».

      ### Restoring a configuration
      «copy <source> startup-config» + reload gives an exact replacement; «copy <source> running-config» **merges** (it does not remove lines that are not in the file). «configure replace» performs a true replace on supported IOS.
    `,
    visual: { md: '~~~text\n Backup server 10.99.0.30 (SSH/SFTP)\n        ▲                 ▲\n  SCP over SSH (TCP 22)   │\n        │                 │\n   [R1] copy running-config scp://backup@10.99.0.30/R1.cfg\n   [SW1] copy scp://backup@10.99.0.30/images/cat9k.bin flash:   → verify /md5 → install/boot → reload\n~~~', caption: 'Secure configuration backup and software distribution.' },
    realWorld: `
      Nightly config backups are automated (Ansible, an NCCM tool, or Catalyst Center) over SCP/SFTP to a versioned repository (often Git). Software images are downloaded from Cisco with published hashes, verified, staged during the day and activated in a maintenance window.
    `,
    packet: `
      SCP and SFTP ride inside an SSH session (TCP 22) — key exchange and user authentication happen first, then the file is transferred encrypted. TFTP sends unauthenticated UDP blocks of 512 bytes (by default) — anyone on the path can read or alter the file.
    `,
    config: `
      Helpful settings:
      ~~~ios
      R1(config)# ip ssh source-interface loopback0     ! source for outbound SSH/SCP
      R1(config)# ip tftp source-interface loopback0
      R1(config)# archive
      R1(config-archive)# path scp://backup:B@ck@10.99.0.30/archive/$h-
      R1(config-archive)# write-memory                    ! archive a copy every time config is saved
      R1(config-archive)# time-period 1440                ! and daily
      ~~~
    `,
    verify: `
      ~~~ios
      R1# dir flash:
      R1# show file systems
      R1# verify /md5 flash:isr4300-17.09.04a.SPA.bin
      R1# show boot                       ! or show version | include image
      R1# show archive
      ~~~
    `,
    troubleshoot: `
      - Copy fails "Permission denied" → wrong username/password or server path rights.
      - "No space left on device" → delete old images («delete flash:old.bin»).
      - SCP server on the router refuses → AAA authorization exec missing, «ip scp server enable» missing, SSH not enabled.
      - Device boots old image → boot variable not changed or config not saved.
      - Restored config leaves stale lines → you merged into running-config instead of replacing.
    `,
    traps: [
      'SCP and SFTP use **SSH (TCP 22)**; TFTP (UDP 69) has **no authentication or encryption**.',
      '«copy file running-config» **merges**; copy to startup-config + reload replaces.',
      'The router as an SCP **server** needs SSH, AAA (authentication + authorization) and «ip scp server enable».',
      'Always verify image integrity (MD5/SHA) before booting.',
    ],
    quiz: [
      q('dfi1', '4.2', 'Which transfer method provides authentication and encryption for backing up configurations?', [['TFTP', 'No security.'], ['FTP', 'Clear-text credentials and data.'], ['SCP', 'Uses SSH.'], ['HTTP', 'Clear text.']], 2),
      q('dfi2', '4.2', 'What does «copy scp://user@10.1.1.1/R1.cfg running-config» do?', [['Replaces the running configuration exactly', 'It merges.'], ['Merges the file into the running configuration', 'Correct.'], ['Saves the running config to the server', 'Direction is server → device.'], ['Overwrites the startup-config', 'Destination is running-config.']], 1),
      q('dfi3', '4.2', 'Which command is required for a router to act as an SCP server?', [['ip scp server enable', 'Correct (with SSH and AAA).'], ['ip ftp server', 'Not SCP.'], ['service scp', 'Not a command.'], ['transport input scp', 'Not valid.']], 0),
    ],
    drag: [order('dfid1', '4.2', 'Order the steps to upgrade IOS using SCP.', ['Check current version and free flash space', 'Copy the new image from the server with SCP', 'Verify the image hash (verify /md5)', 'Set the boot variable / install the image', 'Save the configuration and reload', 'Verify with show version'], 'Never reload before verifying integrity and the boot setting.')],
    lab: { task: 'Write the commands to (a) back up R1\'s running-config to 10.99.0.30 via SCP as user backup, (b) copy image c8000v-17.09.bin from the same server to flash: and verify its MD5.', solution: '(a) «copy running-config scp://backup@10.99.0.30/R1.cfg» (b) «copy scp://backup@10.99.0.30/c8000v-17.09.bin flash:» then «verify /md5 flash:c8000v-17.09.bin <published-hash>».' },
    summary: ['flash: images, nvram: startup-config.', 'Use SCP/SFTP (SSH, TCP 22), not TFTP/FTP.', 'copy … running-config merges; replace via startup-config + reload or configure replace.', 'Verify image hashes; set boot variable; reload; check show version.', 'SCP server: SSH + AAA + ip scp server enable.'],
    cards: [['Transport for SCP/SFTP', 'SSH over TCP 22.'], ['Command to verify an image\'s MD5', '«verify /md5 flash:<file>».'], ['Does copying a file to running-config replace or merge?', 'Merge.']],
    refs: [BLUEPRINT, rfc(4253, 'SSH Transport Layer'), 'IETF draft-ietf-secsh-filexfer (SFTP)'],
  },
  {
    id: 'd4-nat', domain: '4', title: 'NAT and PAT on IOS XE: static, dynamic and overload', objectives: ['4.3'], scope: 'exam', minutes: 55,
    learn: ['Explain why NAT exists and NAT terminology', 'Configure static NAT, dynamic NAT with a pool, and PAT (overload)', 'Verify translations and statistics', 'Troubleshoot missing translations'],
    intuition: `
      A company has hundreds of employees but one public phone number. When an employee calls out, the receptionist (NAT router) notes who made which call and on which line extension (port), so when the other party calls back on that extension, it is routed to the right desk. Static NAT is a direct-dial number for one important person (a server).
    `,
    technical: `
      ### Terminology (exam favourite)
      | Term | Meaning | Example |
      |---|---|---|
      | **Inside local** | inside host's address as seen inside | 192.168.1.10 |
      | **Inside global** | inside host's address as seen outside (translated) | 203.0.113.2 |
      | **Outside global** | outside host's real address | 198.51.100.80 |
      | **Outside local** | outside host's address as seen inside (usually = outside global) | 198.51.100.80 |
      "Local" = viewpoint from inside; "global" = viewpoint from outside. "Inside/outside" = which side the **host** lives on.

      ### Types
      - **Static NAT**: permanent **1:1** mapping (inside local ↔ inside global). Allows **inbound** connections (publishing servers). No address saving.
      - **Dynamic NAT**: inside locals matched by an **ACL** are mapped 1:1 to addresses from a **pool**, on demand. When the pool is exhausted, new hosts fail.
      - **PAT / NAT overload**: many inside locals → **one** (or few) inside global addresses, distinguished by **source port** (rewritten when needed). Up to ~64k simultaneous translations per public IP per protocol. The standard for Internet access.
      - Static PAT (port forwarding): «ip nat inside source static tcp 192.168.1.100 443 203.0.113.10 443».

      ### Configuration steps
      1. Mark interfaces: «ip nat inside» (LAN), «ip nat outside» (Internet).
      2. Define what to translate (ACL for dynamic/PAT; host pair for static).
      3. Define the translation rule.

      ~~~ios
      ! --- Static NAT ---
      R1(config)# ip nat inside source static 192.168.1.100 203.0.113.10
      ! --- Dynamic NAT with pool ---
      R1(config)# access-list 1 permit 192.168.1.0 0.0.0.255
      R1(config)# ip nat pool PUBLIC 203.0.113.20 203.0.113.30 netmask 255.255.255.0
      R1(config)# ip nat inside source list 1 pool PUBLIC
      ! --- PAT using the outside interface address ---
      R1(config)# ip nat inside source list 1 interface g0/1 overload
      ! --- PAT using a pool ---
      R1(config)# ip nat inside source list 1 pool PUBLIC overload
      ! --- interfaces ---
      R1(config)# interface g0/0
      R1(config-if)# ip nat inside
      R1(config-if)# interface g0/1
      R1(config-if)# ip nat outside
      ~~~
      ### Order of operations (simplified)
      Inside → outside: routing decision, then translation of the **source**. Outside → inside: translation of the **destination**, then routing. So inbound ACLs on the outside interface see the **global** addresses.
    `,
    visual: { sim: 'nat-pat', caption: 'PAT with a port conflict, static NAT for an inbound server, and dynamic pool exhaustion.' },
    realWorld: `
      Almost every enterprise and home edge does PAT on its Internet interface. Servers in a DMZ are published with static NAT or static PAT. ISPs use **CGNAT** (100.64.0.0/10) to share public IPv4 addresses across customers. NAT is not a security feature by itself, but it hides internal addressing and blocks unsolicited inbound connections as a side effect.
    `,
    packet: `
      Outbound PAT rewrites the **source IP** (and source port if needed) and updates the IP and TCP/UDP checksums. Return traffic arrives for the inside global IP:port; the router looks up the translation table and rewrites the **destination** back to the inside local IP:port. Protocols carrying IPs inside their payload (FTP active mode, SIP) need ALGs.
    `,
    config: `
      Full PAT example including the default route and verification:
      ~~~ios
      R1(config)# interface g0/0
      R1(config-if)# ip address 192.168.1.1 255.255.255.0
      R1(config-if)# ip nat inside
      R1(config-if)# interface g0/1
      R1(config-if)# ip address 203.0.113.2 255.255.255.252
      R1(config-if)# ip nat outside
      R1(config-if)# exit
      R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
      R1(config)# access-list 1 permit 192.168.1.0 0.0.0.255
      R1(config)# ip nat inside source list 1 interface g0/1 overload
      ~~~
      Undo: «no ip nat inside source list 1 interface g0/1 overload» (may require «clear ip nat translation *» first if translations are active).
    `,
    verify: `
      ~~~ios
      R1# show ip nat translations
      Pro  Inside global         Inside local          Outside local         Outside global
      tcp  203.0.113.2:51000     192.168.1.10:51000    198.51.100.80:443     198.51.100.80:443
      tcp  203.0.113.2:1024      192.168.1.20:51000    198.51.100.80:443     198.51.100.80:443
      ---  203.0.113.10          192.168.1.100         ---                   ---
      R1# show ip nat statistics
      Total active translations: 3 (1 static, 2 dynamic; 2 extended)
      Outside interfaces: GigabitEthernet0/1
      Inside interfaces: GigabitEthernet0/0
      Hits: 1532  Misses: 12
      R1# clear ip nat translation *
      R1# debug ip nat                       ! lab only
      ~~~
      Static entries appear even without traffic; dynamic ones only after traffic flows.
    `,
    troubleshoot: `
      | Symptom | Check |
      |---|---|
      | No translations at all | «ip nat inside/outside» missing or reversed; ACL does not match the inside subnet; wrong interface in the rule |
      | Some hosts translate, others not | ACL too narrow (wrong wildcard) |
      | New hosts fail with dynamic NAT | pool exhausted — add «overload» |
      | Translations exist, no replies | no default route to ISP; ISP route back; outside ACL |
      | Inbound to server fails | static NAT missing, ACL on outside not permitting the global address/port |
      Remember the ACL used for NAT only **selects** traffic; it does not filter.
    `,
    traps: [
      '**Inside local** = private address of the inside host; **inside global** = its public translation.',
      'PAT = «overload»; it distinguishes sessions by **port**.',
      'Static NAT allows inbound connections; dynamic NAT/PAT do not (without static entries).',
      'Missing «ip nat inside» / «ip nat outside» is the #1 NAT mistake.',
      'Dynamic NAT without overload fails when the pool is exhausted.',
    ],
    quiz: [
      q('dna1', '4.3', 'In «show ip nat translations», which column shows the private address of an internal PC?', [['Inside global', 'The public address representing it.'], ['Inside local', 'Correct.'], ['Outside local', 'The outside host as seen from inside.'], ['Outside global', 'The outside host\'s real address.']], 1),
      q('dna2', '4.3', 'Which command configures PAT using the address of G0/1?', [['ip nat inside source list 1 interface g0/1', 'Missing overload: only one inside host at a time.'], ['ip nat inside source list 1 interface g0/1 overload', 'Correct.'], ['ip nat outside source list 1 interface g0/1 overload', 'Outside source translation is a different feature.'], ['ip nat pool g0/1 overload', 'Invalid syntax.']], 1),
      q('dna3', '4.3', 'PAT is configured but «show ip nat translations» is empty while users generate traffic. Which is a likely cause?', [['The default route is missing', 'Translations would still be created before forwarding fails.'], ['The interfaces are not marked ip nat inside/outside', 'Correct.'], ['DNS is misconfigured', 'Users would still generate traffic to IPs.'], ['The pool is exhausted', 'PAT with interface overload has no pool.']], 1),
      q('dna4', '4.3', 'Which NAT type is required to let Internet users reach an internal web server at a fixed public address?', [['Dynamic NAT', 'Mappings exist only when inside hosts initiate.'], ['PAT', 'Same problem without static entries.'], ['Static NAT (or static PAT)', 'Correct.'], ['NAT64', 'Translates IPv6 to IPv4.']], 2),
    ],
    drag: [match('dnad1', '4.3', 'Match each NAT term to the address in this example: PC 10.1.1.5 translated to 203.0.113.9, talking to 8.8.8.8.', [['Inside local', '10.1.1.5'], ['Inside global', '203.0.113.9'], ['Outside global', '8.8.8.8'], ['Outside local', '8.8.8.8 (no outside translation)']], 'Local/global = viewpoint; inside/outside = where the host lives.')],
    lab: { task: 'Terminal Lab "NAT overload (PAT)": mark G0/0 inside and G0/1 outside, create ACL 1 for 192.168.1.0/24, configure PAT on G0/1 and add a default route to 203.0.113.1. Check «show ip nat translations» (three inside hosts are generating web traffic).', solution: '~~~ios\nconfigure terminal\ninterface g0/0\n ip nat inside\ninterface g0/1\n ip nat outside\nexit\naccess-list 1 permit 192.168.1.0 0.0.0.255\nip nat inside source list 1 interface g0/1 overload\nip route 0.0.0.0 0.0.0.0 203.0.113.1\nend\nshow ip nat translations\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-nat' } },
    summary: ['Inside local/global, outside local/global.', 'Static 1:1 (inbound OK); dynamic pool 1:1; PAT overload many:1 by port.', 'Steps: ip nat inside/outside, ACL, translation rule.', 'Verify: show ip nat translations / statistics.', 'NAT ACLs select, not filter.'],
    cards: [['Keyword that enables PAT', '«overload».'], ['Inside global address', 'The public address representing an inside host.'], ['Command to view NAT table', '«show ip nat translations».']],
    refs: [rfc(3022, 'Traditional IP Network Address Translator'), rfc(2663, 'NAT Terminology and Considerations'), rfc(6598, 'Shared Address Space (CGNAT)'), BLUEPRINT],
  },
  {
    id: 'd4-dns', domain: '4', title: 'DNS: resolution process, record types and diagnosing record issues', objectives: ['4.4'], scope: 'exam', minutes: 45,
    learn: ['Explain recursive vs iterative resolution and caching/TTL', 'Know A, AAAA, CNAME, MX, NS, PTR (plus SOA, TXT, SRV awareness)', 'Configure DNS on IOS (client and lookups)', 'Diagnose DNS record problems with nslookup/dig'],
    intuition: `
      DNS is the Internet's phone book, organised like a company hierarchy. Your local resolver doesn't know every number, so it asks the root ("who handles .com?"), then .com ("who handles example.com?"), then example.com itself ("what's www?") — and remembers the answer for a while (TTL).
    `,
    technical: `
      ### Resolution
      - **Stub resolver** (the client OS) asks a **recursive resolver** (ISP, corporate DNS, 8.8.8.8) and expects a full answer — a **recursive** query.
      - The recursive resolver performs **iterative** queries: root servers → TLD servers (.com) → **authoritative** servers for the zone.
      - Answers are cached for the record's **TTL**. Negative answers (NXDOMAIN) are also cached (SOA minimum).
      - Transport: **UDP 53** (queries), **TCP 53** (zone transfers AXFR/IXFR, responses > 512 bytes without EDNS, DNSSEC).

      ### Record types (objective 4.4)
      | Record | Purpose | Example |
      |---|---|---|
      | **A** | name → **IPv4** address | «www.example.com. 300 IN A 93.184.215.14» |
      | **AAAA** | name → **IPv6** address | «www.example.com. IN AAAA 2606:2800:21f:cb07::1» |
      | **CNAME** | alias → canonical name | «shop.example.com. IN CNAME www.example.com.» |
      | **MX** | mail exchanger for a domain, with **preference** (lower = preferred) | «example.com. IN MX 10 mail1.example.com.» |
      | **NS** | authoritative name servers for a zone | «example.com. IN NS ns1.example.com.» |
      | **PTR** | **reverse**: IP → name, in in-addr.arpa / ip6.arpa | «14.215.184.93.in-addr.arpa. IN PTR www.example.com.» |
      | SOA | start of authority: primary NS, admin, serial, timers | (one per zone) |
      | TXT | text (SPF, DKIM, domain verification) | |
      | SRV | service location (_sip._tcp) | |
      Rules: a **CNAME cannot coexist** with other records for the same name (so the zone apex cannot be a CNAME); MX and NS must point to **names with A/AAAA records**, not to IPs or CNAMEs.

      ### Diagnosing record issues
      | Symptom | Likely record issue |
      |---|---|
      | Site works by IP, not by name | missing/wrong **A/AAAA**, client DNS server wrong |
      | Works over IPv4, fails or slow for IPv6 clients | bad **AAAA** pointing to an unreachable IPv6 address |
      | Mail to the domain bounces | missing/wrong **MX**, MX pointing to a CNAME or to a name without A |
      | Reverse lookups fail; logs/SSH slow; mail rejected as spam | missing **PTR** |
      | Domain fails intermittently | **NS** records/delegation wrong (lame delegation), one NS not authoritative |
      | Old IP still returned after change | **TTL** caching — wait or flush |
      | Alias loops/fails | CNAME pointing to a non-existent name or chain loop |
    `,
    visual: { sim: 'dhcp-dns', caption: 'Select "DNS resolution" to follow the query through root, TLD and authoritative servers.' },
    realWorld: `
      Internal DNS (Active Directory DNS, Infoblox) hosts private zones; public zones are hosted by registrars or cloud DNS. During migrations, engineers lower TTLs days before changing A records. Mail delivery issues are often MX/SPF/PTR issues. Split-horizon DNS returns different answers internally and externally.
    `,
    packet: `
      A query is a UDP datagram to port 53 with a question section (name, type, class IN). The response echoes the question and adds answer, authority (NS) and additional (glue A/AAAA) sections, plus flags: **AA** authoritative answer, **RD** recursion desired, **RA** recursion available, and the RCODE (NOERROR, **NXDOMAIN** name does not exist, SERVFAIL).
    `,
    config: `
      IOS as a DNS client:
      ~~~ios
      R1(config)# ip domain lookup                    ! default on; enables name resolution
      R1(config)# ip name-server 10.99.0.53 8.8.8.8
      R1(config)# ip domain name corp.local
      R1(config)# ip host FILESRV 10.99.0.40          ! static host table entry
      R1(config)# no ip domain lookup                 ! stop typos being resolved as hosts
      ~~~
      IOS can act as a simple DNS server («ip dns server») and DHCP hands out DNS servers via «dns-server» in the pool.
    `,
    verify: `
      ~~~text
      C:\\> nslookup www.example.com
      Server:  dns1.corp.local
      Address: 10.99.0.53
      Non-authoritative answer:
      Name:    www.example.com
      Addresses: 2606:2800:21f:cb07::1
                 93.184.215.14

      C:\\> nslookup -type=mx example.com
      $ dig example.com MX +short
      10 mail1.example.com.
      $ dig -x 93.184.215.14 +short          ← PTR lookup
      $ dig @ns1.example.com www.example.com A   ← ask the authoritative server directly
      ~~~
      "Non-authoritative answer" = came from a resolver's cache. IOS: «show hosts» lists cached/static entries.
    `,
    troubleshoot: `
      1. «ping <IP>» works but «ping <name>» fails → DNS.
      2. «nslookup name» — which server answered? Timeout → server unreachable/wrong; NXDOMAIN → record missing or typo.
      3. Query the **authoritative** server directly to separate stale caches from wrong zone data.
      4. Check record type (A vs AAAA vs CNAME target), TTL, and MX/NS targets.
      5. Flush caches: «ipconfig /flushdns», «resolvectl flush-caches».
    `,
    traps: [
      'A = IPv4, **AAAA = IPv6**, PTR = reverse, MX = mail (lowest preference wins), NS = authoritative servers, CNAME = alias.',
      'DNS uses UDP 53 for queries and **TCP 53** for zone transfers/large responses.',
      'MX/NS must point to **hostnames** (with A/AAAA), not IPs or CNAMEs.',
      'Recursive query: client → resolver; iterative: resolver → root/TLD/authoritative.',
      'Cached answers persist for the **TTL**.',
    ],
    quiz: [
      q('dns1', '4.4', 'Users can reach a server by IP but not by name. IPv6-only users are affected; IPv4 users are fine. Which record is likely wrong?', [['A', 'IPv4 users are fine, so A is OK.'], ['AAAA', 'Correct — the IPv6 address record.'], ['MX', 'Mail only.'], ['PTR', 'Reverse lookups do not affect forward resolution.']], 1),
      q('dns2', '4.4', 'Which record type maps an IP address back to a hostname?', [['A', 'Name → IPv4.'], ['CNAME', 'Alias.'], ['PTR', 'Correct.'], ['NS', 'Authoritative servers.']], 2),
      q('dns3', '4.4', 'A domain has «MX 10 mx1.corp.com» and «MX 20 mx2.corp.com». Where is mail delivered when both are up?', [['mx2 — higher value is preferred', 'Lower preference value wins.'], ['mx1', 'Correct — lowest preference first.'], ['Alternating', 'Only equal preferences are load-balanced.'], ['Neither — MX needs CNAMEs', 'MX must not point to CNAMEs.']], 1),
      q('dns4', '4.4', 'After changing a web server\'s A record, some users still reach the old IP for an hour. Why?', [['The PTR record was not updated', 'PTR does not affect forward lookups.'], ['Resolvers cached the old record until its TTL expires', 'Correct.'], ['The MX record overrides A', 'No.'], ['DNS uses TCP', 'Irrelevant.']], 1),
    ],
    drag: [match('dnsd1', '4.4', 'Match each DNS record to its purpose.', [['A', 'Hostname to IPv4 address'], ['AAAA', 'Hostname to IPv6 address'], ['CNAME', 'Alias to another hostname'], ['MX', 'Mail server for a domain'], ['NS', 'Authoritative name server for a zone'], ['PTR', 'IP address to hostname (reverse)']], 'All six are explicitly listed in objective 4.4.')],
    lab: { task: 'Open the troubleshooting lab "DNS resolution fails" and identify the record or configuration problem.', solution: 'See the lab solution.', link: { label: 'Open the lab', to: '#lab-dns' } },
    summary: ['Stub → recursive resolver (recursive); resolver → root/TLD/authoritative (iterative); cache by TTL.', 'A, AAAA, CNAME, MX (lowest wins), NS, PTR.', 'UDP 53 queries, TCP 53 transfers/large.', 'IOS: ip name-server, ip domain lookup, ip host.', 'Diagnose with nslookup/dig; query authoritative servers directly.'],
    cards: [['Record for IPv6 address', 'AAAA.'], ['Record for reverse lookup', 'PTR.'], ['MX preference — lower or higher wins?', 'Lower.'], ['DNS transport for zone transfers', 'TCP 53.']],
    refs: [rfc(1034, 'DNS Concepts and Facilities'), rfc(1035, 'DNS Implementation and Specification'), rfc(3596, 'DNS Extensions to Support IPv6 (AAAA)'), BLUEPRINT],
  },
  {
    id: 'd4-vpn', domain: '4', title: 'IPsec VPNs: site-to-site and remote access, protocols and modes', objectives: ['4.5'], scope: 'exam', minutes: 45,
    learn: ['Explain confidentiality, integrity, authentication and anti-replay', 'Describe IKE (phase 1/2, IKEv2), ESP and AH', 'Compare tunnel mode and transport mode', 'Compare site-to-site and remote-access VPNs (IPsec and TLS)'],
    intuition: `
      A VPN builds a **private armoured tunnel** through the public Internet. Packets are sealed in an envelope (encryption), stamped with a tamper-evident seal (integrity), signed by a known sender (authentication), and numbered so copies can't be replayed later (anti-replay).
    `,
    technical: `
      ### Security services
      - **Confidentiality**: encryption (AES-GCM, AES-CBC; 3DES/DES obsolete).
      - **Integrity**: hashing/HMAC (SHA-256/384; MD5/SHA-1 legacy) — detects modification.
      - **Authentication**: pre-shared keys or digital certificates (RSA/ECDSA) prove the peer's identity.
      - **Anti-replay**: sequence numbers.
      - **Key exchange**: **Diffie-Hellman** creates shared secret keys over an untrusted network (groups 14, 19, 20+ recommended).

      ### IPsec building blocks
      | Component | Role |
      |---|---|
      | **IKE** (Internet Key Exchange), UDP **500** (UDP **4500** with NAT-T) | Negotiates security associations and keys |
      | IKEv1 phase 1 | Builds a secure management channel (IKE SA / ISAKMP SA): authentication, DH |
      | IKEv1 phase 2 (quick mode) | Builds the IPsec SAs that protect data |
      | **IKEv2** | Simpler, fewer messages (IKE_SA_INIT + IKE_AUTH), built-in NAT-T and dead peer detection, EAP for remote access — preferred |
      | **ESP** (Encapsulating Security Payload), IP protocol **50** | Encryption **+** integrity/authentication — used almost always |
      | **AH** (Authentication Header), IP protocol **51** | Integrity/authentication **only, no encryption**; breaks with NAT |
      | **SA** (Security Association) | One-way agreement (algorithms, keys, SPI); a tunnel has a pair of IPsec SAs |

      ### Modes
      | | **Tunnel mode** | **Transport mode** |
      |---|---|---|
      | Protects | the **entire original IP packet**, adds a **new outer IP header** | only the **payload**; original IP header kept |
      | Used for | **site-to-site** gateways, remote access | host-to-host, or with GRE (GRE over IPsec) |
      ~~~text
      Original:        [IP hdr | TCP | Data]
      Transport mode:  [IP hdr | ESP hdr | TCP | Data | ESP trailer | ESP auth]
      Tunnel mode:     [New IP hdr | ESP hdr | IP hdr | TCP | Data | ESP trailer | ESP auth]
      ~~~

      ### VPN types
      - **Site-to-site**: permanent tunnel between two gateways (routers/firewalls); hosts are unaware. Variants: crypto-map policy-based, **VTI** route-based tunnels, **GRE over IPsec** (carries multicast/routing protocols), **DMVPN** (dynamic spoke-to-spoke), **SD-WAN** overlays.
      - **Remote access**: individual users connect from anywhere with a client — **IPsec (IKEv2)** or **TLS/SSL VPN** (Cisco Secure Client / AnyConnect, TCP/UDP 443, DTLS); clientless browser-based portals exist too. Supports user authentication (AAA/RADIUS, MFA) and split tunnelling.
    `,
    visual: { md: '~~~text\nSite-to-site (tunnel mode)\n  HQ LAN 10.1.0.0/16 ──[R-HQ]═══════ IPsec tunnel over Internet ═══════[R-BR]── Branch LAN 10.2.0.0/16\n                     203.0.113.1                                      198.51.100.2\n  Packet on the Internet: [IP 203.0.113.1→198.51.100.2 | ESP | encrypted(IP 10.1.1.5→10.2.2.9 | TCP | data)]\n\nRemote access\n  Laptop (Secure Client) ══ TLS/DTLS 443 or IKEv2 ══▶ [Firewall/VPN headend] ── corporate LAN\n~~~', caption: 'Tunnel-mode encapsulation and the two VPN types.' },
    realWorld: `
      Branches connect to HQ with IPsec site-to-site tunnels or SD-WAN (which uses IPsec underneath). Employees working from home use Cisco Secure Client (TLS/DTLS or IKEv2) to a firewall headend authenticated with RADIUS + MFA. Cloud VPCs connect to on-premises data centres with IPsec VPN gateways.
    `,
    packet: `
      In tunnel mode, the gateway takes the whole original packet (private source/destination), encrypts it, adds an ESP header with an SPI and sequence number, and wraps it in a new IP header between the two public gateway addresses (protocol 50). If NAT is in the path, NAT-T wraps ESP in UDP 4500.
    `,
    config: `
      Configuration is outside the objective (it says "describe"), but recognising the pieces helps. A minimal IKEv2 route-based (VTI) site-to-site example on IOS XE:
      ~~~ios
      crypto ikev2 proposal PROP
       encryption aes-gcm-256
       prf sha384
       group 19
      crypto ikev2 policy POL
       proposal PROP
      crypto ikev2 keyring KR
       peer BRANCH
        address 198.51.100.2
        pre-shared-key Sup3rS3cret
      crypto ikev2 profile PROF
       match identity remote address 198.51.100.2 255.255.255.255
       authentication remote pre-share
       authentication local pre-share
       keyring local KR
      crypto ipsec transform-set TS esp-gcm 256
       mode tunnel
      crypto ipsec profile IPSEC
       set transform-set TS
       set ikev2-profile PROF
      interface Tunnel0
       ip address 172.16.0.1 255.255.255.252
       tunnel source g0/1
       tunnel destination 198.51.100.2
       tunnel mode ipsec ipv4
       tunnel protection ipsec profile IPSEC
      ~~~
    `,
    verify: `
      ~~~ios
      R1# show crypto ikev2 sa              ! IKE SA status (READY)
      R1# show crypto ipsec sa              ! packets encrypted/decrypted, SPIs
      R1# show crypto session
      R1# show interfaces tunnel0
      ~~~
      Counters «#pkts encaps» and «#pkts decaps» increasing on both sides = traffic flowing through the tunnel.
    `,
    troubleshoot: `
      - IKE SA not forming → mismatched proposals (encryption, hash/PRF, DH group), wrong pre-shared key, UDP 500/4500 blocked, wrong peer address.
      - IKE up, IPsec SA up, no traffic → routing does not send traffic into the tunnel; interesting-traffic ACLs mismatched (policy-based); NAT translating traffic that should be tunnelled (add NAT exemption).
      - Encaps increasing but decaps zero → return path/peer problem.
      - Large transfers hang → MTU/fragmentation; lower «ip mtu»/«ip tcp adjust-mss» on the tunnel.
    `,
    traps: [
      '**ESP (IP 50)** = encryption + integrity; **AH (IP 51)** = integrity only, no encryption, not NAT-friendly.',
      'IKE uses **UDP 500**; NAT-T uses **UDP 4500**.',
      '**Tunnel mode** encrypts the whole packet and adds a new IP header (site-to-site); **transport mode** protects the payload only.',
      'IKEv1: phase 1 (IKE SA), phase 2 (IPsec SAs); IKEv2 is simpler and preferred.',
      'Remote-access VPNs: IPsec IKEv2 or **TLS/SSL** (e.g. Cisco Secure Client).',
    ],
    quiz: [
      q('dvp1', '4.5', 'Which IPsec protocol provides confidentiality?', [['AH', 'AH provides integrity and authentication only.'], ['ESP', 'Correct.'], ['IKE', 'IKE negotiates keys/SAs; it does not encrypt user data.'], ['GRE', 'GRE provides no security.']], 1),
      q('dvp2', '4.5', 'Which mode encrypts the original IP header and adds a new one?', [['Transport', 'Keeps the original header.'], ['Tunnel', 'Correct.'], ['Aggressive', 'An IKEv1 phase 1 exchange mode.'], ['Main', 'An IKEv1 phase 1 exchange mode.']], 1),
      q('dvp3', '4.5', 'Which ports must be permitted for IPsec with NAT traversal?', [['TCP 443 only', 'TLS VPNs.'], ['UDP 500 and UDP 4500', 'Correct (plus ESP if no NAT).'], ['TCP 22', 'SSH.'], ['UDP 1812', 'RADIUS.']], 1),
      q('dvp4', '4.5', 'What distinguishes a remote-access VPN from a site-to-site VPN?', [['Remote access always uses AH', 'No.'], ['Remote access connects individual users with client software; site-to-site connects networks via gateways', 'Correct.'], ['Site-to-site cannot use IKEv2', 'It can.'], ['Remote access does not encrypt', 'It does.']], 1),
    ],
    drag: [match('dvpd1', '4.5', 'Match each IPsec term to its description.', [['ESP', 'Encryption and integrity, IP protocol 50'], ['AH', 'Integrity only, IP protocol 51'], ['IKE', 'Negotiates SAs and keys over UDP 500'], ['Tunnel mode', 'New outer IP header, whole packet protected'], ['Transport mode', 'Original header kept, payload protected'], ['Diffie-Hellman', 'Creates shared keys over an untrusted network']], 'The core vocabulary of objective 4.5.')],
    lab: { task: 'A branch-to-HQ tunnel shows IKEv2 SA READY and IPsec SA established, but users at the branch cannot reach HQ servers, and «show crypto ipsec sa» shows encaps 0. What do you check, and why?', solution: 'Encaps 0 means no traffic is being sent into the tunnel: check that the branch router routes HQ prefixes into Tunnel0 (static routes or routing protocol over the VTI), and that NAT is not translating branch→HQ traffic before encryption (NAT exemption). Then check HQ routes back to the branch.' },
    summary: ['IPsec: confidentiality (AES), integrity (SHA), authentication (PSK/certs), anti-replay; DH for keys.', 'IKE UDP 500/4500; IKEv2 preferred.', 'ESP (50) encrypts; AH (51) does not.', 'Tunnel mode (new IP header) for site-to-site; transport mode for host-to-host/GRE.', 'Site-to-site gateways vs remote-access clients (IPsec or TLS).'],
    cards: [['IP protocol number for ESP', '50.'], ['IKE port', 'UDP 500 (4500 with NAT-T).'], ['Which mode adds a new outer IP header?', 'Tunnel mode.'], ['Does AH encrypt?', 'No — integrity and authentication only.']],
    refs: [rfc(4301, 'Security Architecture for IP'), rfc(4303, 'ESP'), rfc(4302, 'AH'), rfc(7296, 'IKEv2'), rfc(3948, 'UDP Encapsulation of IPsec ESP (NAT-T)'), BLUEPRINT],
  },
];
