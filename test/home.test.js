'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createHome, findProduct, trackInfo, audioResponse } = require('../lib/home');
const pets = require('../lib/pet');
const T0 = new Date(2026, 11, 9, 10).getTime(), HOUR = 3600e3, DAY = 24 * HOUR;
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));

test('桌宠：完成任务得小鱼干和经验，升级解锁', () => {
  const p = pets.normalize({}, T0);
  let up = null;
  for (let i = 0; i < 6; i++) up = pets.taskDone(p, T0).up || up;
  assert.equal(p.fish, 9); assert.equal(up.level, 2); assert.deepEqual(up.unlocked, []);
  pets.dress(p, 'kind', 'corgi');
  assert.equal(p.kind, 'corgi');
  assert.throws(() => pets.dress(p, 'scene', 'snow'), /level 6/);
});
test('桌宠：久不来只会饿，不会归零；系统时间倒退也不出错', () => {
  const p = pets.normalize({}, T0);
  pets.settle(p, T0 + 365 * DAY); assert.equal(p.food, 10); assert.equal(p.mood, 20);
  pets.settle(p, T0); assert.equal(p.food, 10);
  assert.equal(pets.normalize({ food: 'x', level: NaN, outfit: 'crown' }, T0).kind, 'bear');
});
test('桌宠：没鱼干不能喂；每天摸摸的经验有上限', () => {
  const p = pets.normalize({ fish: 0 }, T0);
  assert.equal(pets.feed(p, T0).ok, false);
  for (let i = 0; i < 50; i++) pets.pat(p, T0);
  assert.equal(p.xp, 10);
});
test('桌宠：连续见面', () => {
  const p = pets.normalize({}, T0);
  pets.visit(p, T0); pets.visit(p, T0 + HOUR); assert.equal(p.streak, 1);
  pets.visit(p, T0 + DAY); assert.equal(p.streak, 2);
  pets.visit(p, T0 + 4 * DAY); assert.equal(p.streak, 1);
});

const actions = { 'w:a': { title: '做事' }, 'w:svc': { title: '服务', mode: 'service' }, 'w:o': { title: '打开目录' }, 'pandoc:md-to-docx': { title: '转 Word' } };
function make(over = {}) {
  const file = over.file || path.join(dir(), 'home.json');
  return { file, h: createHome({ file, now: () => T0, workspaces: () => [{ id: 'w', name: '插件', actions: [{ id: 'a', title: '做事' }] }], find: (w, uid) => actions[uid] ? { ws: { name: '插件' }, action: actions[uid] } : null, fetch: async () => { throw new Error('断网'); }, ...over }) };
}
const run = (h, uid, code, out = '', extra = {}) => { h.track({ type: 'started', runId: 'r', actionId: uid }); h.track({ type: 'output', runId: 'r', text: out }); return h.track({ type: 'exit', runId: 'r', code, ...extra }); };

test('任务记录：只有真正做完的才算足迹', () => {
  const { h } = make();
  assert.equal(run(h, 'w:a', 0).ok, true); assert.equal(run(h, 'w:a', 1).ok, false);
  for (const r of [run(h, 'w:svc', 0), run(h, 'w:o', 0), run(h, 'w:a', 0, '（已取消）\n'), run(h, 'w:a', null, '', { stopped: true })]) assert.equal(r, null);
  const s = h.state();
  assert.deepEqual(s.history.map(x => x.ok), [false, true]); assert.equal(s.days['2026-12-09'], 1); assert.equal(s.running.length, 0);
});
test('产物：认出新文件，忽略原来就有的文件；带空格、后面跟字也行', () => {
  const d = dir(), old = path.join(d, '原来.txt'), made = path.join(d, '我的 稿子.md');
  fs.writeFileSync(old, ''); fs.writeFileSync(made, '');
  const at = fs.statSync(made).ctimeMs;
  assert.equal(findProduct(`✓ 完成：${made}\n`, at), made);
  assert.equal(findProduct(`已保存 ${made} （共 3 行）`, at), made);
  assert.equal(findProduct(`源文件：${old}`, at + 60e3), '');
});
test('接着处理：只允许登记过的产物和搭配', () => {
  const { h } = make({ now: Date.now }), f = path.join(dir(), 'a.md');
  h.track({ type: 'started', runId: 'r', actionId: 'w:a' }); fs.writeFileSync(f, ''); h.track({ type: 'output', runId: 'r', text: '已保存：' + f }); h.track({ type: 'exit', runId: 'r', code: 0 });
  const [t] = h.state().history;
  assert.equal(t.file, 'a.md'); assert.deepEqual(t.next.map(n => n.uid), ['pandoc:md-to-docx']);
  assert.equal(h.nextStep({ id: t.id, uid: 'pandoc:md-to-docx' }).file, f);
  assert.throws(() => h.nextStep({ id: t.id, uid: 'w:a' })); assert.throws(() => h.product('瞎写'));
  fs.rmSync(f); assert.throws(() => h.product(t.id), /moved/); assert.equal(h.state().history[0].gone, true);
});
test('待办：来回勾选不刷奖励；数据重开还在；坏文件留备份', () => {
  const { h, file } = make();
  h.todoAdd({ text: '  写报告 ', due: '乱写' });
  const [t] = h.state().todos;
  assert.equal(t.text, '写报告'); assert.equal(t.due, ''); assert.throws(() => h.todoAdd({ text: '  ' }));
  for (let i = 0; i < 5; i++) h.todoToggle(t.id);
  assert.equal(h.state().days['2026-12-09'], 1); assert.equal(h.state().pet.fish, 4);
  assert.equal(make({ file }).h.state().todos.length, 1);
  fs.writeFileSync(file, '{坏'); assert.equal(make({ file }).h.state().todos.length, 0); assert.ok(fs.existsSync(file + '.bak'));
});
test('热榜：缓存、屏蔽词、断网用旧的、危险链接丢掉', async () => {
  let n = 0, now = T0, down = false;
  const { h } = make({ now: () => now, fetch: async () => { n++; if (down) throw new Error('断网'); return new Response(JSON.stringify({ items: [{ title: '好消息', url: 'https://a.b' }, { title: '明星八卦', url: 'https://a.b' }, { title: '坏', url: 'javascript:1' }] })); } });
  h.hotSet({ block: '明星，综艺' });
  assert.deepEqual((await h.hotList()).items.map(x => x.title), ['好消息']);
  await h.hotList(); assert.equal(n, 1);
  now += HOUR; down = true;
  const r = await h.hotList(); assert.equal(r.items.length, 1); assert.equal(r.error, '断网');
  assert.throws(() => h.hotSet({ source: '../x' }));
});
test('音乐：曲名、拖动进度、不存在的文件', async () => {
  assert.deepEqual(trackInfo('/m/专辑/01. 歌手 - 歌名.mp3', 3), { id: 3, title: '歌名', artist: '歌手' });
  assert.deepEqual(trackInfo('/m/专辑/1984.mp3', 0), { id: 0, title: '1984', artist: '专辑' });
  const f = path.join(dir(), 'a.mp3'); fs.writeFileSync(f, '0123456789');
  const r = audioResponse(f, 'bytes=3-5');
  assert.equal(r.status, 206); assert.equal(await r.text(), '345'); assert.equal(r.headers.get('content-range'), 'bytes 3-5/10');
  assert.equal(audioResponse(f, 'bytes=99-').status, 416); assert.equal(audioResponse(null).status, 404); assert.equal(audioResponse(__filename).status, 404);
});
test('快捷动作：没选过就放最常用的插件，选过就听用户的', () => {
  let now = T0;
  const file = path.join(dir(), 'home.json');
  const ws = [...'abcdefgh'].map(id => ({ id, name: id, actions: [{ id: 'x', title: 'x' }, { id: 'y', title: 'y' }] }));
  ws.push({ id: 'bg', name: '背景', decor: {}, actions: [{ id: 'x', title: 'x' }] });
  const mk = () => createHome({ file, now: () => now, workspaces: () => ws, find: (w, uid) => ({ ws: { name: w }, action: { title: uid } }), fetch: null });
  let h = mk();
  const go = (uid, n, auto) => { for (let i = 0; i < n; i++) h.track({ type: 'started', runId: 'r', actionId: uid, auto }); };
  const top = () => h.state().quick.map(a => a.uid);
  assert.equal(top().length, 6);
  go('g:x', 2); go('g:y', 3); go('h:x', 4); go('a:x', 50, true); go('bg:x', 50); h.used('c:y'); h.used('瞎写');
  assert.deepEqual(top().slice(0, 4), ['g:y', 'h:x', 'c:y', 'a:x']);      // 同一插件只占一个；自动任务和背景不算
  h = mk(); assert.deepEqual(top().slice(0, 2), ['g:y', 'h:x']);           // 重开还记得
  now += 120 * DAY; go('d:x', 2); assert.equal(top()[0], 'd:x');            // 很久不用的会让位
  h.setQuick(['b:x']); go('h:x', 99); assert.deepEqual(top(), ['b:x']); assert.equal(h.state().quickAuto, false);
  h.setQuick(null); assert.equal(top()[0], 'h:x'); assert.equal(h.state().quickAuto, true);
});
test('首页布局：坏数据回到默认，插件模块只收合法的', () => {
  const L = require('../renderer/home-layout');
  assert.equal(L.normalize(null).items.length, 8); assert.equal(L.normalize({ items: 'x' }).items.length, 8); assert.deepEqual(L.normalize({ items: [] }).items, []);
  assert.deepEqual(L.normalize({ items: [{ m: 'pet', s: '瞎写' }, { m: 'pet', s: 'S' }, { m: '__proto__', s: 'S' }, null, { m: 'plugin:x:a', s: 'L' }] }).items, [{ m: 'pet', s: 'T' }, { m: 'plugin:x:a', s: 'L' }]);
  for (const t of L.TEMPLATES) assert.deepEqual(L.normalize(t), { calm: t.calm, items: t.items });
  assert.deepEqual(L.pluginHome([{ id: 'a', entry: 'home/a.html', sizes: ['M', 'x'] }, { id: 'b', entry: '../b.html' }, { id: 'c', entry: '/c.html' }, { id: 'a', entry: 'd.html' }, { entry: 'https://x/y.html' }]), [{ id: 'a', title: '', entry: 'home/a.html', sizes: ['M'] }]);
  const { h, file } = make(); h.setLayout(L.TEMPLATES[1]); assert.equal(make({ file }).h.state().layout.calm, true);
});

test('存储箱：只收文件、去重、找不到的能清掉、只能交给对口的动作', () => {
  const d = dir(), v = path.join(d, '会议 录像.mp4'), m = path.join(d, '笔记.md');
  fs.writeFileSync(v, 'xx'); fs.writeFileSync(m, '# a');
  const { h, file } = make({ find: (w, uid) => (uid.startsWith('whisper-cpp') || uid === 'w:conv') ? { ws: {}, action: {} } : null,
    workspaces: () => [{ id: 'w', name: '插件', actions: [{ id: 'conv', title: '转 GIF', accepts: ['.MP4'] }, { id: 'x', title: '不收', accepts: ['md'], available: false }] }] });
  const r = h.inboxAdd([v, m, d, path.join(d, '没有.mp4'), 'relative.txt', 42]);
  assert.deepEqual(r.added, ['会议 录像.mp4', '笔记.md']); assert.deepEqual(r.skipped.map(x => x.why), ['Folders cannot go in', 'File not found']);
  h.inboxAdd([v]);
  let s = h.state().inbox; assert.deepEqual(s.map(x => x.name), ['会议 录像.mp4', '笔记.md'], '重复喂的挪到最前');
  assert.deepEqual(s[0].next.map(x => x.label), ['Transcribe', 'Make subtitles', 'Transcribe (auto language)', '转 GIF']); assert.deepEqual(s[1].next, []);
  assert.throws(() => h.inboxNext({ id: s[1].id, uid: 'whisper-cpp:transcribe-zh' }), /cannot be handed/);
  assert.deepEqual(h.inboxNext({ id: s[0].id, uid: 'w:conv' }), { file: v, uid: 'w:conv' });
  assert.equal(make({ file }).h.state().inbox[0].last, '转 GIF', '重开还在');
  fs.unlinkSync(m); assert.equal(h.state().inbox[1].gone, true); assert.throws(() => h.inboxFile(s[1].id), /moved/);
  assert.equal(h.inboxClean(), 1); h.inboxRemove(s[0].id); assert.equal(h.state().inbox.length, 0);
});
test('存储箱：自己排过首页的老用户也补上一次，删掉后不再加', () => {
  const file = path.join(dir(), 'home.json');
  fs.writeFileSync(file, JSON.stringify({ layout: { items: [{ m: 'music', s: 'M' }] } }));
  const a = make({ file }).h; assert.deepEqual(a.state().layout.items.map(x => x.m), ['music', 'inbox']);
  a.setLayout({ items: [{ m: 'music', s: 'M' }] });
  assert.deepEqual(make({ file }).h.state().layout.items.map(x => x.m), ['music']);
  assert.equal(make().h.state().layout.items.some(x => x.m === 'inbox'), true, '新用户默认就有');
  const b = make({ file }).h; b.deskSet({ on: false, x: 10.4, y: 20 }); assert.deepEqual(make({ file }).h.state().desk, { on: false, top: true, walk: true, x: 10, y: 20 });
});


test('legacy outfits migrate to a crochet companion without losing progress or custom layout', () => {
  const Layout = require('../renderer/home-layout');
  const old = { name: 'Old friend', level: 8, xp: 17, food: 65, mood: 70, fish: 9, scene: 'snow', outfit: 'crown' };
  const migrated = pets.normalize(old, T0);
  assert.equal(migrated.kind, 'bear');
  assert.equal(Object.hasOwn(migrated, 'outfit'), false);
  for (const key of ['name', 'level', 'xp', 'food', 'mood', 'fish', 'scene']) assert.equal(migrated[key], old[key]);
  assert.equal(pets.normalize({ ...old, kind: 'seal' }, T0).kind, 'seal');
  assert.deepEqual(Layout.normalize(null).items.filter(x => x.m === 'inbox' || x.m === 'heat'), [
    { m: 'heat', s: 'M' }, { m: 'inbox', s: 'S' }
  ]);
  const custom = { items: [{ m: 'heat', s: 'S' }, { m: 'inbox', s: 'M' }] };
  assert.deepEqual(Layout.normalize(custom).items, custom.items);
});

test('all ten crochet companions ship with five valid WebP moods', () => {
  assert.equal(pets.KINDS.length, 10);
  for (const { id } of pets.KINDS) {
    for (const mood of ['normal', 'happy', 'sleep', 'sad', 'eat']) {
      const b = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'pets', id, mood + '.webp'));
      assert.equal(b.toString('ascii', 0, 4), 'RIFF');
      assert.equal(b.toString('ascii', 8, 12), 'WEBP');
    }
  }
});
