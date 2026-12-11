'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const ai = require('../lib/ai');
const P = require('../lib/pipeline');
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ai-'));
const reply = (status, obj) => async () => new Response(typeof obj === 'string' ? obj : JSON.stringify(obj), { status });
const crypt = { available: () => true, encrypt: t => Buffer.from(t).toString('base64'), decrypt: b => Buffer.from(b, 'base64').toString() };

test('Claude：请求格式（模型、版本头、结构化输出、拒绝时自动换模型）', async () => {
  let seen;
  const fetch = async (url, o) => { seen = { url, h: o.headers, b: JSON.parse(o.body) }; return new Response(JSON.stringify({ content: [{ type: 'text', text: '{"ok":true}' }], stop_reason: 'end_turn' })); };
  const cfg = { provider: 'anthropic', baseUrl: 'https://api.anthropic.com/', model: 'claude-opus-5-5', apiKey: 'test-key' };
  assert.equal(await ai.chat(cfg, { system: 's', text: 't', schema: { type: 'object' }, effort: 'low', fetch }), '{"ok":true}');
  assert.equal(seen.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(seen.h['x-api-key'], 'test-key'); assert.equal(seen.h['anthropic-version'], '2023-06-01'); assert.equal(seen.h['anthropic-beta'], 'server-side-fallback-2026-07-01');
  assert.deepEqual(seen.b.output_config, { effort: 'low', format: { type: 'json_schema', schema: { type: 'object' } } });
  assert.equal(seen.b.fallbacks, 'default'); assert.equal(seen.b.model, 'claude-opus-5-5'); assert.equal(seen.b.system, 's');
  assert.equal('thinking' in seen.b, false, '不发 thinking 参数（Opus 5.5 默认自适应）');
});

test('Claude：代理不认识新参数就去掉重试；拒绝、截断、401 给能看懂的话', async () => {
  const calls = [];
  const fetch = async (url, o) => { const b = JSON.parse(o.body); calls.push(b); return calls.length === 1 ? new Response('{"error":{"message":"unknown field fallbacks"}}', { status: 400 }) : new Response(JSON.stringify({ content: [{ type: 'text', text: 'hi' }] })); };
  const cfg = { provider: 'anthropic', model: 'm', apiKey: 'k' };
  assert.equal(await ai.chat(cfg, { text: 't', fetch }), 'hi');
  assert.equal('fallbacks' in calls[1], false);
  await assert.rejects(ai.chat(cfg, { text: 't', fetch: reply(200, { content: [], stop_reason: 'refusal' }) }), /declined/);
  await assert.rejects(ai.chat(cfg, { text: 't', fetch: reply(200, { content: [{ type: 'text', text: 'x' }], stop_reason: 'max_tokens' }) }), /cut off/);
  await assert.rejects(ai.chat(cfg, { text: 't', fetch: reply(401, 'no') }), /API key/);
  await assert.rejects(ai.chat({ provider: 'anthropic', model: 'm' }, { text: 't' }), /Set up AI/);
});

test('OpenAI 兼容接口（豆包等）：chat/completions + Bearer；JSON 从包裹里取出来', async () => {
  let seen;
  const fetch = async (url, o) => { seen = { url, h: o.headers, b: JSON.parse(o.body) }; return new Response(JSON.stringify({ choices: [{ message: { content: '好的 ```json\n{"a":{"b":"}"}}\n```' } }] })); };
  const out = await ai.chat({ provider: 'ark', baseUrl: 'https://x.test/api/v3', model: 'doubao', apiKey: 'k2' }, { system: 'sys', text: 't', fetch });
  assert.equal(seen.url, 'https://x.test/api/v3/chat/completions'); assert.equal(seen.h.authorization, 'Bearer k2');
  assert.equal(seen.b.messages[0].role, 'system');
  assert.deepEqual(ai.parseJson(out), { a: { b: '}' } });
  assert.throws(() => ai.parseJson('没有'), /structured/);
});

test('设置：key 加密存；留空沿用旧 key；系统不能加密就不存；关掉就删', () => {
  const file = path.join(dir(), 'ai.json');
  const s = ai.createAiStore({ file, crypt });
  assert.equal(s.config(), null); assert.equal(s.view().on, false);
  assert.throws(() => s.draft({ provider: 'anthropic' }), /API key/);
  assert.throws(() => s.draft({ provider: 'openai', apiKey: 'k' }), /model/);
  assert.throws(() => s.draft({ provider: 'anthropic', baseUrl: 'ftp://x', apiKey: 'k' }), /http/);
  s.save(s.draft({ provider: 'anthropic', apiKey: 'secret-1' }));
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /secret-1/, '文件里没有明文 key');
  assert.deepEqual(s.config(), { provider: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-opus-5-5', apiKey: 'secret-1' });
  const again = ai.createAiStore({ file, crypt });
  assert.equal(again.draft({ provider: 'anthropic', model: 'claude-sonnet-5-5' }).apiKey, 'secret-1', '只改模型不用重填 key');
  assert.throws(() => ai.createAiStore({ file, crypt: { ...crypt, available: () => false } }).save({ provider: 'anthropic', apiKey: 'k', model: 'm' }), /securely/);
  again.clear(); assert.equal(ai.createAiStore({ file, crypt }).config(), null);
});

test('AI 整理：发给 AI 的是去掉时间戳的逐字稿，写出带标题的笔记', async () => {
  const d = dir(), f = path.join(d, 'meeting-1733800000000.txt');
  fs.writeFileSync(f, '[00:00:00.000 --> 00:00:02.000] 大家好，下周五交报告。');
  let asked;
  const out = await P.aiNotes(f, async o => { asked = o; return '```markdown\n# 周会\n> 交报告\n## To-dos\n- [ ] 下周五交报告\n```'; });
  assert.equal(path.basename(out), 'meeting notes.md');
  assert.match(asked.text, /<transcript>\n大家好，下周五交报告。\n<\/transcript>/);
  assert.match(asked.system, /never invent/);
  assert.equal(fs.readFileSync(out, 'utf8'), '# 周会\n> 交报告\n## To-dos\n- [ ] 下周五交报告\n');
  fs.writeFileSync(f, '');
  await assert.rejects(P.aiNotes(f, async () => 'x'), /empty/);
});

test('AI 组装：只采纳接得上、装了的步骤；从文件出发时第一步要能吃这个文件', async () => {
  const steps = P.catalog([], () => true);
  const ask = ans => async o => { assert.match(o.text, /host:ai-notes \| AI notes \| takes: text \| makes: markdown/); return JSON.stringify(ans); };
  const good = await P.planWithAi('帮我把老师的讲座弄成能发给同学的东西', steps, 'audio', ask({ ok: true, steps: ['whisper-cpp:transcribe-zh', 'host:ai-notes', 'pandoc:md-to-epub'], name: 'Lecture to e-book', why: 'shareable' }));
  assert.equal(good.ok, true); assert.equal(good.by, 'ai'); assert.deepEqual(good.steps.map(s => s.ref), ['whisper-cpp:transcribe-zh', 'host:ai-notes', 'pandoc:md-to-epub']);
  assert.match((await P.planWithAi('x', steps, '', ask({ ok: true, steps: ['evil:rm'], name: 'n', why: 'w' }))).why, /not installed/);
  assert.match((await P.planWithAi('x', steps, '', ask({ ok: true, steps: ['host:ai-notes', 'yt-dlp:download-audio'], name: 'n', why: 'w' }))).why, /does not connect/);
  assert.match((await P.planWithAi('x', steps, 'docx', ask({ ok: true, steps: ['host:ai-notes'], name: 'n', why: 'w' }))).why, /can't start from word/);
  assert.match((await P.planWithAi('x', steps, '', ask({ ok: false, steps: [], name: '', why: 'No image tools' }))).why, /^AI: No image tools/);
});
