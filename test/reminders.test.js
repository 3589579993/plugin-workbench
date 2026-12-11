'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { EventEmitter } = require('node:events');
const r = require('../plugins/wallos/scripts/reminder.js');
const { createBackground } = require('../lib/background');
const { createNotifier } = require('../lib/notify');

test('提前一次、当天一次、不重复，错过的日子会补', () => {
  const items = [{ id: 1, name: '视频会员', price: '¥25.00', kind: 'pay', date: '2026-12-20', before: 3 }];
  let sent = {};
  const on = d => { const t = r.pick(items, sent, d); sent = r.remember(sent, t, d); return t.length ? r.message(t).body : ''; };
  assert.equal(on('2026-12-16'), '');
  assert.equal(on('2026-12-18'), '视频会员 is charged in 2 days (¥25.00)');   // 17 号没开机，18 号补
  assert.equal(on('2026-12-19'), '');
  assert.equal(on('2026-12-20'), '视频会员 is charged today (¥25.00)');
  assert.equal(on('2026-12-20'), '');
  items[0].date = '2027-01-20';                                    // 下一期重新提醒
  assert.equal(on('2027-01-19'), '视频会员 is charged tomorrow (¥25.00)');
  assert.equal(on('2027-01-21'), '');                              // 过期的不再提醒
});

test('后台任务：没用过的不跑，到间隔才再跑，不叠加', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-'));
  let t = 0, child; const ran = [];
  const used = { id: 'used', background: { script: 's.js', everyMinutes: 60 } };
  const bg = createBackground({ now: () => t, kill() {}, list: () => [used, { id: 'fresh', background: { script: 's.js' } }, { id: 'none' }],
    dataDir: w => w.id === 'used' ? dir : path.join(dir, w.id), launch: w => { ran.push(w.id); return child = new EventEmitter(); } });
  bg.tick(); bg.tick(); assert.deepEqual(ran, ['used']);
  t = 61 * 60e3; bg.tick(); assert.equal(ran.length, 1);           // 上一次还没结束
  child.emit('close', 0); bg.tick(); assert.equal(ran.length, 2);
  child.emit('close', 0); bg.tick(); assert.equal(ran.length, 2);
  child.emit('close', 0); fs.rmSync(dir, { recursive: true });
});

test('系统通知失败 → 脚本通知 → 弹窗口', async () => {
  const shown = [];
  const make = event => class extends EventEmitter { static isSupported() { return true; } show() { this.emit(event); } };
  const run = (event, script) => createNotifier({ Notification: make(event), script, dialog: { showMessageBox: async o => shown.push(o.detail) }, getWindow: () => null, focus() {} })({ title: 't', body: 'b' });
  const ok = async (t, b) => shown.push('script ' + t + b), bad = async () => { throw Error('no'); };
  assert.equal(await run('show', ok), 'system'); assert.deepEqual(shown, []);
  assert.equal(await run('failed', ok), 'script'); assert.deepEqual(shown, ['script tb']);
  assert.equal(await run('failed', bad), 'dialog'); assert.deepEqual(shown, ['script tb', 'b']);
});
