export function parseList(s: string): number[] | null {
  if (s === 'ALL') return Array.from({ length: 4094 }, (_, k) => k + 1);
  if (s === 'none') return [];
  const out: number[] = [];
  for (const p of s.split(',')) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(p.trim());
    if (!m) return null;
    for (let v = +m[1]; v <= +(m[2] ?? m[1]); v++) out.push(v);
  }
  return out;
}
