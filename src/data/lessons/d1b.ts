import type { Lesson } from '../../types';
import { BLUEPRINT, match, order, q, rfc } from './kit';

export const d1b: Lesson[] = [
  {
    id: 'd1-wireless', domain: '1', title: 'Wireless principles: RF, bands, channels and interference', objectives: ['1.5'], scope: 'exam', minutes: 45,
    learn: ['Describe RF characteristics: frequency, wavelength, amplitude, RSSI, SNR', 'Compare 2.4, 5 and 6 GHz bands and channel plans', 'Explain channel width, non-overlapping channels and channel reuse', 'Identify causes of interference', 'Know 802.11 standards and Wi-Fi generations; SSID/BSSID/BSS/ESS'],
    intuition: `
      Wi-Fi is people talking in a room. The **band** is the room; **channels** are separate conversations. If neighbouring groups talk on overlapping topics they confuse each other (**adjacent-channel interference**); if two groups use the same topic they must take turns (**co-channel interference**). Walls muffle voices (**absorption**), mirrors bounce them (**reflection**), and microwave ovens are someone shouting in the room.
    `,
    technical: `
      ### RF characteristics
      - **Frequency** (Hz): cycles per second. Wi-Fi uses **2.4 GHz, 5 GHz and 6 GHz**. Higher frequency = shorter wavelength = **less range and wall penetration**, but more spectrum.
      - **Amplitude / power**: measured in **mW** or **dBm** (0 dBm = 1 mW; +3 dB ≈ double, +10 dB = ×10). Received signal (**RSSI**) is negative dBm: −50 excellent, −67 good for voice/video, −80 poor.
      - **Noise floor**: background RF (e.g. −95 dBm). **SNR** = signal − noise (e.g. −65 − (−95) = 30 dB). Higher SNR → higher data rates. ~25 dB+ is good for data and voice.
      - **Free-space path loss**: signal weakens with distance.
      - Propagation effects: **absorption** (walls, water, people), **reflection** (metal, glass → multipath), **refraction**, **diffraction**, **scattering**.
      - **Multipath**: reflected copies arrive at different times; 802.11n+ uses **MIMO** to exploit it (spatial streams).

      ### Bands and channels
      | Band | Channels | Non-overlapping (20 MHz) | Notes |
      |---|---|---|---|
      | **2.4 GHz** | 1–11 (Americas), 1–13 (most of world) | **1, 6, 11** | Better range; crowded; Bluetooth/microwaves |
      | **5 GHz** | 36–165 (many UNII bands) | ~25 (region dependent) | Less congested; some channels require **DFS** (radar detection) |
      | **6 GHz** | 1–233 (Wi-Fi 6E/7) | up to 59 × 20 MHz | Clean spectrum; **WPA3 required** |
      - 2.4 GHz channels are 5 MHz apart but 20–22 MHz wide → only three do not overlap.
      - **Channel width**: 20, 40, 80, 160 MHz (and 320 MHz in Wi-Fi 7 on 6 GHz). Wider = faster per client but fewer independent channels → more co-channel interference in dense deployments. Enterprises often use **20 or 40 MHz** on 5 GHz.
      - **Channel reuse**: neighbouring APs use different non-overlapping channels (e.g. 1/6/11 honeycomb); APs far apart may reuse.

      ### 802.11 standards
      | Standard | Wi-Fi name | Band(s) | Max PHY rate (approx.) |
      |---|---|---|---|
      | 802.11b | — | 2.4 | 11 Mbps |
      | 802.11a | — | 5 | 54 Mbps |
      | 802.11g | — | 2.4 | 54 Mbps |
      | 802.11n | Wi-Fi 4 | 2.4 / 5 | 600 Mbps (MIMO) |
      | 802.11ac | Wi-Fi 5 | 5 | ~6.9 Gbps (MU-MIMO downlink) |
      | 802.11ax | Wi-Fi 6 / **6E** | 2.4 / 5 (/ **6** for 6E) | ~9.6 Gbps (OFDMA, BSS colouring) |
      | 802.11be | Wi-Fi 7 | 2.4 / 5 / 6 | ~46 Gbps (320 MHz, MLO) |

      ### Wireless terminology
      - **SSID**: the network name. **BSS**: one AP and its clients. **BSSID**: the AP radio's MAC for that SSID.
      - **ESS**: several APs sharing the same SSID so clients can **roam**.
      - **IBSS / ad hoc**: client-to-client without an AP. **Mesh**: APs connecting wirelessly to each other.
      - Wi-Fi is **half duplex** on a shared medium and uses **CSMA/CA** (collision *avoidance*), not CSMA/CD.

      ### Causes of interference (objective 1.5.d)
      - **Co-channel interference (CCI)**: same channel used by nearby APs → they share airtime.
      - **Adjacent-channel interference (ACI)**: overlapping channels (e.g. 1 and 3) → corruption.
      - **Non-Wi-Fi interferers**: microwave ovens (2.4 GHz), Bluetooth, cordless phones, wireless cameras, baby monitors, radar (5 GHz DFS).
      - **Physical obstacles** and multipath; too-high AP transmit power (cells too large, clients stay on far APs = sticky clients); hidden-node problems.
      Mitigation: proper **site survey**, non-overlapping channels, appropriate power levels, 5/6 GHz preference (band steering), **RRM** on the WLC (automatic channel and power assignment), spectrum analysis (e.g. CleanAir).
    `,
    visual: { widget: 'rf', caption: 'Pick channels: overlapping 2.4 GHz channels turn red. Try 1/6/11 vs 1/4/8.' },
    realWorld: `
      An office deployment: APs every 15–20 m in a honeycomb, 2.4 GHz on 1/6/11 at low power (or some 2.4 radios disabled), 5 GHz on 20/40 MHz channels avoiding DFS if radar is common nearby, 6 GHz for Wi-Fi 6E clients. A WLC runs **Radio Resource Management (RRM)** to adjust channels and power dynamically.
    `,
    packet: `
      802.11 frames use up to **four MAC address fields** (receiver, transmitter, destination, source) because the AP sits between the wireless and wired worlds. Data frames are acknowledged at Layer 2 (ACK frames) because collisions cannot be detected on the air. The AP translates 802.11 frames into 802.3 Ethernet frames on the wired side.
    `,
    config: `
      Channels and power are usually controlled from the WLC GUI (RRM) rather than the CLI. On a Catalyst 9800 WLC, an example of viewing radio settings:
      ~~~ios
      WLC# show ap dot11 24ghz summary      ! channel, power per AP on 2.4 GHz
      WLC# show ap dot11 5ghz summary
      ~~~
      (Configuration of WLANs on a WLC is covered in the wireless architecture lesson.)
    `,
    verify: `
      Client side: Windows «netsh wlan show interfaces» shows SSID, BSSID, channel, radio type, signal %, rates. macOS: Option-click the Wi-Fi icon. Linux: «iw dev wlan0 link». Look at RSSI (≥ −67 dBm for voice), SNR (≥ 25 dB), and channel.
    `,
    troubleshoot: `
      - Slow Wi-Fi near the kitchen at lunch → microwave interference on 2.4 GHz → move clients to 5 GHz.
      - Good signal but poor throughput → co-channel interference / too many clients / wide channels.
      - Clients clinging to a distant AP (sticky) → reduce AP power, enable band steering/802.11k/v.
      - Intermittent drops on certain 5 GHz channels → DFS radar events forcing channel changes.
    `,
    traps: [
      'Non-overlapping 2.4 GHz channels: **1, 6, 11**.',
      'Higher frequency (5/6 GHz) = **shorter range**, more channels.',
      '6 GHz (Wi-Fi 6E) **requires WPA3**.',
      'Wi-Fi uses **CSMA/CA**; Ethernet half duplex uses CSMA/CD.',
      'SNR = signal − noise (in dB). −65 dBm signal with −90 dBm noise = 25 dB.',
      'BSSID = AP radio MAC; SSID = network name; ESS = multiple APs, same SSID.',
    ],
    quiz: [
      q('dw1', '1.5', 'Which set of 2.4 GHz channels do not overlap?', [['1, 5, 9', 'Channels 5 MHz apart with 22 MHz width overlap unless ≥ 5 channels apart; 1/5 overlap.'], ['1, 6, 11', 'Correct for North America.'], ['2, 7, 12', 'Channel 12 is not permitted in the US.'], ['1, 7, 13', 'Channel 13 is not permitted in the US, though 1/7/13 does not overlap where permitted.']], 1),
      q('dw2', '1.5', 'A client sees signal −70 dBm and noise −92 dBm. What is the SNR?', [['22 dB', '−70 − (−92) = 22 dB.'], ['162 dB', 'You must subtract, not add.'], ['−22 dB', 'SNR is expressed as a positive difference here.'], ['70 dB', 'Ignores the noise floor.']], 0),
      q('dw3', '1.5', 'Which is a common source of 2.4 GHz non-Wi-Fi interference?', [['Fluorescent lighting', 'Not a significant 2.4 GHz source compared to microwaves.'], ['Microwave oven', 'Operates around 2.45 GHz.'], ['Fiber-optic cable', 'Fiber emits no RF.'], ['A 6 GHz access point', 'Different band.']], 1),
      q('dw4', '1.5', 'What does a BSSID identify?', [['The network name', 'That is the SSID.'], ['The MAC address of the AP radio serving a BSS', 'Correct.'], ['A group of APs with the same SSID', 'That is an ESS.'], ['The wireless channel', 'Channels are separate parameters.']], 1),
    ],
    drag: [match('dwd1', '1.5', 'Match each term to its meaning.', [['SSID', 'Wireless network name'], ['BSSID', 'MAC address of an AP radio'], ['ESS', 'Multiple APs sharing one SSID for roaming'], ['RSSI', 'Received signal strength (dBm)'], ['SNR', 'Signal minus noise floor (dB)'], ['DFS', '5 GHz radar avoidance mechanism']], 'Core wireless vocabulary for objective 1.5.')],
    lab: { task: 'Plan channels for 6 APs in a corridor on 2.4 GHz and explain why you would not use 40 MHz channels on 2.4 GHz.', solution: 'Alternate 1, 6, 11, 1, 6, 11 so adjacent APs never share or overlap channels (AP1 and AP4 reuse channel 1 but are far apart). A 40 MHz channel on 2.4 GHz consumes two of the three non-overlapping channels, making clean reuse impossible.' },
    summary: ['RF: frequency, power (dBm), RSSI, noise, SNR; higher frequency = less range.', '2.4 GHz: 1/6/11; 5 GHz: many channels, DFS; 6 GHz: Wi-Fi 6E/7, WPA3 required.', 'Wider channels = speed vs fewer channels.', 'Interference: co-channel, adjacent-channel, non-Wi-Fi devices, obstacles.', 'Wi-Fi uses CSMA/CA and is half duplex.'],
    cards: [['Non-overlapping 2.4 GHz channels', '1, 6, 11.'], ['Wi-Fi 6E adds which band?', '6 GHz.'], ['SNR formula', 'Signal (dBm) − noise floor (dBm).'], ['802.11 medium access method', 'CSMA/CA.']],
    refs: [BLUEPRINT, 'IEEE 802.11-2020 and amendments (ax, be)', 'Wi-Fi Alliance generation naming (Wi-Fi 4/5/6/6E/7)'],
  },
  {
    id: 'd1-wsec', domain: '1', title: 'Wireless security protocols: WPA, WPA2, WPA3, PSK, 802.1X', objectives: ['1.5', '4.7'], scope: 'exam', minutes: 35,
    learn: ['Explain authentication, encryption and integrity in Wi-Fi', 'Compare WEP, WPA, WPA2, WPA3', 'Compare Personal (PSK/SAE) and Enterprise (802.1X/EAP)', 'Know AES-CCMP/GCMP, TKIP, PMF, OWE'],
    intuition: `
      Wireless traffic flies through the air where anyone can listen, so Wi-Fi security must do three things: prove **who** is joining (authentication), scramble the data (**encryption**) and detect tampering (**integrity**). Personal mode is a shared house key everyone copies; Enterprise mode gives each person their own badge checked by a security desk (RADIUS).
    `,
    technical: `
      ### Generations
      | | Authentication | Encryption / integrity | Status |
      |---|---|---|---|
      | Open | none | none | Guest only (with captive portal), or OWE |
      | **WEP** | shared key | RC4, weak IVs | **Broken** — never use |
      | **WPA** | PSK or 802.1X | **TKIP** (RC4 based) + MIC | Deprecated |
      | **WPA2** | PSK or 802.1X | **AES-CCMP** | Widely deployed; PSK vulnerable to offline dictionary attacks on captured handshakes |
      | **WPA3** | **SAE** (Personal) or 802.1X (Enterprise, optional 192-bit mode) | AES-CCMP / **GCMP-256** | Current standard; **PMF mandatory** |

      ### Personal vs Enterprise
      - **Personal (PSK)**: everyone uses the same passphrase. WPA2-Personal derives keys via the **4-way handshake**; capturing it lets attackers brute-force weak passphrases offline. **WPA3-Personal** replaces PSK with **SAE (Simultaneous Authentication of Equals)**, a "dragonfly" handshake resistant to offline dictionary attacks and providing **forward secrecy**.
      - **Enterprise (802.1X)**: each user/device authenticates individually with **EAP** to a **RADIUS** server (e.g. Cisco ISE). Roles:
        - **Supplicant**: the client.
        - **Authenticator**: the AP or WLC (passes EAP between client and server).
        - **Authentication server**: RADIUS.
        EAP methods: **EAP-TLS** (certificates on both sides — strongest), **PEAP** (server cert + username/password inside a TLS tunnel), EAP-FAST (Cisco), EAP-TTLS.
      - After successful authentication, the 4-way handshake derives per-session encryption keys.

      ### Other features
      - **PMF (Protected Management Frames, 802.11w)**: protects deauthentication/disassociation frames from spoofing (deauth attacks). Optional in WPA2, **mandatory in WPA3**.
      - **OWE (Opportunistic Wireless Encryption, "Enhanced Open")**: encrypts open guest networks without a password.
      - **Transition mode**: WPA2/WPA3 mixed for older clients.
      - **WPA3 is required on 6 GHz**.
      - **MAC filtering** and **hiding the SSID** are *not* real security (MACs are visible and spoofable; hidden SSIDs appear in probe frames).
      - **Captive portal / web authentication** for guests.
    `,
    visual: { md: '~~~text\nWPA2/WPA3-Enterprise (802.1X)\n\n Client (supplicant) ──802.11── AP/WLC (authenticator) ──RADIUS (UDP 1812)── ISE (auth server)\n   │  EAPOL-Start  ───────────▶ │                                          │\n   │ ◀───── EAP Request/Identity │                                          │\n   │  EAP Response/Identity ───▶ │ ── RADIUS Access-Request (EAP inside) ─▶ │\n   │ ◀════ EAP-TLS / PEAP exchange (tunnelled through RADIUS) ════════════▶ │\n   │                             │ ◀── RADIUS Access-Accept + key material ─│\n   │ ◀──── 4-way handshake (derive PTK/GTK) ────▶ │                          │\n   │ ═════ AES-encrypted data ═════▶                                        │\n~~~', caption: '802.1X roles and message flow.' },
    realWorld: `
      Corporate SSID: WPA3-Enterprise (or WPA2/WPA3 transition) with EAP-TLS certificates pushed by MDM, authenticated by Cisco ISE via RADIUS, which also assigns a VLAN/SGT per user group. Guest SSID: open or OWE with a captive portal on a separate VLAN with Internet-only ACLs. IoT SSID: WPA2/WPA3-Personal with per-device PSKs (iPSK) where devices cannot do 802.1X.
    `,
    packet: `
      Before authentication completes, the AP/WLC only passes **EAPOL** (EAP over LAN, EtherType 0x888E) frames from the client. The EAP payload is carried inside RADIUS between the WLC and server. After success, the **4-way handshake** (EAPOL-Key messages) derives the Pairwise Transient Key used for AES encryption of unicast traffic; a Group Temporal Key protects broadcast/multicast.
    `,
    config: `
      On a Catalyst 9800 WLC (CLI shown for reference; most admins use the GUI):
      ~~~ios
      WLC(config)# wlan CORP 1 CORP
      WLC(config-wlan)# security wpa wpa2                ! (with WPA3: security wpa wpa3)
      WLC(config-wlan)# security wpa akm dot1x           ! Enterprise (802.1X)
      WLC(config-wlan)# security dot1x authentication-list ISE-LIST
      WLC(config-wlan)# no shutdown
      WLC(config)# wlan HOME 2 HOME
      WLC(config-wlan)# security wpa akm psk
      WLC(config-wlan)# security wpa akm psk set-key ascii 0 Str0ngPassphrase!
      ~~~
      RADIUS server definition (same syntax as on routers/switches, see 4.1):
      ~~~ios
      WLC(config)# radius server ISE1
      WLC(config-radius-server)# address ipv4 10.99.0.20 auth-port 1812 acct-port 1813
      WLC(config-radius-server)# key S3cretKey
      ~~~
    `,
    verify: `
      Client: «netsh wlan show interfaces» shows **Authentication** (WPA2-Personal, WPA3-Enterprise…) and **Cipher** (CCMP, GCMP). WLC: «show wlan summary», «show wireless client summary», client detail shows the EAP method and the policy applied. RADIUS server logs show pass/fail reasons.
    `,
    troubleshoot: `
      - Client cannot join WPA3-only SSID → client does not support WPA3/SAE/PMF (use transition mode).
      - 802.1X fails for everyone → WLC cannot reach RADIUS, wrong shared secret, expired server certificate.
      - 802.1X fails for one user → wrong credentials, expired client certificate, user not in the right group.
      - PSK clients fail → wrong passphrase (case-sensitive).
    `,
    traps: [
      'WEP and TKIP are insecure; **WPA2 uses AES-CCMP**.',
      'WPA3-Personal uses **SAE**, not PSK handshake; **PMF is mandatory** in WPA3.',
      'In 802.1X the **AP/WLC is the authenticator**, RADIUS is the authentication server, the client is the supplicant.',
      'Hiding the SSID and MAC filtering are **not** security controls.',
      'EAP-TLS requires certificates on **both** client and server; PEAP only on the server.',
    ],
    quiz: [
      q('ds1', '1.5', 'Which mechanism does WPA3-Personal use to resist offline dictionary attacks?', [['TKIP', 'TKIP is the old WPA cipher.'], ['SAE', 'Simultaneous Authentication of Equals replaces the PSK handshake.'], ['WEP', 'WEP is broken.'], ['EAP-TLS', 'That is an Enterprise method.']], 1),
      q('ds2', '1.5', 'In WPA2-Enterprise, which device acts as the 802.1X authenticator?', [['The wireless client', 'The client is the supplicant.'], ['The AP or WLC', 'Correct: it relays EAP to RADIUS and enforces access.'], ['The RADIUS server', 'That is the authentication server.'], ['The DHCP server', 'Not part of 802.1X.']], 1),
      q('ds3', '1.5', 'Which encryption is used by WPA2?', [['RC4', 'WEP/TKIP.'], ['AES-CCMP', 'Correct.'], ['DES', 'Not used in Wi-Fi.'], ['3DES', 'Not used in Wi-Fi.']], 1),
      q('ds4', '1.5', 'Which feature protects against forged deauthentication frames?', [['SSID cloaking', 'Not security.'], ['PMF (802.11w)', 'Protected Management Frames sign management frames.'], ['MAC filtering', 'MACs are easily spoofed.'], ['Band steering', 'A performance feature.']], 1),
    ],
    drag: [match('dsd1', '1.5', 'Match each security protocol to its encryption/authentication.', [['WEP', 'RC4, broken'], ['WPA', 'TKIP'], ['WPA2', 'AES-CCMP'], ['WPA3-Personal', 'SAE with PMF required'], ['WPA2/3-Enterprise', '802.1X/EAP with RADIUS']], 'Know the evolution and why each replaced the last.')],
    lab: { task: 'Recommend security for three SSIDs: employees with company laptops, guests, and legacy barcode scanners that support only WPA2-Personal. Justify each.', solution: 'Employees: WPA3-Enterprise (or WPA2/WPA3 transition) with EAP-TLS via RADIUS/ISE — per-user identity, certificate-based, PMF. Guests: separate VLAN, OWE (Enhanced Open) or open with captive portal, Internet-only ACL. Scanners: WPA2-Personal with a long random PSK (or per-device iPSK) on an isolated VLAN with ACLs limiting them to the inventory server.' },
    summary: ['WEP/WPA-TKIP obsolete; WPA2 = AES-CCMP; WPA3 = SAE/GCMP, PMF mandatory.', 'Personal = shared passphrase (PSK/SAE); Enterprise = 802.1X/EAP + RADIUS.', '802.1X roles: supplicant, authenticator (AP/WLC), authentication server (RADIUS).', 'EAP-TLS strongest; PEAP = server cert + password.', '6 GHz requires WPA3; OWE encrypts open networks.'],
    cards: [['WPA3-Personal key exchange', 'SAE (Simultaneous Authentication of Equals).'], ['802.1X authenticator in WLAN', 'The AP/WLC.'], ['WPA2 cipher', 'AES-CCMP.'], ['Is PMF optional in WPA3?', 'No — mandatory.']],
    refs: [BLUEPRINT, 'IEEE 802.11i (RSN), 802.11w (PMF)', 'IEEE 802.1X-2020 Port-Based Network Access Control', 'Wi-Fi Alliance WPA3 Specification', rfc(3748, 'Extensible Authentication Protocol (EAP)')],
  },
  {
    id: 'd1-clients', domain: '1', title: 'Client connectivity troubleshooting on Windows, macOS and Linux', objectives: ['1.6'], scope: 'exam', minutes: 40,
    learn: ['View and change IP settings on Windows, macOS and Linux', 'Use ping, traceroute, nslookup/dig, arp and route tools on each OS', 'Troubleshoot wired and wireless client issues systematically'],
    intuition: `
      When a user says "I have no Internet", the computer itself holds most of the evidence: its address, gateway, DNS servers, ARP and route tables, and Wi-Fi signal. Knowing the right command on each operating system lets you read that evidence in seconds.
    `,
    technical: `
      ### Command equivalents
      | Task | Windows | macOS | Linux |
      |---|---|---|---|
      | IP configuration | «ipconfig», «ipconfig /all» | «ifconfig», «networksetup -getinfo Wi-Fi», «ipconfig getifaddr en0» | «ip addr» (or «ifconfig»), «nmcli device show» |
      | Renew DHCP | «ipconfig /release» then «/renew» | «sudo ipconfig set en0 DHCP» or System Settings › Renew DHCP Lease | «sudo dhclient -r && sudo dhclient», «nmcli con up <name>» |
      | Route table | «route print», «netstat -r» | «netstat -rn» | «ip route» |
      | ARP / neighbours | «arp -a», «arp -d *» | «arp -a» | «ip neigh» |
      | Ping | «ping» (4 echoes; «-t» continuous) | «ping» (continuous; «-c 4») | «ping» (continuous; «-c 4») |
      | Traceroute | «tracert» (ICMP) | «traceroute» (UDP) | «traceroute» (UDP), «tracepath» |
      | DNS lookup | «nslookup», «Resolve-DnsName» | «nslookup», «dig», «dscacheutil» | «nslookup», «dig», «resolvectl status» |
      | DNS cache | «ipconfig /displaydns», «/flushdns» | «sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder» | «resolvectl flush-caches» |
      | Open ports / sessions | «netstat -ano» | «netstat -an», «lsof -i» | «ss -tulpn» |
      | Wi-Fi details | «netsh wlan show interfaces» | Option-click Wi-Fi icon, «wdutil info» | «iw dev wlan0 link», «nmcli dev wifi» |
      | MAC address | «getmac», «ipconfig /all» | «ifconfig en0 ether» | «ip link» |

      ### GUI locations
      - **Windows**: Settings › Network & Internet › (Ethernet/Wi-Fi) › Edit IP assignment; legacy «ncpa.cpl» adapter properties › IPv4.
      - **macOS**: System Settings › Network › (interface) › Details › TCP/IP and DNS.
      - **Linux**: NetworkManager GUI or «nmcli»; server distributions use netplan (Ubuntu) or ifcfg/nmconnection files.

      ### Static configuration examples
      ~~~text
      Windows (PowerShell):
        New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 192.168.10.50 -PrefixLength 24 -DefaultGateway 192.168.10.1
        Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 10.99.0.53
      Linux (NetworkManager):
        nmcli con mod "Wired 1" ipv4.addresses 192.168.10.50/24 ipv4.gateway 192.168.10.1 ipv4.dns 10.99.0.53 ipv4.method manual
        nmcli con up "Wired 1"
      macOS:
        sudo networksetup -setmanual "Ethernet" 192.168.10.50 255.255.255.0 192.168.10.1
        sudo networksetup -setdnsservers "Ethernet" 10.99.0.53
      ~~~

      ### Wired vs wireless checks
      - **Wired**: link light, cable, switch port status/VLAN/port security/802.1X, speed/duplex.
      - **Wireless**: correct SSID, security/credentials, signal (RSSI/SNR), band (2.4 vs 5/6 GHz), roaming, captive portal, client driver.
    `,
    visual: { md: '~~~text\n C:\\> ipconfig /all\n   Ethernet adapter Ethernet:\n      Physical Address. . . . . . . . . : 00-50-56-AB-CD-EF\n      DHCP Enabled. . . . . . . . . . . : Yes\n      Autoconfiguration IPv4 Address. . : 169.254.112.7(Preferred)   ← APIPA: DHCP failed!\n      Subnet Mask . . . . . . . . . . . : 255.255.0.0\n      Default Gateway . . . . . . . . . :\n      DNS Servers . . . . . . . . . . . : fec0:0:0:ffff::1%1\n\n $ ip addr show eth0                     $ ip route\n   inet 192.168.10.50/24 brd ...           default via 192.168.10.1 dev eth0\n~~~', caption: 'Reading host output: an APIPA address on Windows vs a healthy Linux host.' },
    realWorld: `
      Help-desk scripts follow the same order on every OS: (1) link/Wi-Fi connected? (2) IP address valid? (3) gateway ping? (4) remote IP ping? (5) DNS resolves? (6) application/port reachable? Each answer narrows the fault to the client, the access layer, routing, DNS or the service.
    `,
    packet: `
      «ipconfig /renew» sends DHCP Request/Discover broadcasts; «ping» sends ICMP echoes; «nslookup» sends UDP 53 queries to the configured DNS server; «tracert» sends ICMP echoes with increasing TTL (Windows) while macOS/Linux «traceroute» send UDP probes to high ports — a firewall that permits ICMP but blocks UDP can make the two tools disagree.
    `,
    config: `
      Not Cisco IOS configuration — host settings. On the switch side, the client's port is checked with:
      ~~~ios
      SW1# show interfaces g0/5 status
      SW1# show interfaces g0/5 switchport
      SW1# show mac address-table interface g0/5
      SW1# show port-security interface g0/5
      ~~~
    `,
    verify: `
      A healthy client: valid address in the correct subnet, gateway reachable, DNS servers set and answering, default route present («0.0.0.0 0.0.0.0 <gateway>» in «route print», «default via» in «ip route»).
    `,
    troubleshoot: `
      | Finding | Meaning / next step |
      |---|---|
      | 169.254.x.x | DHCP failed — check VLAN, relay, server, pool |
      | No default gateway | DHCP option 3 missing or static misconfig |
      | Ping gateway fails, other hosts work | VLAN mismatch, port security, ACL, wrong IP/mask |
      | Ping IP works, ping name fails | DNS server wrong/unreachable; «nslookup» to confirm |
      | Works on Ethernet, not Wi-Fi | SSID/security/credentials, signal, captive portal |
      | Wi-Fi connected, "No Internet" | captive portal not completed, DHCP/DNS on guest VLAN |
      | tracert stops at the gateway | Gateway lacks a route/NAT or upstream ACL |
    `,
    traps: [
      'Windows «tracert» uses **ICMP**; Linux/macOS «traceroute» use **UDP** by default.',
      'Windows «ping» sends 4 echoes by default; Linux/macOS ping until stopped (use «-c»).',
      '«ipconfig /release» + «/renew» re-runs DHCP; «/flushdns» clears the DNS cache.',
      '«ip addr» / «ip route» are the modern Linux commands (ifconfig/route are legacy).',
    ],
    quiz: [
      q('dcl1', '1.6', 'Which Windows command displays the DNS servers configured on each adapter?', [['ipconfig', 'Basic ipconfig shows address/mask/gateway only.'], ['ipconfig /all', 'Correct — includes DNS servers, DHCP server, MAC, lease times.'], ['netstat -r', 'Route table only.'], ['arp -a', 'ARP cache only.']], 1),
      q('dcl2', '1.6', 'Which Linux command shows the default gateway?', [['ip route', 'Shows the routing table including "default via".'], ['ip neigh', 'ARP/neighbour table.'], ['ss -tulpn', 'Listening sockets.'], ['dig', 'DNS lookups.']], 0),
      q('dcl3', '1.6', 'A user can ping 8.8.8.8 but not www.cisco.com. Which tool best isolates the issue?', [['tracert 8.8.8.8', 'Routing already works.'], ['nslookup www.cisco.com', 'Tests DNS resolution directly.'], ['arp -a', 'Layer 2 is fine if 8.8.8.8 responds.'], ['ipconfig /release', 'Address is clearly valid.']], 1),
    ],
    drag: [match('dcld1', '1.6', 'Match the task to the correct command.', [['Windows: show route table', 'route print'], ['macOS: show route table', 'netstat -rn'], ['Linux: show IP addresses', 'ip addr'], ['Windows: clear DNS cache', 'ipconfig /flushdns'], ['Linux: show neighbours (ARP)', 'ip neigh'], ['Windows: Wi-Fi details', 'netsh wlan show interfaces']], 'Know at least one command per task per OS.')],
    lab: { task: 'Open the troubleshooting lab "DHCP clients receive APIPA addresses" and use the Windows client outputs plus the router outputs to find the fault.', solution: 'See the lab solution (missing «ip helper-address» on the VLAN gateway interface).', link: { label: 'Open the lab', to: '#lab-apipa' } },
    summary: ['ipconfig/ifconfig/ip addr for addressing; route print/netstat -rn/ip route for routes.', 'arp -a / ip neigh for neighbours; nslookup/dig for DNS.', 'tracert (ICMP) vs traceroute (UDP).', 'Check link → address → gateway → remote → DNS → app.', 'APIPA = DHCP failure.'],
    cards: [['Windows: renew DHCP', '«ipconfig /release» then «ipconfig /renew».'], ['Linux: modern command to show addresses', '«ip addr».'], ['macOS route table', '«netstat -rn».']],
    refs: [BLUEPRINT],
  },
  {
    id: 'd1-dhcp', domain: '1', title: 'DHCPv4: DORA, IOS server, relay and troubleshooting', objectives: ['1.7', '4.4'], scope: 'exam', minutes: 45,
    learn: ['Explain DORA and the role of broadcasts', 'Configure an IOS DHCP server with exclusions and options', 'Configure a DHCP relay agent with ip helper-address', 'Configure an IOS device as a DHCP client', 'Troubleshoot DHCP client, server and relay problems'],
    intuition: `
      A new employee arrives and asks loudly at reception "Does anyone have a desk for me?" (Discover). The office manager says "You can have desk 11" (Offer). The employee replies "I'll take desk 11!" (Request) and the manager confirms in the register (Acknowledge). If the office manager works in another building, the receptionist (relay agent) phones her on the employee's behalf.
    `,
    technical: `
      ### DORA
      | Message | From → To | IP src → dst | Notes |
      |---|---|---|---|
      | **Discover** | client → all | 0.0.0.0 → 255.255.255.255 | UDP 68 → 67, broadcast |
      | **Offer** | server → client | server → offered IP or broadcast | contains yiaddr + options |
      | **Request** | client → all | 0.0.0.0 → 255.255.255.255 | broadcast: accepts one offer, declines others |
      | **Acknowledge** | server → client | server → client/broadcast | lease confirmed |
      Other messages: **NAK** (request refused), **Decline** (client found the address in use), **Release**, **Inform**.
      Lease renewal: at **T1 = 50 %** of the lease the client unicasts a Request to its server; at **T2 = 87.5 %** it broadcasts to any server (rebinding).

      ### Common options
      Option 1 subnet mask, **3 router (default gateway)**, **6 DNS servers**, 15 domain name, 51 lease time, 66/150 TFTP server (IP phones), 43 vendor-specific (WLC addresses for APs), 82 relay agent information.

      ### Relay agent
      Routers do **not** forward broadcasts. A **relay agent** on the client's gateway interface («ip helper-address») receives the broadcast, sets **giaddr** = its interface IP, and **unicasts** it to the server. The server picks the pool matching giaddr and replies to the relay, which delivers to the client. «ip helper-address» also forwards some other UDP broadcasts by default (TFTP, DNS, TACACS, NetBIOS, time) — DHCP is the important one.

      ### IOS DHCP server configuration
      ~~~ios
      R1(config)# ip dhcp excluded-address 192.168.10.1 192.168.10.20   ! never offer these
      R1(config)# ip dhcp pool VLAN10
      R1(dhcp-config)# network 192.168.10.0 255.255.255.0               ! or /24
      R1(dhcp-config)# default-router 192.168.10.1
      R1(dhcp-config)# dns-server 10.99.0.53 8.8.8.8
      R1(dhcp-config)# domain-name corp.local
      R1(dhcp-config)# lease 2 12                                       ! 2 days 12 hours (default 1 day)
      R1(dhcp-config)# option 150 ip 10.99.0.15                          ! TFTP for IP phones
      ~~~
      ### Relay
      ~~~ios
      R1(config)# interface g0/0.10
      R1(config-subif)# ip helper-address 10.99.0.10
      ~~~
      ### DHCP client on IOS
      ~~~ios
      R1(config)# interface g0/1
      R1(config-if)# ip address dhcp
      R1(config-if)# no shutdown
      ~~~
      The router installs a default route learned from the DHCP router option (AD 254).
    `,
    visual: { sim: 'dhcp-dns', caption: 'Compare DORA with the router as server and with a relay agent forwarding to a remote server (watch giaddr).' },
    realWorld: `
      Enterprises centralise DHCP on Windows Server, Infoblox or ISE-integrated servers in the data centre; every user VLAN SVI or router sub-interface has an «ip helper-address» (usually two, for redundancy). Small branches may run the IOS DHCP server on the branch router. DHCP snooping on access switches blocks rogue DHCP servers (Domain 4.7).
    `,
    packet: `
      The Discover is an Ethernet broadcast (FFFF.FFFF.FFFF) and an IP limited broadcast (255.255.255.255) — it reaches every host in the VLAN but stops at the router. With a relay, the router rewrites it as a unicast from its interface IP to the server, adding giaddr. Without the relay, a client in a VLAN with no local server never gets an Offer and falls back to **APIPA 169.254.x.x** after its retries.
    `,
    config: `
      Full example: R1 is the server for VLAN 10 and a relay for VLAN 20 (central server 10.99.0.10):
      ~~~ios
      ip dhcp excluded-address 192.168.10.1 192.168.10.10
      ip dhcp pool VLAN10
       network 192.168.10.0 255.255.255.0
       default-router 192.168.10.1
       dns-server 10.99.0.53
      !
      interface GigabitEthernet0/0.10
       encapsulation dot1Q 10
       ip address 192.168.10.1 255.255.255.0
      interface GigabitEthernet0/0.20
       encapsulation dot1Q 20
       ip address 192.168.20.1 255.255.255.0
       ip helper-address 10.99.0.10
      ~~~
      Undo: «no ip dhcp pool VLAN10», «no ip helper-address 10.99.0.10».
    `,
    verify: `
      ~~~ios
      R1# show ip dhcp binding
      IP address      Client-ID/Hardware address  Lease expiration      Type       State
      192.168.10.11   0100.5079.6642.42           Dec 13 2026 10:15 PM  Automatic  Active
      R1# show ip dhcp pool                ! utilisation, addresses leased
      R1# show ip dhcp conflict            ! addresses found in use (ping/gratuitous ARP)
      R1# show ip dhcp server statistics
      R1# show ip interface g0/0.20 | include Helper
        Helper address is 10.99.0.10
      R1# debug ip dhcp server events       ! (lab only)
      ~~~
    `,
    troubleshoot: `
      | Symptom | Check |
      |---|---|
      | All clients in one VLAN get APIPA | Relay missing/wrong on that SVI/sub-interface; server unreachable; no pool for that subnet; trunk not carrying VLAN |
      | Some clients get APIPA | **Pool exhausted** («show ip dhcp pool»), conflicts |
      | Clients get address but no Internet | Wrong «default-router» option or DNS option |
      | Clients get addresses from the wrong subnet | Rogue DHCP server (enable DHCP snooping) or pool/giaddr mismatch |
      | Address conflicts | Static devices inside the pool — add «ip dhcp excluded-address» |
      | Relay configured but still failing | Server has no route back to the giaddr subnet; ACL blocking UDP 67/68; DHCP snooping dropping Option 82 packets |
    `,
    traps: [
      'Discover and **Request** are **broadcasts**; client port **68**, server port **67**.',
      '«ip helper-address» goes on the interface that **receives the client broadcasts** (the client\'s gateway), pointing to the server.',
      'Exclusions are configured **globally**, not inside the pool.',
      'The server chooses the pool using **giaddr** for relayed requests.',
      'IOS DHCP client default route has **AD 254**.',
    ],
    quiz: [
      q('dd1', '1.7', 'Which DHCP message is sent by the client to accept an offer?', [['Discover', 'Discover finds servers.'], ['Request', 'Correct — still broadcast.'], ['Acknowledge', 'Sent by the server.'], ['Inform', 'Used by clients that already have an address to get options.']], 1),
      q('dd2', '1.7', 'Clients in VLAN 30 receive 169.254.x.x addresses. The DHCP server is 10.1.1.5 in another subnet. Which configuration fixes it?', [['ip helper-address 10.1.1.5 on the VLAN 30 gateway interface', 'Relays the broadcasts as unicast to the server.'], ['ip helper-address 10.1.1.5 on the server-facing interface', 'The relay must be where client broadcasts arrive.'], ['ip dhcp relay on the server', 'Not an IOS command for this.'], ['ip default-gateway 10.1.1.5', 'Irrelevant.']], 0),
      q('dd3', '1.7', 'Where does an IOS DHCP server look to choose the pool for a relayed request?', [['The client MAC address', 'Used for bindings, not pool selection.'], ['The giaddr field', 'The relay\'s interface address identifies the client subnet.'], ['The source port', 'Always 67 for relays.'], ['The option 82 circuit ID only', 'Option 82 can be used for policies, but pool selection is by giaddr.']], 1),
      q('dd4', '1.7', 'Some users in a VLAN obtain addresses while newer users receive APIPA. Others are fine. What is the most likely cause?', [['Missing helper address', 'Then nobody would get an address.'], ['Pool exhausted', 'Existing leases work; new clients get nothing.'], ['Wrong default-router option', 'Clients would still get addresses.'], ['Duplex mismatch', 'Unrelated to DHCP selectively failing for new users.']], 1),
    ],
    drag: [order('ddd1', '1.7', 'Put the DHCP exchange in order.', ['DHCPDISCOVER (broadcast)', 'DHCPOFFER', 'DHCPREQUEST (broadcast)', 'DHCPACK'], 'DORA.')],
    lab: { task: 'In the Terminal Lab "DHCP server and relay" challenge, create a pool for 192.168.10.0/24 excluding .1–.10 with gateway and DNS, and configure a relay on G0/1 to 10.99.0.10. Verify with show ip dhcp binding.', solution: '~~~ios\nconfigure terminal\nip dhcp excluded-address 192.168.10.1 192.168.10.10\nip dhcp pool LAN10\n network 192.168.10.0 255.255.255.0\n default-router 192.168.10.1\n dns-server 10.99.0.53\n exit\ninterface g0/1\n ip helper-address 10.99.0.10\nend\nshow ip dhcp binding\n~~~', link: { label: 'Open the Terminal Lab', to: '#terminal-dhcp' } },
    summary: ['DORA: Discover (bcast) → Offer → Request (bcast) → Ack; UDP 68/67.', 'IOS server: excluded-address (global), pool with network, default-router, dns-server.', 'Relay: ip helper-address on the client-facing interface; server uses giaddr.', 'IOS client: ip address dhcp (default route AD 254).', 'APIPA = no offer; partial failures = pool exhausted.'],
    cards: [['DHCP ports', 'Server UDP 67, client UDP 68.'], ['Where to configure ip helper-address', 'On the interface receiving client broadcasts (their gateway).'], ['Option 3 / option 6', 'Default router / DNS servers.'], ['Renewal timers', 'T1 = 50 %, T2 = 87.5 % of the lease.']],
    refs: [rfc(2131, 'Dynamic Host Configuration Protocol'), rfc(2132, 'DHCP Options'), rfc(3046, 'DHCP Relay Agent Information Option (82)'), BLUEPRINT],
  },
];
