#!/usr/bin/env node
// bin/md2feishu.mjs — CLI entry point.

import fs from 'node:fs/promises';
import process from 'node:process';
import { parseArgs } from 'node:util';

import { parseMarkdown } from '../src/parser.js';
import { buildCard } from '../src/card-builder.js';
import { FeishuAPI } from '../src/api.js';

const HELP = `md2feishu — Markdown → Feishu (Lark) interactive card

Usage:
  md2feishu <file.md> [options]

Options:
  -t, --title <text>            Card header title
      --template <color>         Header color: blue|green|red|yellow|grey|... (default blue)
      --page-size <n>            Table page size, 1-50 (default 10)
  -r, --receive <id>            Receiver ID
      --receive-id-type <type>  open_id | union_id | user_id | email | chat_id (default open_id)
      --app-id <id>             Feishu app ID (or env FEISHU_APP_ID)
      --app-secret <secret>     Feishu app secret (or env FEISHU_APP_SECRET)
      --base-url <url>          API base (default https://open.feishu.cn)
      --uuid <key>              Idempotency key (max 50 chars)
  -o, --out-file <path>         Write card JSON to file (default stdout)
  -s, --send                    Also send via im/v1/messages
  -h, --help                    Show this help

Env:
  FEISHU_APP_ID, FEISHU_APP_SECRET,
  FEISHU_RECEIVE_ID, FEISHU_RECEIVE_ID_TYPE,
  FEISHU_BASE_URL, DEBUG

Examples:
  md2feishu notes.md -o card.json
  md2feishu notes.md --send -t "Daily Report"
  md2feishu notes.md -s -r ou_xxx --receive-id-type open_id --title "Daily"
`;

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      title: { type: 'string', short: 't' },
      template: { type: 'string' },
      'page-size': { type: 'string' },
      receive: { type: 'string', short: 'r' },
      'receive-id-type': { type: 'string' },
      'app-id': { type: 'string' },
      'app-secret': { type: 'string' },
      'base-url': { type: 'string' },
      uuid: { type: 'string' },
      'out-file': { type: 'string', short: 'o' },
      send: { type: 'boolean', short: 's', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    allowPositionals: true,
  });

  if (values.help) {
    process.stdout.write(HELP);
    return;
  }
  if (positionals.length === 0) {
    process.stderr.write('Error: no input file\n\n' + HELP);
    process.exit(2);
  }

  const file = positionals[0];
  const md = await fs.readFile(file, 'utf8');
  const blocks = parseMarkdown(md);

  const card = buildCard(blocks, {
    title: values.title,
    headerTemplate: values.template,
    pageSize: values['page-size'] ? Number(values['page-size']) : undefined,
  });

  const out = JSON.stringify(card, null, 2);

  if (values['out-file']) {
    await fs.writeFile(values['out-file'], out, 'utf8');
    process.stderr.write(`✓ Wrote card JSON to ${values['out-file']}\n`);
  } else {
    process.stdout.write(out + '\n');
  }

  if (values.send) {
    const appId = values['app-id'] || process.env.FEISHU_APP_ID;
    const appSecret = values['app-secret'] || process.env.FEISHU_APP_SECRET;
    const receiveId = values.receive || process.env.FEISHU_RECEIVE_ID;
    const receiveIdType =
      values['receive-id-type'] || process.env.FEISHU_RECEIVE_ID_TYPE || 'open_id';
    const baseURL = values['base-url'] || process.env.FEISHU_BASE_URL;

    if (!appId || !appSecret) {
      fail('missing --app-id / --app-secret (or FEISHU_APP_ID / FEISHU_APP_SECRET)');
    }
    if (!receiveId) {
      fail('missing --receive (or FEISHU_RECEIVE_ID)');
    }

    const api = new FeishuAPI({ appId, appSecret, baseURL });
    const result = await api.sendMessage({
      receiveId,
      receiveIdType,
      msgType: 'interactive',
      content: card,
      uuid: values.uuid,
    });
    process.stderr.write(
      `✓ Sent: message_id=${result.message_id} chat_id=${result.chat_id}\n`,
    );
  }
}

function fail(msg) {
  process.stderr.write(`Error: ${msg}\n`);
  process.exit(2);
}

main().catch(err => {
  process.stderr.write(`Error: ${err.message}\n`);
  if (process.env.DEBUG) process.stderr.write((err.stack || '') + '\n');
  process.exit(1);
});