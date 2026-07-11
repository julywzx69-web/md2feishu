// src/index.js — programmatic barrel export.
export { parseMarkdown } from './parser.js';
export { buildCard } from './card-builder.js';
export { convertInline, escapeHtml, escapeAttr } from './inline.js';
export { FeishuAPI } from './api.js';