// ---------- Shared content types ----------

export type DomainId = 'F' | 'S' | '1' | '2' | '3' | '4' | '5';

/** exam = an official v2.0 objective; supporting = prerequisite knowledge needed for objectives;
 *  supplementary = useful but outside the official blueprint wording. */
export type Scope = 'exam' | 'supporting' | 'supplementary';

export interface QOption { t: string; why: string }

export interface MCQ {
  id: string;
  q: string;
  options: QOption[];
  correct: number;
  /** blueprint objective or topic tag, e.g. "2.5" or "F" */
  obj: string;
  /** optional scenario / exhibit (markdown) shown above the question */
  exhibit?: string;
}

export interface OrderTask {
  id: string;
  kind: 'order';
  prompt: string;
  /** items in the CORRECT order; UI shuffles them */
  items: string[];
  explain: string;
  obj: string;
}

export interface MatchTask {
  id: string;
  kind: 'match';
  prompt: string;
  pairs: [string, string][];
  explain: string;
  obj: string;
}

export type DragTask = OrderTask | MatchTask;

export interface Lesson {
  id: string;
  domain: DomainId;
  title: string;
  /** official blueprint objectives this lesson teaches */
  objectives: string[];
  scope: Scope;
  minutes: number;
  learn: string[];
  intuition: string;
  technical: string;
  visual: { sim?: string; widget?: string; topo?: StaticTopo; md?: string; caption?: string };
  realWorld: string;
  packet: string;
  config: string;
  verify: string;
  troubleshoot: string;
  traps: string[];
  quiz: MCQ[];
  drag?: DragTask[];
  lab: { task: string; solution: string; link?: { label: string; to: string } };
  summary: string[];
  cards: [string, string][];
  refs: string[];
}

// ---------- Simulation types ----------

export type NodeKind = 'pc' | 'switch' | 'l3switch' | 'router' | 'server' | 'cloud' | 'ap' | 'wlc' | 'phone' | 'firewall';

export interface SimNode {
  id: string;
  label: string;
  kind: NodeKind;
  x: number;
  y: number;
  sub?: string; // small text under label (IP etc.)
  info?: Record<string, string>;
}

export type LinkStyle = 'normal' | 'trunk' | 'blocked' | 'down' | 'active' | 'wan';

export interface SimLink {
  id: string;
  a: string;
  b: string;
  label?: string;
  aPort?: string;
  bPort?: string;
  style?: LinkStyle;
  /** number of parallel physical links (EtherChannel) */
  lanes?: number;
}

export type PacketKind = 'frame' | 'packet' | 'broadcast' | 'control' | 'tagged' | 'error' | 'reply';

export interface SimPacket {
  kind: PacketKind;
  label: string;
  fields: [string, string][];
  /** field names that changed at this hop */
  changed?: string[];
}

export interface SimMove {
  from: string;
  to: string;
  packet: SimPacket;
  lane?: number;
  /** packet is dropped on arrival */
  drop?: boolean;
}

export interface SimTable {
  title: string;
  cols: string[];
  rows: string[][];
  hl?: number[]; // highlighted row indexes
}

export interface SimStep {
  title: string;
  text: string;
  moves?: SimMove[];
  active?: string[];
  tables?: SimTable[];
  links?: Record<string, LinkStyle>;
  /** node badges e.g. { SW1: 'ROOT' } */
  badges?: Record<string, string>;
  /** ports roles drawn near link ends: key `${linkId}:${nodeId}` */
  ports?: Record<string, string>;
  down?: string[];
  /** per-lane styles for bundled links: { L1: { 2: 'down' } } */
  lanes?: Record<string, Record<number, LinkStyle>>;
}

export interface SimVariant { id: string; label: string; steps: SimStep[] }

export interface Sim {
  id: string;
  title: string;
  blurb: string;
  objectives: string[];
  lesson?: string;
  w: number;
  h: number;
  nodes: SimNode[];
  links: SimLink[];
  variants: SimVariant[];
}

export interface StaticTopo { w: number; h: number; nodes: SimNode[]; links: SimLink[] }

// ---------- Troubleshooting labs ----------

export interface TroubleLab {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  objectives: string[];
  topo: StaticTopo;
  symptoms: string;
  /** device id -> command -> output */
  outputs: Record<string, Record<string, string>>;
  causes: { t: string; why: string }[];
  correct: number;
  solution: string;
  fix: string;
  why: string;
  hints: string[];
}
