// src/inline.js
// Inline Markdown → Feishu card <tag> markup.
// Feishu markdown element supports: <b>, <i>, <u>, <s>, <code>, <a>, <text>, <at>, <br/>.

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, '&quot;');
}

/**
 * Convert a markdown inline string to Feishu card-tag markup.
 * Supports: **bold**, *italic*, _italic_, ~~strike~~, `code`, [text](url), ![alt](url).
 * Newlines within input become <br/>.
 */
export function convertInline(text) {
  const tokens = [];
  let i = 0;
  let buf = '';

  const flush = () => {
    if (buf) { tokens.push({ type: 'text', value: buf }); buf = ''; }
  };

  while (i < text.length) {
    const ch = text[i];

    // Inline code: `code` (single backtick only — nested backticks are rare)
    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i) {
        flush();
        tokens.push({ type: 'code', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Image: ![alt](url)
    if (ch === '!' && text[i + 1] === '[') {
      const close = text.indexOf(']', i + 2);
      if (close > i + 1 && text[close + 1] === '(') {
        const urlEnd = matchParen(text, close + 2);
        if (urlEnd > close + 1) {
          flush();
          tokens.push({
            type: 'image',
            alt: text.slice(i + 2, close),
            url: text.slice(close + 2, urlEnd),
          });
          i = urlEnd + 1;
          continue;
        }
      }
    }

    // Link: [text](url)
    if (ch === '[') {
      const close = text.indexOf(']', i + 1);
      if (close > i && text[close + 1] === '(') {
        const urlEnd = matchParen(text, close + 2);
        if (urlEnd > close + 1) {
          flush();
          tokens.push({
            type: 'link',
            text: text.slice(i + 1, close),
            url: text.slice(close + 2, urlEnd),
          });
          i = urlEnd + 1;
          continue;
        }
      }
    }

    // Bold: **text** or __text__
    if ((ch === '*' && text[i + 1] === '*') || (ch === '_' && text[i + 1] === '_')) {
      const marker = ch + ch;
      const end = text.indexOf(marker, i + 2);
      if (end > i + 1) {
        flush();
        tokens.push({ type: 'bold', value: text.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    // Strikethrough: ~~text~~
    if (ch === '~' && text[i + 1] === '~') {
      const end = text.indexOf('~~', i + 2);
      if (end > i + 1) {
        flush();
        tokens.push({ type: 'strike', value: text.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    // Italic: *text* or _text_
    if (ch === '*' || ch === '_') {
      const marker = ch;
      const end = text.indexOf(marker, i + 1);
      if (end > i) {
        if (isItalicBoundary(text, i, end)) {
          flush();
          tokens.push({ type: 'italic', value: text.slice(i + 1, end) });
          i = end + 1;
          continue;
        }
      }
    }

    buf += ch;
    i++;
  }

  flush();
  return tokens.map(renderToken).join('');
}

// Find matching ')' for a URL starting at `start`, respecting depth so
// URLs like https://x.test/a(b)c are tolerated.
function matchParen(text, start) {
  let depth = 1;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (c === '(') depth++;
    else if (c === ')') {
      depth--;
      if (depth === 0) return k;
    }
  }
  return -1;
}

function isItalicBoundary(text, openIdx, closeIdx) {
  const before = openIdx > 0 ? text[openIdx - 1] : ' ';
  const after = closeIdx + 1 < text.length ? text[closeIdx + 1] : ' ';
  const isWord = (c) => /[A-Za-z0-9]/.test(c);
  // '*' can wrap anywhere; '_' must respect word boundary (CommonMark-ish).
  if (text[openIdx] === '*') return true;
  return !isWord(before) && !isWord(after);
}

function renderToken(t) {
  switch (t.type) {
    case 'text':
      return escapeHtml(t.value).replace(/\n/g, '<br/>');
    case 'code':
      return `<code>${escapeHtml(t.value)}</code>`;
    case 'link':
      return `<a href="${escapeAttr(t.url)}">${escapeHtml(t.text)}</a>`;
    case 'image':
      return `<img src="${escapeAttr(t.url)}" alt="${escapeAttr(t.alt)}"/>`;
    case 'bold':
      return `<b>${convertInline(t.value)}</b>`;
    case 'italic':
      return `<i>${convertInline(t.value)}</i>`;
    case 'strike':
      return `<s>${convertInline(t.value)}</s>`;
  }
  return escapeHtml(String(t.value ?? ''));
}