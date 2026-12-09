'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createModel, describe, cleanLines, COPY } = require('../renderer/simple-panel');

const info = (wsId, id, title = '标题', mode) => ({ uid: wsId + ':' + id, wsId, wsName: wsId, title, mode });
function run(i, text, code = 0, stopped = false) {
  const m = createModel();
  m.started('r', i);
  if (text) m.output('r', 'stdout', text);
  if (code !== null) m.exited('r', code, stopped);
  return describe(m.visible(i.wsId)[0]);
}

test('打开类：进行中 / 完成 / 失败 / 停止', () => {
  const i = info('ai-assistant', 'ai-doubao');
  assert.equal(run(i, '', null).title, 'Opening Doubao');
  assert.equal(run(i, 'x').title, 'Opened Doubao');
  const f = run(i, '', 1);
  assert.equal(f.title, 'Could not open Doubao');
  assert.ok(f.canRetry && f.canExplain);
  const s = run(i, '', null, true);
  assert.equal(s.canStop, true);
  assert.equal(run(i, '', 1, true).title, 'Stopped opening Doubao');
});
test('查询类直接展开结果；失败显示插件写好的原因', () => {
  const d = run(info('port-process', 'common-ports'), '3000\t空闲\n5173\tLISTEN\tPID 9\tnode\t*:5173\n');
  assert.equal(d.title, 'Completed: View common ports');
  assert.deepEqual(d.lines, ['Port 3000: Free', 'Port 5173: in use by node (PID 9)']);
  assert.equal(d.expanded, true);
  assert.equal(run(info('dev-panel', 'git-pull'), '[失败] 当前分支没有设置上游分支\n', 1).note, '当前分支没有设置上游分支');
});
test('服务类：就绪前后文案不同，就绪才给“打开界面”', () => {
  const i = info('wallos', 'start');
  const a = run(i, '正在启动 Wallos…\n', null);
  assert.equal(a.title, 'Starting Subscription Manager'); assert.equal(a.next, null);
  const b = run(i, '[OK] Wallos 服务已就绪：http://127.0.0.1:18320\n', null);
  assert.equal(b.title, 'Subscription Manager is running'); assert.equal(b.next.label, 'Open interface'); assert.equal(b.icon, 'live');
});
test('用户取消不算完成也不算失败', () => {
  assert.equal(run(info('whisper-cpp', 'transcribe-zh'), '（已取消）\n').icon, 'cancelled');
});
test('没收录的插件用按钮名兜底', () => {
  assert.equal(run(info('x', 'y', 'Export report')).title, 'Completed: Export report');
  assert.equal(run(info('x', 'y', 'Open school site')).title, 'Opened school site');
  assert.equal(run(info('x', 'y', 'Local site', 'service'), '', null).title, 'Starting Local site');
  assert.equal(run(info('constructor', 'y', 'Sample')).title, 'Completed: Sample');
});
test('后台探测不显示；同一动作只留最近一次；当前插件排前；清空保留进行中', () => {
  const m = createModel();
  m.started('h', info('moments-agent', 'engine-info')); m.exited('h', 1, false);
  assert.equal(m.summary().total, 0);
  m.started('a', info('a', '1')); m.exited('a', 1, false);
  m.started('b', info('a', '1'));
  m.started('c', info('b', '1')); m.exited('c', 0, false);
  assert.deepEqual(m.visible('b').map(t => t.wsId), ['b', 'a']);
  assert.equal(m.summary().text, '1 running');
  m.clear();
  assert.deepEqual(m.visible('b').map(t => t.wsId), ['a']);
});
test('清理输出：颜色代码、分隔线、回车进度', () => {
  assert.deepEqual(cleanLines('\x1b[32m好\x1b[0m\n────\n10%\r100%\n提示：略\n'), ['好', '100%']);
});
test('文案表里的动作都真实存在于清单，且清单动作全部收录', () => {
  for (const root of ['workspaces', 'plugins']) for (const name of fs.readdirSync(path.join(__dirname, '..', root))) {
    const f = path.join(__dirname, '..', root, name, 'manifest.json');
    if (!fs.existsSync(f)) continue;
    const m = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
    const copy = COPY[m.id || name];
    if (!copy) continue;                         // 新插件走兜底文案
    assert.deepEqual(Object.keys(copy).sort(), m.actions.map((a, i) => a.id || i + '-' + a.title).sort(), name);
  }
});
