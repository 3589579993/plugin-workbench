'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { EventEmitter } = require('node:events');
const { createAutomation, normalize, dailyPoint } = require('../lib/automation');
const { attachScriptBridge } = require('../lib/script-bridge');
const { initials, search } = require('../renderer/palette');
const { paletteItems } = require('../lib/palette');

const ALL = [0, 1, 2, 3, 4, 5, 6];
const base = trigger => ({ workspaceId: 'p', actionId: 'p:a', trigger });
const daily = time => ({ type: 'daily', time, days: ALL });
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();

function setup(t, clock = { t: at(9, 12) }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-auto-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = { dir, clock, calls: [], notes: [], busy: false, file: path.join(dir, 'a.json'), watch: path.join(dir, 'in') };
  fs.mkdirSync(env.watch);
  env.make = () => createAutomation({
    file: env.file, now: () => clock.t, notify: n => env.notes.push(n), describe: () => '动作',
    launch(rule, ctx, done) {
      if (env.busy) return { ok: false, busy: true };
      env.calls.push({ file: ctx.file, done });
      return { ok: true };
    }
  });
  env.end = (i, code = 0) => { env.calls[i].done({ code, stopped: false, tail: '结果' }); return new Promise(setImmediate); };
  return env;
}

test('规则校验', () => {
  for (const tr of [{}, daily('25:00'), { ...daily('08:00'), days: [] }, { type: 'interval', minutes: 1 }, { type: 'interval', minutes: NaN }, { type: 'folder', dir: 'x' }])
    assert.throws(() => normalize(base(tr)));
  assert.throws(() => normalize({ trigger: daily('08:00') }));
  assert.deepEqual(normalize(base({ type: 'folder', dir: '/x', exts: '.MP3, *.m4a mp3' })).trigger.exts, ['mp3', 'm4a']);
});
test('每周只选一天时前后都能找到', () => {
  const wed = { type: 'daily', time: '12:00', days: [3] };          // 2026-12-09 是周三
  assert.equal(dailyPoint(wed, at(9, 12), -1), at(9, 12));
  assert.equal(dailyPoint(wed, at(9, 12), 1), at(16, 12));
  assert.equal(dailyPoint(wed, at(9, 11), -1), at(2, 12));
});
test('定时：刚保存不补跑，到点跑一次，次日再跑', t => {
  const e = setup(t), a = e.make();
  a.save(base(daily('11:00'))); a.tick();
  assert.equal(e.calls.length, 0);
  e.clock.t = at(10, 11, 0); a.tick(); a.tick();
  assert.equal(e.calls.length, 1);
  return e.end(0).then(() => { e.clock.t = at(10, 13); a.tick(); assert.equal(e.calls.length, 1); e.clock.t = at(11, 11); a.tick(); assert.equal(e.calls.length, 2); });
});
test('错过时间：重启后按设置补跑或跳过，且只处理一次', async t => {
  for (const catchUp of [true, false]) {
    const e = setup(t); e.make().save({ ...base(daily('21:00')), catchUp });
    e.clock.t = at(12, 9);
    let a = e.make(); a.start();
    assert.equal(e.calls.length, catchUp ? 1 : 0);
    if (catchUp) await e.end(0); else assert.equal(a.list()[0].lastStatus, 'missed');
    a = e.make(); a.start();
    assert.equal(e.calls.length, catchUp ? 1 : 0);
  }
});
test('停用期间错过的不补', t => {
  const e = setup(t), a = e.make(), id = a.save(base(daily('21:00')));
  a.setEnabled(id, false); e.clock.t = at(12, 9); a.tick(); a.setEnabled(id, true); a.tick();
  assert.equal(e.calls.length, 0);
});
test('间隔：没跑完不重复，忙时等待', async t => {
  const e = setup(t), a = e.make();
  a.save(base({ type: 'interval', minutes: 5 }));
  a.tick(); assert.equal(e.calls.length, 0);
  e.busy = true; e.clock.t += 5 * 60e3; a.tick(); assert.equal(e.calls.length, 0);
  e.busy = false; a.tick(); assert.equal(e.calls.length, 1);
  e.clock.t += 20 * 60e3; a.tick(); assert.equal(e.calls.length, 1);
  await e.end(0); a.tick(); assert.equal(e.calls.length, 2);
});
test('文件夹：忽略旧文件、临时文件和其他类型，写完才触发，逐个处理', async t => {
  const e = setup(t), a = e.make(), put = (n, s = 'x') => fs.writeFileSync(path.join(e.watch, n), s);
  put('old.mp3');
  a.save(base({ type: 'folder', dir: e.watch, exts: 'mp3' }));
  put('a.mp3'); put('b.mp3'); put('.c.mp3'); put('d.crdownload'); put('e.txt');
  a.tick(); assert.equal(e.calls.length, 0);
  put('a.mp3', 'xxxx'); a.tick();                                   // a 还在写
  assert.deepEqual(e.calls.map(c => path.basename(c.file)), ['b.mp3']);
  a.tick(); assert.equal(e.calls.length, 1);
  await e.end(0);
  assert.deepEqual(e.calls.map(c => path.basename(c.file)), ['b.mp3', 'a.mp3']);
  await e.end(1); a.tick(); a.tick(); assert.equal(e.calls.length, 2);
  fs.renameSync(path.join(e.watch, 'd.crdownload'), path.join(e.watch, 'd.mp3'));
  a.tick(); a.tick(); assert.equal(e.calls.length, 3);
});
test('文件夹消失又回来，不把旧文件当新文件', t => {
  const e = setup(t), a = e.make();
  fs.writeFileSync(path.join(e.watch, 'a.mp3'), 'x');
  a.save(base({ type: 'folder', dir: e.watch }));
  fs.renameSync(e.watch, e.watch + '2'); a.tick();
  assert.match(a.list()[0].lastNote, /Cannot read/);
  fs.renameSync(e.watch + '2', e.watch); a.tick(); a.tick(); a.tick();
  assert.equal(e.calls.length, 0);
});
test('启动触发、结果通知、运行中删除', async t => {
  const e = setup(t); e.make().save(base({ type: 'start' }));
  const a = e.make(); a.start(); await e.end(0, 2);
  assert.match(e.notes[0].title, /Automation failed/); assert.equal(a.list()[0].lastStatus, 'fail');
  const id = a.list()[0].id; a.runNow(id); assert.throws(() => a.runNow(id), /already running/i);
  a.remove(id); await e.end(1); assert.equal(a.list().length, 0);
});
test('规则文件损坏时先留底', t => {
  const e = setup(t); fs.writeFileSync(e.file, '{坏');
  const a = e.make(); assert.equal(a.list().length, 0); a.save(base({ type: 'start' }));
  assert.equal(fs.readFileSync(e.file + '.bak', 'utf8'), '{坏');
});
test('脚本桥接：备好的回答只用一次，确认永远弹窗', async () => {
  const sent = [], asked = [], child = new EventEmitter();
  Object.assign(child, { connected: true, send: m => sent.push(m) });
  attachScriptBridge({ child, shell: {}, getWindow: () => null, publish() {}, active: () => true, onAsk: p => asked.push(p.title),
    dialog: { showOpenDialog: async () => ({ canceled: true, filePaths: [] }), showMessageBox: async () => ({ response: 0 }) },
    answers: { file: '/x.mp3', confirm: true } });
  for (const [i, method] of ['file', 'file', 'confirm'].entries()) child.emit('message', { type: 'wb:request', id: i, method, params: { title: method } });
  await new Promise(setImmediate);
  assert.deepEqual(sent.sort((a, b) => a.id - b.id).map(m => m.value), ['/x.mp3', null, false]);
  assert.deepEqual(asked, ['file', 'confirm']);
});
test('命令面板：拼音首字母、插件名、最近使用', () => {
  assert.equal(initials('转写录音'), 'zxly');
  const items = [{ key: '1', title: '扫描重复文件', sub: 'Czkawka' }, { key: '2', title: '中文录音转文字', sub: 'Whisper 离线转写' }, { key: '3', title: '转写', sub: '别的' }];
  const keys = (q, r) => search(items, q, r).map(x => x.key);
  assert.deepEqual(keys('zx'), ['3', '2']);
  assert.deepEqual(keys('转'), ['3', '2']);
  assert.deepEqual(keys('whisper 录音'), ['2']);
  assert.deepEqual(keys('', ['3']), ['3', '1', '2']);
  assert.deepEqual(keys('没有的'), []);
});
test('命令面板条目：隐藏内部动作和本系统不支持的动作', () => {
  const k = paletteItems([{ id: 'moments-agent', name: 'M', actions: [{ id: 'engine-info', title: 'x', command: 'x' }, { id: 'w', title: 'w', command: 'x', platforms: ['win32'] }, { id: 'ok', title: 'ok', command: 'x' }] }], [], 'darwin').map(x => x.key);
  assert.deepEqual(k.filter(x => x.startsWith('action:')), ['action:moments-agent:ok']);
});

test('自动任务只列适合自动运行的动作', () => {
  const { canAuto } = require('../renderer/auto-actions');
  const read = id => JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../plugins', id, 'manifest.json'), 'utf8'));
  const list = id => { const m = read(id); return m.actions.filter(a => canAuto(m, a)).map(a => a.id); };
  require('node:assert').deepEqual(list('yt-dlp'), ['download-video', 'download-audio', 'download-subs']);
  const usable = require('node:fs').readdirSync(require('node:path').join(__dirname, '../plugins')).filter(id => { try { return list(id).length; } catch { return false; } }).sort();
  require('node:assert').deepEqual(usable, ['czkawka', 'dev-panel', 'pandoc', 'singlefile', 'whisper-cpp', 'yt-dlp']);
  require('node:assert').equal(canAuto({ id: 'mine' }, { id: 'a', title: '备份笔记' }), true);
  require('node:assert').equal(canAuto({ id: 'mine' }, { id: 'a', title: '备份笔记', automation: false }), false);
  require('node:assert').equal(canAuto({ id: 'mine', decor: {} }, { id: 'a', title: '下雪' }), false);
});
