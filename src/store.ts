import { useSyncExternalStore } from 'react';

// Local persistence for progress. All storage access is guarded: some browsers/contexts throw.
const KEY = 'ccna-v2-course-state';

export interface QuizStat { right: number; total: number }
export interface ExamRecord { date: string; score: number; total: number; byDomain: Record<string, QuizStat> }

export interface State {
  completed: Record<string, true>;
  bookmarks: Record<string, true>;
  notes: Record<string, string>;
  /** per objective/topic tag */
  stats: Record<string, QuizStat>;
  /** missed question ids for the revision queue */
  missed: Record<string, true>;
  labsSolved: Record<string, true>;
  simsSeen: Record<string, true>;
  challengesDone: Record<string, true>;
  cardsKnown: Record<string, true>;
  exams: ExamRecord[];
  theme: 'dark' | 'light';
  lastLesson?: string;
}

const initial: State = {
  completed: {}, bookmarks: {}, notes: {}, stats: {}, missed: {}, labsSolved: {}, simsSeen: {},
  challengesDone: {}, cardsKnown: {}, exams: [], theme: 'dark',
};

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...initial, ...JSON.parse(raw) };
  } catch { /* storage unavailable */ }
  return { ...initial };
}

let state: State = load();
const listeners = new Set<() => void>();

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

export function update(fn: (s: State) => State) {
  state = fn(state);
  save();
  listeners.forEach((l) => l());
}

export function getState() { return state; }

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => sel(state),
    () => sel(state),
  );
}

export function toggle<K extends 'completed' | 'bookmarks' | 'labsSolved' | 'simsSeen' | 'challengesDone' | 'cardsKnown' | 'missed'>(
  key: K, id: string, on?: boolean,
) {
  update((s) => {
    const m = { ...(s[key] as Record<string, true>) };
    const want = on ?? !m[id];
    if (want) m[id] = true; else delete m[id];
    return { ...s, [key]: m };
  });
}

export function recordAnswer(qid: string, tag: string, right: boolean) {
  update((s) => {
    const st = { ...s.stats };
    const cur = st[tag] ?? { right: 0, total: 0 };
    st[tag] = { right: cur.right + (right ? 1 : 0), total: cur.total + 1 };
    const missed = { ...s.missed };
    if (right) delete missed[qid]; else missed[qid] = true;
    return { ...s, stats: st, missed };
  });
}

export function resetAll() {
  state = { ...initial, theme: state.theme };
  save();
  listeners.forEach((l) => l());
}
