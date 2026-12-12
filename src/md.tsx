import React from 'react';

/**
 * Minimal markdown renderer for course content.
 * Blocks: ## / ### headings, paragraphs, - and 1. lists (2-space nesting), ~~~ code fences,
 * | tables |, > callouts ("> [!NOTE] ..." / [!TIP] / [!TRAP] / [!SUPP] / [!WARN]).
 * Inline: **bold**, *italic*, «code», [text](url), internal links [text](#/route).
 */

function inline(text: string, keyBase = ''): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|«[^»]+»|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = keyBase + '-' + i++;
    if (tok.startsWith('**')) out.push(<strong key={k} className="font-semibold text-slate-900 dark:text-white">{inline(tok.slice(2, -2), k)}</strong>);
    else if (tok.startsWith('«')) out.push(<code key={k} className="ic">{tok.slice(1, -1)}</code>);
    else if (tok.startsWith('[')) {
      const mm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok)!;
      const href = mm[2];
      const ext = /^https?:/.test(href);
      out.push(
        <a key={k} href={href} className="lnk" {...(ext ? { target: '_blank', rel: 'noreferrer' } : {})}>{mm[1]}</a>,
      );
    } else out.push(<em key={k}>{inline(tok.slice(1, -1), k)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Inline({ text }: { text: string }) {
  return <>{inline(text)}</>;
}

const calloutStyle: Record<string, { c: string; label: string }> = {
  NOTE: { c: 'border-sky-500/60 bg-sky-500/10', label: 'Note' },
  TIP: { c: 'border-emerald-500/60 bg-emerald-500/10', label: 'Tip' },
  TRAP: { c: 'border-rose-500/60 bg-rose-500/10', label: 'Exam trap' },
  WARN: { c: 'border-amber-500/60 bg-amber-500/10', label: 'Caution' },
  SUPP: { c: 'border-violet-500/60 bg-violet-500/10', label: 'Supplementary (beyond the blueprint)' },
  SIM: { c: 'border-cyan-500/60 bg-cyan-500/10', label: 'Simulator note' },
};

type ListItem = { text: string; children: ListItem[] };

export function Md({ src, className = '' }: { src: string; className?: string }) {
  const lines = src.replace(/\r/g, '').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  // strip common indentation (content is written inside indented template strings)
  const nonEmpty = lines.filter((l) => l.trim());
  const indent = nonEmpty.length ? Math.min(...nonEmpty.map((l) => l.match(/^ */)![0].length)) : 0;
  for (let j = 0; j < lines.length; j++) lines[j] = lines[j].slice(indent);

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    if (line.startsWith('~~~')) {
      const lang = line.slice(3).trim();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('~~~')) buf.push(lines[i++]);
      i++;
      blocks.push(
        <div key={key++} className="codeblock">
          {lang && <div className="codelabel">{lang}</div>}
          <pre><code>{highlightIOS(buf.join('\n'))}</code></pre>
        </div>,
      );
      continue;
    }

    if (/^#{2,4} /.test(line)) {
      const lvl = line.match(/^#+/)![0].length;
      const txt = line.replace(/^#+ /, '');
      const cls = lvl === 2 ? 'h2' : lvl === 3 ? 'h3' : 'h4';
      blocks.push(React.createElement(`h${lvl}`, { key: key++, className: cls }, inline(txt)));
      i++;
      continue;
    }

    if (line.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div key={key++} className="tablewrap">
          <table>
            <thead><tr>{head.map((h, j) => <th key={j}>{inline(h)}</th>)}</tr></thead>
            <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (line.startsWith('>')) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^> ?/, ''));
      let kind = 'NOTE';
      const mm = /^\[!(\w+)\]\s*/.exec(buf[0]);
      if (mm) { kind = mm[1]; buf[0] = buf[0].slice(mm[0].length); }
      const st = calloutStyle[kind] ?? calloutStyle.NOTE;
      blocks.push(
        <div key={key++} className={`callout ${st.c}`}>
          <div className="calloutlabel">{st.label}</div>
          <Md src={buf.join('\n')} />
        </div>,
      );
      continue;
    }

    if (/^(\s*)(- |\d+\. )/.test(line)) {
      const ordered = /^\d+\. /.test(line.trim());
      const root: ListItem[] = [];
      while (i < lines.length && /^(\s*)(- |\d+\. )/.test(lines[i])) {
        const l = lines[i];
        const depth = Math.floor(l.match(/^\s*/)![0].length / 2);
        const text = l.trim().replace(/^(- |\d+\. )/, '');
        let target = root;
        for (let d = 0; d < depth && target.length; d++) target = target[target.length - 1].children;
        target.push({ text, children: [] });
        i++;
        // continuation lines
        while (i < lines.length && lines[i].trim() && !/^(\s*)(- |\d+\. )/.test(lines[i]) && /^\s{2,}/.test(lines[i])) {
          target[target.length - 1].text += ' ' + lines[i].trim();
          i++;
        }
      }
      const render = (items: ListItem[], ord: boolean, d: number): React.ReactNode =>
        React.createElement(
          ord ? 'ol' : 'ul',
          { className: ord ? 'ol' : 'ul', key: 'l' + d + Math.random() },
          items.map((it, j) => (
            <li key={j}>{inline(it.text)}{it.children.length > 0 && render(it.children, false, d + 1)}</li>
          )),
        );
      blocks.push(<React.Fragment key={key++}>{render(root, ordered, 0)}</React.Fragment>);
      continue;
    }

    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,4} |~~~|\||>|\s*- |\s*\d+\. )/.test(lines[i])) buf.push(lines[i++]);
    blocks.push(<p key={key++} className="p">{inline(buf.join(' '))}</p>);
  }
  return <div className={`md ${className}`}>{blocks}</div>;
}

/** Light syntax colouring for IOS CLI / output blocks. */
export function highlightIOS(code: string): React.ReactNode[] {
  return code.split('\n').map((ln, i) => {
    let node: React.ReactNode = ln;
    const prompt = /^([\w.-]+(\([\w-]+\))?[#>])(.*)$/.exec(ln);
    if (prompt) {
      node = (<><span className="text-cyan-400">{prompt[1]}</span><span className="text-slate-100 font-semibold">{prompt[3]}</span></>);
    } else if (/^\s*!/.test(ln)) node = <span className="text-slate-500">{ln}</span>;
    else if (/^\s*(#|\/\/)/.test(ln)) node = <span className="text-slate-500 italic">{ln}</span>;
    else if (/%[A-Z]/.test(ln)) node = <span className="text-amber-300">{ln}</span>;
    return <React.Fragment key={i}>{node}{'\n'}</React.Fragment>;
  });
}
