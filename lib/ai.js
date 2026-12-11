'use strict';
/**
 * 工作台自己的 AI 接口：流水线的「AI 整理」和「AI 组装」用。
 *  - 支持 Claude（Anthropic Messages API）和 OpenAI 兼容接口（豆包、通义、智谱等的兼容模式）。
 *  - 只在用户自己填了接口时才会调用；key 用系统钥匙串（Electron safeStorage）加密后存在本机。
 *  - 不依赖 Electron，可直接单测：加密函数和 fetch 由调用方传入。
 */
const fs = require('node:fs');
const path = require('node:path');

const PROVIDERS = {
  anthropic: { name: 'Claude (Anthropic)', baseUrl: 'https://api.anthropic.com', model: 'claude-opus-5-5' },
  ark: { name: 'Doubao (Volcano Ark)', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-seed-2-1-lite-260915' },
  openai: { name: 'OpenAI-compatible', baseUrl: 'https://api.openai.com/v1', model: '' }
};
const TIMEOUT_MS = 180000;
class AiError extends Error {}

function explain(status, body) {
  const hint = { 400: 'The request was rejected (check the model name)', 401: 'The API key is wrong or expired', 403: 'This key cannot use that model',
    404: 'Wrong address or model name', 413: 'The text is too long for this model', 429: 'Too many requests or out of credit; try again later', 529: 'The AI service is busy; try again later' }[status]
    || (status >= 500 ? 'The AI service had an error; try again later' : 'The AI call failed');
  const e = new AiError(`${hint} (HTTP ${status})`);
  e.status = status; e.detail = String(body || '').slice(0, 300).replace(/\s+/g, ' ');
  return e;
}
const trim = u => String(u || '').trim().replace(/\/+$/, '');

async function post(fetchImpl, url, headers, body, signal) {
  const sig = signal ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS);
  let res;
  try { res = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: sig }); }
  catch (e) {
    if (e.name === 'TimeoutError') throw new AiError('The AI service did not answer within 3 minutes');
    if (e.name === 'AbortError') throw new AiError('Stopped');
    throw new AiError('Could not reach the AI service (' + ((e.cause && e.cause.code) || e.message) + '). Check the network and the address');
  }
  const text = await res.text();
  if (!res.ok) throw explain(res.status, text);
  try { return JSON.parse(text); } catch { throw new AiError('The AI service did not return JSON; check the address'); }
}

/**
 * 调一次模型，返回文字。schema：要 JSON 时给（Claude 走结构化输出，其它接口靠提示词 + parseJson）。
 * effort：Claude 的思考深度（low/medium/high）。
 */
async function chat(cfg, { system, text, maxTokens = 16000, effort, schema, signal, fetch: fetchImpl = fetch }) {
  if (!cfg || !cfg.apiKey || !cfg.model) throw new AiError('Set up AI first (Pipelines → AI settings)');
  if (cfg.provider === 'anthropic') {
    const body = { model: cfg.model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: text }], fallbacks: 'default' };
    const out = {};
    if (effort) out.effort = effort;
    if (schema) out.format = { type: 'json_schema', schema };
    if (Object.keys(out).length) body.output_config = out;
    const headers = { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'server-side-fallback-2026-07-01' };
    const url = trim(cfg.baseUrl || PROVIDERS.anthropic.baseUrl) + '/v1/messages';
    let data;
    try { data = await post(fetchImpl, url, headers, body, signal); }
    catch (e) {
      // 代理或旧模型不认识“拒绝时自动换模型”或结构化输出：去掉再试一次
      if (e.status !== 400 || !/fallback|output_config|effort|format/i.test(e.detail || '')) throw e;
      delete body.fallbacks; delete headers['anthropic-beta']; delete body.output_config;
      data = await post(fetchImpl, url, headers, body, signal);
    }
    if (data.stop_reason === 'refusal') throw new AiError('The model declined this request');
    const textOut = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (!textOut) throw new AiError('The model returned no text' + (data.stop_reason === 'max_tokens' ? ' (output was cut off)' : ''));
    if (data.stop_reason === 'max_tokens') throw new AiError('The answer was cut off; the transcript may be too long');
    return textOut;
  }
  const body = { model: cfg.model, max_tokens: maxTokens, messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: text }] };
  const data = await post(fetchImpl, trim(cfg.baseUrl) + '/chat/completions', { authorization: 'Bearer ' + cfg.apiKey }, body, signal);
  const msg = data.choices && data.choices[0] && data.choices[0].message;
  const out = msg && (typeof msg.content === 'string' ? msg.content : Array.isArray(msg.content) ? msg.content.map(c => c.text || '').join('') : '');
  if (!out) throw new AiError('The model returned no text');
  return out.trim();
}

/** 从模型输出里取第一个完整的 JSON 对象（有的模型会包在 ```json 里） */
function parseJson(text) {
  const s = String(text || ''), start = s.indexOf('{');
  if (start < 0) throw new AiError('The AI did not return a structured answer');
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) { try { return JSON.parse(s.slice(start, i + 1)); } catch { break; } }
  }
  throw new AiError('The AI answer was not valid JSON');
}

/**
 * 设置存在 file 里；key 用 crypt.encrypt/decrypt 加密（系统钥匙串）。
 * 系统不支持加密时不保存 key，免得明文落盘。
 */
function createAiStore({ file, crypt }) {
  let data = {};
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch { /* 还没设置 */ }
  const write = () => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2)); };
  return {
    config() {
      if (!data.keyBlob) return null;
      try { return { provider: data.provider, baseUrl: data.baseUrl, model: data.model, apiKey: crypt.decrypt(data.keyBlob) }; } catch { return null; }
    },
    view() {
      const p = data.provider || 'anthropic';
      return { on: !!data.keyBlob, provider: p, name: (PROVIDERS[p] || PROVIDERS.openai).name, baseUrl: data.baseUrl || '', model: data.model || '',
        providers: Object.entries(PROVIDERS).map(([id, v]) => ({ id, ...v })), secure: crypt.available() };
    },
    /** 新 key 留空表示沿用旧的（只改模型或地址时不用重填） */
    draft(raw) {
      const r = raw && typeof raw === 'object' ? raw : {};
      const provider = Object.hasOwn(PROVIDERS, r.provider) ? r.provider : 'anthropic';
      const baseUrl = trim(r.baseUrl) || PROVIDERS[provider].baseUrl;
      if (!/^https?:\/\//i.test(baseUrl)) throw new AiError('The address must start with http:// or https://');
      const model = String(r.model || '').trim().slice(0, 120) || PROVIDERS[provider].model;
      if (!model) throw new AiError('Enter a model name');
      const apiKey = String(r.apiKey || '').trim() || (this.config() || {}).apiKey || '';
      if (!apiKey) throw new AiError('Enter the API key');
      return { provider, baseUrl, model, apiKey };
    },
    save(cfg) {
      if (!crypt.available()) throw new AiError('This computer cannot store the key securely, so it was not saved');
      data = { provider: cfg.provider, baseUrl: cfg.baseUrl, model: cfg.model, keyBlob: crypt.encrypt(cfg.apiKey), at: Date.now() };
      write();
    },
    clear() { data = {}; write(); }
  };
}

module.exports = { PROVIDERS, AiError, chat, parseJson, createAiStore };
