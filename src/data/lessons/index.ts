import type { DomainId, Lesson } from '../../types';
import { foundations } from './foundations';
import { subnetting } from './subnetting';
import { d1 } from './d1';
import { d1b } from './d1b';
import { d2 } from './d2';
import { d2b } from './d2b';
import { d3 } from './d3';
import { d4 } from './d4';
import { d4b } from './d4b';
import { d5 } from './d5';

export const LESSONS: Lesson[] = [...foundations, ...subnetting, ...d1, ...d1b, ...d2, ...d2b, ...d3, ...d4, ...d4b, ...d5];
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);

export const DOMAINS: { id: DomainId; name: string; short: string; weight?: number; color: string }[] = [
  { id: 'F', name: 'Foundations', short: 'Foundations', color: '#94a3b8' },
  { id: 'S', name: 'Subnetting Masterclass', short: 'Subnetting', color: '#f59e0b' },
  { id: '1', name: 'Network Infrastructure and Connectivity', short: 'D1 Infrastructure', weight: 25, color: '#22d3ee' },
  { id: '2', name: 'Switching and Network Access', short: 'D2 Switching', weight: 25, color: '#a78bfa' },
  { id: '3', name: 'IP Routing', short: 'D3 Routing', weight: 20, color: '#34d399' },
  { id: '4', name: 'Network Services and Security', short: 'D4 Services & Security', weight: 20, color: '#fb7185' },
  { id: '5', name: 'AI, and Network Operations and Management', short: 'D5 AI & Operations', weight: 10, color: '#60a5fa' },
];
export const domainOf = (id: string) => DOMAINS.find((d) => d.id === id)!;
