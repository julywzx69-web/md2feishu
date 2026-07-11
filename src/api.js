// src/api.js
// Feishu (Lark) OpenAPI client.
// - auth/v3/tenant_access_token/internal → fetches and caches token
// - im/v1/messages → send interactive / text / image etc.

const DEFAULT_BASE = 'https://open.feishu.cn';
const TOKEN_PATH = '/open-apis/auth/v3/tenant_access_token/internal';
const MESSAGE_PATH = '/open-apis/im/v1/messages';
// Feishu tokens live ~7200s; refresh 60s early to avoid mid-request expiry.
const TOKEN_REFRESH_GRACE_MS = 60 * 1000;

export class FeishuAPI {
  /**
   * @param {object} opts
   * @param {string} opts.appId       Feishu app ID
   * @param {string} opts.appSecret   Feishu app secret
   * @param {string} [opts.baseURL]   API base (default https://open.feishu.cn)
   * @param {function} [opts.fetch]   fetch impl (for testing)
   */
  constructor({ appId, appSecret, baseURL = DEFAULT_BASE, fetch: fetchImpl } = {}) {
    if (!appId) throw new Error('FeishuAPI: appId is required');
    if (!appSecret) throw new Error('FeishuAPI: appSecret is required');
    this.appId = appId;
    this.appSecret = appSecret;
    this.baseURL = baseURL.replace(/\/+$/, '');
    this._fetch = fetchImpl || globalThis.fetch;
    this._token = null;
    this._tokenExpireAt = 0;
  }

  async getToken() {
    if (this._token && Date.now() < this._tokenExpireAt - TOKEN_REFRESH_GRACE_MS) {
      return this._token;
    }
    const res = await this._fetch(`${this.baseURL}${TOKEN_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ app_id: this.appId, app_secret: this.appSecret }),
    });
    if (!res.ok) {
      throw new Error(`token HTTP ${res.status}: ${await safeText(res)}`);
    }
    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`tenant_access_token failed: ${data.msg} (code ${data.code})`);
    }
    this._token = data.tenant_access_token;
    const expireSec = Number(data.expire) || 7200;
    this._tokenExpireAt = Date.now() + expireSec * 1000;
    return this._token;
  }

  /**
   * Send an im message.
   * @param {object} args
   * @param {string} args.receiveId
   * @param {'open_id'|'union_id'|'user_id'|'email'|'chat_id'|'chat_id'} [args.receiveIdType='open_id']
   * @param {'interactive'|'text'|'post'|'image'|'file'|'audio'|'video'|'share_chat'|'share_user'} [args.msgType='interactive']
   * @param {object|string} args.content  Card JSON or already-stringified
   * @param {string} [args.uuid]         Optional idempotency key (max 50 chars)
   * @returns {Promise<{message_id:string, chat_id:string, create_time?:string}>}
   */
  async sendMessage({ receiveId, receiveIdType = 'open_id', msgType = 'interactive', content, uuid }) {
    if (!receiveId) throw new Error('sendMessage: receiveId is required');
    if (content === undefined || content === null) throw new Error('sendMessage: content is required');

    const token = await this.getToken();
    const contentStr = typeof content === 'string' ? content : JSON.stringify(content);
    const url = `${this.baseURL}${MESSAGE_PATH}?receive_id_type=${encodeURIComponent(receiveIdType)}`;

    const body = { receive_id: receiveId, msg_type: msgType, content: contentStr };
    if (uuid) body.uuid = String(uuid).slice(0, 50);

    const res = await this._fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`send HTTP ${res.status}: ${await safeText(res)}`);
    }
    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`send message failed: ${data.msg} (code ${data.code})`);
    }
    return data.data;
  }
}

async function safeText(res) {
  try { return await res.text(); } catch { return '<no body>'; }
}