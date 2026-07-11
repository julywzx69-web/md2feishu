// src/card-builder.js
// Block AST → Feishu card 2.0 JSON.

import { convertInline } from './inline.js';

const HEADER_TEMPLATES = new Set([
  'blue', 'wathet', 'turquoise', 'green',
  'yellow', 'orange', 'red', 'carmine',
  'violet', 'purple', 'indigo', 'grey',
  'default', 'none',
]);

export function buildCard(blocks, options = {}) {
  const {
    title,
    headerTemplate = 'blue',
    wideScreenMode = true,
    enableForward = true,
    pageSize = 10,
  } = options;

  const card = {
    config: {
      wide_screen_mode: wideScreenMode,
      enable_forward: enableForward,
    },
    elements: [],
  };

  const tpl = HEADER_TEMPLATES.has(headerTemplate) ? headerTemplate : 'blue';
  if (title) {
    card.header = {
      template: tpl,
      title: { tag: 'plain_text', content: String(title) },
    };
  }

  for (const block of blocks) {
    const el = blockToElement(block, { pageSize });
    if (el) card.elements.push(el);
  }

  return card;
}

function blockToElement(block, opts) {
  switch (block.type) {
    case 'heading': {
      const level = Math.min(Math.max(block.level, 1), 6);
      return {
        tag: 'markdown',
        content: `<h${level}>${convertInline(block.text)}</h${level}>`,
      };
    }
    case 'paragraph': {
      return {
        tag: 'markdown',
        content: convertInline(block.text),
      };
    }
    case 'code': {
      const langAttr = block.lang ? ` lang="${escapeAttr(block.lang)}"` : '';
      return {
        tag: 'markdown',
        content: `<code${langAttr}>${escapeHtmlBlock(block.content)}</code>`,
      };
    }
    case 'ul': {
      const li = block.items.map(it => `<li>${convertInline(it)}</li>`).join('');
      return { tag: 'markdown', content: `<ul>${li}</ul>` };
    }
    case 'ol': {
      const li = block.items.map(it => `<li>${convertInline(it)}</li>`).join('');
      return { tag: 'markdown', content: `<ol>${li}</ol>` };
    }
    case 'quote': {
      return {
        tag: 'markdown',
        content: `<quote>${convertInline(block.content)}</quote>`,
      };
    }
    case 'hr': {
      return { tag: 'hr' };
    }
    case 'table': {
      return buildTableElement(block, opts);
    }
    default:
      return null;
  }
}

function buildTableElement(block, opts) {
  // If there's no explicit header row, treat first body row as header.
  let headers = block.header;
  let bodyRows = block.rows;
  if (!headers && bodyRows.length > 0) {
    headers = bodyRows[0];
    bodyRows = bodyRows.slice(1);
  }
  if (!headers || headers.length === 0) {
    return null;
  }

  const colCount = headers.length;
  const columns = headers.map((h, i) => ({
    tag: 'column',
    name: `c${i}`,
    display_name: h || `列 ${i + 1}`,
    width: 'auto',
    data_type: 'text',
    horizontal_align: 'left',
    vertical_align: 'center',
  }));

  const rows = bodyRows.map(row => {
    const obj = {};
    for (let i = 0; i < colCount; i++) {
      const cell = row[i] ?? '';
      obj[`c${i}`] = cell === ''
        ? { tag: 'plain_text', content: '' }
        : { tag: 'markdown', content: convertInline(cell) };
    }
    return obj;
  });

  const element = {
    tag: 'table',
    page_size: clampInt(opts.pageSize ?? 10, 1, 50),
    row_height: 'low',
    header_style: {
      text_align: 'left',
      background_style: 'grey',
      text_size: 'normal',
      bold: true,
      lines: 1,
    },
    columns,
    rows,
  };

  if (bodyRows.length > element.page_size) {
    element.overflow_markdown = {
      tag: 'markdown',
      content: overflowMarkdown(headers, bodyRows),
    };
  }

  return element;
}

function overflowMarkdown(headers, rows) {
  const sep = headers.map(() => '---');
  const lines = [];
  lines.push('| ' + headers.join(' | ') + ' |');
  lines.push('| ' + sep.join(' | ') + ' |');
  for (const r of rows) {
    lines.push('| ' + r.map(c => (c ?? '').replace(/\|/g, '\\|')).join(' | ') + ' |');
  }
  return lines.join('\n');
}

function clampInt(n, min, max) {
  const v = Number.isFinite(n) ? Math.trunc(n) : min;
  return Math.min(max, Math.max(min, v));
}

function escapeHtmlBlock(s) {
  return escapeHtml(s).replace(/\n/g, '<br/>');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, '&quot;');
}