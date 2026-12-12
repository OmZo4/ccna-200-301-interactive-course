import React from 'react';
import { BinaryWidget, SubnetCalc, SubnetPractice, VlsmWidget, WildcardWidget } from '../components/Widgets';
import { LESSONS } from '../data';
import { PageHead } from './Practice';

export function SubnettingPage() {
  const ls = LESSONS.filter((l) => l.domain === 'S');
  return (
    <div className="fade-in space-y-4">
      <PageHead kicker="Subnetting masterclass · objective 1.3" title="Subnetting tools and practice">Work through the four masterclass lessons in order, then drill with the unlimited practice generator until you can answer in under 30 seconds.</PageHead>
      <div className="grid sm:grid-cols-4 gap-2">
        {ls.map((l, i) => <a key={l.id} href={`#lesson-${l.id}`} className="card card-hover p-3 text-sm"><div className="label">Part {i + 1}</div><div className="font-medium text-slate-900 dark:text-white">{l.title.replace(/^Subnetting \d — /, '')}</div></a>)}
      </div>
      <SubnetPractice />
      <SubnetCalc />
      <div className="grid lg:grid-cols-2 gap-4"><BinaryWidget /><WildcardWidget /></div>
      <VlsmWidget />
    </div>
  );
}
