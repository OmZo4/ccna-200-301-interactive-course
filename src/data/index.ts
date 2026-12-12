import type { DragTask, MCQ } from '../types';
import { LESSONS } from './lessons';
import { EXAM_EXTRA } from './examExtra';
import { GLOSSARY } from './glossary';

export * from './lessons';
export { SIMS, simById } from './sims';
export { LABS, labById } from './labs';
export { CHALLENGES, FREEPLAY, challengeById } from './challenges';
export { GLOSSARY } from './glossary';
export { COVERAGE, SUPPORTING } from './coverage';

/** question id -> lesson id */
export const Q_LESSON: Record<string, string> = {};
for (const l of LESSONS) for (const q of l.quiz) Q_LESSON[q.id] = l.id;

export const ALL_QUESTIONS: MCQ[] = [...LESSONS.flatMap((l) => l.quiz), ...EXAM_EXTRA];
export const ALL_DRAG: (DragTask & { lesson: string })[] = LESSONS.flatMap((l) => (l.drag ?? []).map((d) => ({ ...d, lesson: l.id })));

/** exam domain of a question: '1'..'5' */
export function qDomain(q: { id: string; obj: string }): string {
  const c = q.obj[0];
  if (c === 'S') return '1';
  if (c === 'F') {
    const l = Q_LESSON[q.id];
    const les = LESSONS.find((x) => x.id === l);
    if (les && /^[1-5]$/.test(les.domain)) return les.domain;
    return l === 'f-encap' || l === 'f-ios' ? '2' : '1';
  }
  return /^[1-5]$/.test(c) ? c : '1';
}

/** lessons to revise for an objective / tag */
export function lessonsForTag(tag: string): string[] {
  if (tag === 'F' || tag === 'S') return LESSONS.filter((l) => l.domain === tag).map((l) => l.id);
  return LESSONS.filter((l) => l.objectives.some((o) => o === tag || o.startsWith(tag + '.') || tag.startsWith(o + '.'))).map((l) => l.id);
}

export const FLASHCARDS: { front: string; back: string; lesson: string; domain: string; id: string }[] = [
  ...LESSONS.flatMap((l) => l.cards.map(([f, b], i) => ({ front: f, back: b, lesson: l.id, domain: l.domain, id: `${l.id}-${i}` }))),
  ...GLOSSARY.map(([t, d, l], i) => ({ front: t, back: d, lesson: l, domain: LESSONS.find((x) => x.id === l)?.domain ?? 'F', id: `g-${i}` })),
];
