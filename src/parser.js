// src/parser.js
// Block-level Markdown parser. Output: array of block objects.
//   {type:'heading', level, text}
//   {type:'paragraph', text}
//   {type:'code', lang, content}
//   {type:'ul', items:[string]}    / {type:'ol', items:[string]}
//   {type:'quote', content}
//   {type:'hr'}
//   {type:'table', header:[string]|null, rows:[[string]]}

export function parseMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') { i++; continue; }

    // Fenced code block
    if (/^```/.test(line)) {
      const lang = line.replace(/^```/, '').trim();
      const code = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing fence
      blocks.push({ type: 'code', lang, content: code.join('\n') });
      continue;
    }

    // Heading
    const h = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (h) {
      blocks.push({ type: 'heading', level: h[1].length, text: h[2] });
      i++;
      continue;
    }

    // HR
    if (/^[-*_]{3,}\s*$/.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Table (require | and a separator on next line)
    if (looksLikeTableStart(lines, i)) {
      const t = parseTable(lines, i);
      blocks.push(t.block);
      i = t.nextIndex;
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const l = parseList(lines, i, false);
      blocks.push(l.block);
      i = l.nextIndex;
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const l = parseList(lines, i, true);
      blocks.push(l.block);
      i = l.nextIndex;
      continue;
    }

    // Blockquote
    if (/^\s*>/.test(line)) {
      const q = parseQuote(lines, i);
      blocks.push(q.block);
      i = q.nextIndex;
      continue;
    }

    // Paragraph
    const p = parseParagraph(lines, i);
    blocks.push(p.block);
    i = p.nextIndex;
  }

  return blocks;
}

function isBlockStart(line) {
  return /^(#{1,6}\s|```|>\s|[-*+]\s|\d+\.\s|[-*_]{3,}\s*$|\|)/.test(line);
}

function looksLikeTableStart(lines, i) {
  if (i + 1 >= lines.length) return false;
  const a = lines[i].trim();
  const b = lines[i + 1].trim();
  if (!a.includes('|') || !isTableSeparator(b)) return false;
  // Header row must split into >=2 cells
  return parseTableRow(a).length >= 2;
}

function isTableSeparator(line) {
  const t = line.trim();
  if (!t.includes('-')) return false;
  // Strip optional surrounding pipes, then split on |
  let body = t.replace(/^\|/, '').replace(/\|$/, '');
  const cells = body.split('|').map(c => c.trim());
  if (cells.length < 2) return false;
  return cells.every(c => /^:?-{2,}:?$/.test(c));
}

function parseTable(lines, start) {
  const header = parseTableRow(lines[start]);
  let i = start + 2; // skip header + separator
  const rows = [];
  while (i < lines.length) {
    const t = lines[i].trim();
    if (!t.includes('|')) break;
    const cells = parseTableRow(lines[i]);
    if (cells.length < 2) break;
    rows.push(cells);
    i++;
  }
  return { block: { type: 'table', header, rows }, nextIndex: i };
}

function parseTableRow(line) {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split('|').map(c => c.trim().replace(/\\\|/g, '|'));
}

function parseList(lines, start, ordered) {
  const re = ordered ? /^\s*(\d+)\.\s+(.*)$/ : /^\s*[-*+]\s+(.*)$/;
  const items = [];
  let i = start;
  while (i < lines.length) {
    const m = lines[i].match(re);
    if (!m) break;
    let item = ordered ? m[2] : m[1];
    i++;
    // Continuation lines (indented or just non-empty non-block)
    while (i < lines.length && lines[i].trim() !== '' && !re.test(lines[i]) && !isBlockStart(lines[i])) {
      item += '\n' + lines[i].trim();
      i++;
    }
    items.push(item);
  }
  return { block: { type: ordered ? 'ol' : 'ul', items }, nextIndex: i };
}

function parseQuote(lines, start) {
  const out = [];
  let i = start;
  while (i < lines.length && /^\s*>/.test(lines[i])) {
    out.push(lines[i].replace(/^\s*>\s?/, ''));
    i++;
  }
  return { block: { type: 'quote', content: out.join('\n') }, nextIndex: i };
}

function parseParagraph(lines, start) {
  const out = [];
  let i = start;
  while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i])) {
    out.push(lines[i]);
    i++;
  }
  return { block: { type: 'paragraph', text: out.join('\n') }, nextIndex: i };
}