// IPv4 helper maths used by the subnet tools and the IOS simulator.

export function isIp(s: string): boolean {
  const p = s.split('.');
  return p.length === 4 && p.every((x) => /^\d{1,3}$/.test(x) && +x <= 255);
}

export function ipToInt(s: string): number {
  return s.split('.').reduce((a, o) => ((a << 8) >>> 0) + +o, 0) >>> 0;
}

export function intToIp(n: number): string {
  return [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
}

export function lenToMask(len: number): number {
  return len === 0 ? 0 : (0xffffffff << (32 - len)) >>> 0;
}

export function maskToLen(mask: number): number | null {
  let len = 0;
  let seenZero = false;
  for (let i = 31; i >= 0; i--) {
    const bit = (mask >>> i) & 1;
    if (bit && seenZero) return null; // non-contiguous
    if (bit) len++; else seenZero = true;
  }
  return len;
}

export function isMask(s: string): boolean {
  return isIp(s) && maskToLen(ipToInt(s)) !== null;
}

export function wildcardOf(maskLen: number): string {
  return intToIp(~lenToMask(maskLen) >>> 0);
}

export function networkOf(ip: string, len: number): string {
  return intToIp((ipToInt(ip) & lenToMask(len)) >>> 0);
}

export function inSubnet(ip: string, net: string, len: number): boolean {
  return ((ipToInt(ip) & lenToMask(len)) >>> 0) === ((ipToInt(net) & lenToMask(len)) >>> 0);
}

export function toBin(n: number, bits = 8): string {
  return n.toString(2).padStart(bits, '0');
}

export function ipToBin(ip: string): string {
  return ip.split('.').map((o) => toBin(+o)).join('.');
}

export interface SubnetInfo {
  ip: string; len: number; mask: string; wildcard: string; network: string; broadcast: string;
  first: string; last: string; hosts: number; total: number; cls: string; priv: string;
}

export function classOf(ip: string): string {
  const f = +ip.split('.')[0];
  if (f < 128) return 'A';
  if (f < 192) return 'B';
  if (f < 224) return 'C';
  if (f < 240) return 'D (multicast)';
  return 'E (experimental)';
}

export function privacyOf(ip: string): string {
  const n = ipToInt(ip);
  const r = (a: string, l: number) => inSubnet(ip, a, l);
  if (r('10.0.0.0', 8) || r('172.16.0.0', 12) || r('192.168.0.0', 16)) return 'Private (RFC 1918)';
  if (r('127.0.0.0', 8)) return 'Loopback';
  if (r('169.254.0.0', 16)) return 'Link-local / APIPA';
  if (r('100.64.0.0', 10)) return 'Shared address space (CGNAT, RFC 6598)';
  if (n >= ipToInt('224.0.0.0')) return 'Multicast / reserved';
  return 'Public';
}

export function subnet(ip: string, len: number): SubnetInfo {
  const m = lenToMask(len);
  const net = (ipToInt(ip) & m) >>> 0;
  const bc = (net | (~m >>> 0)) >>> 0;
  const total = 2 ** (32 - len);
  let hosts = total - 2;
  let first = net + 1, last = bc - 1;
  if (len === 31) { hosts = 2; first = net; last = bc; }
  if (len === 32) { hosts = 1; first = net; last = net; }
  return {
    ip, len, mask: intToIp(m), wildcard: intToIp(~m >>> 0), network: intToIp(net), broadcast: intToIp(bc),
    first: intToIp(first), last: intToIp(last), hosts, total, cls: classOf(ip), priv: privacyOf(ip),
  };
}

export function classfulLen(ip: string): number {
  const f = +ip.split('.')[0];
  return f < 128 ? 8 : f < 192 ? 16 : 24;
}
