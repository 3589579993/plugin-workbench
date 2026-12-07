'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const b = require('../plugins/pixel-agents/scripts/bridge.js');

test('Codex 记录 → 忙 / 用工具 / 空闲，子代理不算', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'px-'));
  const dir = path.join(home, '.codex/sessions/2026/01/02'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, 'rollout-a.jsonl');
  const add = (o, file = f) => fs.appendFileSync(file, JSON.stringify(o) + '\n');
  add({ type: 'session_meta', payload: { cwd: '/u/proj', source: 'vscode' } });
  add({ type: 'event_msg', payload: { type: 'task_started' } });
  add({ type: 'session_meta', payload: { cwd: '/u/p', source: { subagent: { other: 'x' } } } }, path.join(dir, 'rollout-b.jsonl'));
  const src = b.makeSources(home), codex = () => src[0].scan(Date.now());
  assert.equal(codex().length, 1);
  assert.equal(codex()[0].project, 'proj');
  assert.equal(codex()[0].act, b.THINK);
  add({ type: 'response_item', payload: { type: 'custom_tool_call', name: 'exec' } });
  assert.equal(codex()[0].act.name, 'Bash');
  fs.appendFileSync(f, '{"type":"event_msg","pay');           // 写到一半的行要等写完
  assert.equal(codex()[0].act.name, 'Bash');
  fs.appendFileSync(f, 'load":{"type":"task_complete"}}\n');
  assert.equal(codex()[0].act, null);
  fs.rmSync(home, { recursive: true });
});

test('Antigravity 与 Grok Bot 的状态判断', () => {
  assert.equal(b.reduceAntigravity({ type: 'PLANNER_RESPONSE', status: 'DONE', tool_calls: [{ name: 'read_file' }] }).name, 'Read');
  assert.equal(b.reduceAntigravity({ type: 'PLANNER_RESPONSE', status: 'DONE' }), null);
  assert.equal(b.grokActivity([{ kind: 'send-message' }, { kind: 'message' }]).act, b.THINK);
  assert.equal(b.grokActivity([{ kind: 'message' }, { kind: 'send-message' }]).act, null);
});

test('小人入座、换动作、空闲、离开', () => {
  const have = new Map(), names = w => b.diff(have, w).map(e => e.hook_event_name).join();
  const at = act => new Map([['Codex:1', { label: 'Codex', act }]]);
  assert.equal(names(at(null)), 'SessionStart,Stop');
  assert.equal(names(at(b.THINK)), 'PreToolUse');
  assert.equal(names(at(b.mapTool('exec'))), 'PostToolUse,PreToolUse');
  assert.equal(names(at(null)), 'PostToolUse,Stop');
  assert.equal(names(new Map()), 'Stop,SessionEnd');
});
