import type { DragTask, MCQ } from '../../types';

export const BLUEPRINT = '[Cisco CCNA 200-301 v2.0 exam topics (PDF)](https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf)';
export const CCNA_PAGE = '[Cisco CCNA certification page](https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccna/index.html)';
export const rfc = (n: number, t: string) => `[RFC ${n} — ${t}](https://www.rfc-editor.org/rfc/rfc${n})`;

/** q(id, objective, question, [[option, why], ...], correctIndex, exhibit?) */
export function q(id: string, obj: string, question: string, opts: [string, string][], correct: number, exhibit?: string): MCQ {
  return { id, obj, q: question, options: opts.map(([t, why]) => ({ t, why })), correct, exhibit };
}

export const order = (id: string, obj: string, prompt: string, items: string[], explain: string): DragTask => ({ id, kind: 'order', obj, prompt, items, explain });
export const match = (id: string, obj: string, prompt: string, pairs: [string, string][], explain: string): DragTask => ({ id, kind: 'match', obj, prompt, pairs, explain });
