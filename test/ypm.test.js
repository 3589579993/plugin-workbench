'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { createYpm } = require('../lib/ypm');
const { fakeYpm } = require('./lib/fake-ypm');
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('没开 YesPlayMusic：不报错，只说没连上', async () => {
  const y = createYpm({ port: 1 });
  assert.deepEqual(await y.state(), { on: false, auth: false });
  await assert.rejects(y.control({ action: 'play' }), /Cannot reach YesPlayMusic/);
});
test('显示歌曲、封面只传一次、控制、点播', async t => {
  const f = await fakeYpm(); t.after(f.close);
  const y = createYpm({ port: f.port });
  let s = await y.state(); assert.equal(s.title, '晴天 <b>'); assert.equal(s.playing, true); assert.equal(s.cover, undefined);
  await sleep(150); s = await y.state(''); assert.match(s.cover, /^data:image\/png;base64,/);
  assert.equal((await y.state(s.key)).cover, undefined);
  await y.control({ action: 'pause' }); assert.equal((await y.state()).playing, false);
  await y.control({ action: 'seek', value: 90 }); assert.equal((await y.state()).position, 90);
  await y.playAt(1); assert.equal((await y.state()).title, '第二首歌');
  assert.deepEqual((await y.queue()).map(x => x.current), [false, true]);
});
test('只允许固定操作；令牌验证能认出来；空列表', async t => {
  const f = await fakeYpm(); t.after(f.close);
  const y = createYpm({ port: f.port });
  for (const bad of [undefined, { action: 'volume', value: 1 }, { action: 'seek' }, { action: 'seek', value: NaN }]) await assert.rejects(y.control(bad));
  await assert.rejects(y.playAt(-1));
  f.s.empty = true; assert.equal((await y.state()).has, false);
  f.s.auth = true; assert.deepEqual(await y.state(), { on: false, auth: true });
});
