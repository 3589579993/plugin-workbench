'use strict';
// 磁盘清理插件：用替身引擎验证退出码处理与清理参数，不会碰任何真实文件
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { fork } = require('node:child_process');

/** code：替身引擎的退出码；dup：是否在目标文件夹里放一组重复文件 */
async function run(action, code, { confirm = true, dup = false, trashError = '', touch = false } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-cz-'));
  try {
    for (const d of ['scripts', 'bin', 'data', 'target']) fs.mkdirSync(path.join(tmp, d));
    const script = path.join(tmp, 'scripts', 'actions.js');
    fs.copyFileSync(path.join(__dirname, '..', 'plugins', 'czkawka', 'scripts', 'actions.js'), script);
    const files = ['a-new', 'b-old', 'c-mid'].map((n, i) => {
      const f = path.join(tmp, 'target', n), t = [3000, 1000, 2000][i];
      fs.writeFileSync(f, 'same'); fs.utimesSync(f, t, t);
      return { path: f, modified_date: t, size: 4 };
    });
    fs.writeFileSync(path.join(tmp, 'report'), JSON.stringify(dup ? { 4: [files] } : {}));
    fs.writeFileSync(path.join(tmp, 'bin', 'czkawka_cli'), `#!/bin/sh
echo "$*" >> "${tmp}/calls"
[ "$4" = "-p" ] && cp "${tmp}/report" "$5"
exit ${code}
`, { mode: 0o755 });
    fs.writeFileSync(path.join(tmp, 'data', 'config.json'), JSON.stringify({ dir: path.join(tmp, 'target') }));
    const child = fork(script, [action], { silent: true, env: { ...process.env,
      WB_SDK_PATH: path.join(__dirname, '..', 'lib', 'plugin-sdk.js'), WB_DATA_DIR: path.join(tmp, 'data') } });
    let out = '', asked = '';
    const trashed = [];
    child.stdout.on('data', d => out += d); child.stderr.on('data', d => out += d);
    child.on('message', m => {
      const reply = { type: 'wb:reply', id: m.id, value: true };
      if (m.method === 'confirm') { asked = m.params.message; reply.value = confirm; if (touch) fs.writeFileSync(files[1].path, 'edited'); }
      else if (trashError) reply.error = trashError;
      else trashed.push(path.basename(m.params.path));
      child.send(reply);
    });
    const exit = await new Promise(r => child.on('close', r));
    return { code: exit, out, asked, trashed, calls: fs.readFileSync(path.join(tmp, 'calls'), 'utf8') };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
const opt = { skip: process.platform === 'win32' && '替身引擎是 sh 脚本' };

test('找到内容（11）和没找到（0）都算成功，其他退出码才算失败', opt, async () => {
  for (const a of ['dup', 'big', 'similar-img', 'empty-dirs', 'empty-files', 'broken']) {
    assert.equal((await run(a, 11)).code, 0, a);
    assert.equal((await run(a, 0)).code, 0, a);
    assert.equal((await run(a, 2)).code, 1, a);
  }
});
test('扫描结果只显示相对路径', opt, async () => {
  const r = await run('dup', 11, { dup: true });
  assert.match(r.out, /^Found 2 duplicate files\. Space recoverable: 8 Bytes\nGroup 1: 3 identical files, 4 Bytes each\n  · b-old\n/);
  assert.match((await run('dup', 0)).out, /^No duplicates found\n$/);
});
test('清理：保留最早的一份，其余进废纸篓，引擎本身绝不删除', opt, async () => {
  const r = await run('delete-dup', 11, { dup: true });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.trashed.sort(), ['a-new', 'c-mid']);
  assert.match(r.asked, /2 duplicate files.*Keep the oldest.*Trash/);
  assert.doesNotMatch(r.calls, / -D /);
});
test('清理：没重复不打扰；取消、文件变动、移动失败都不误删', opt, async () => {
  assert.equal((await run('delete-dup', 0)).asked, '');
  const no = await run('delete-dup', 11, { dup: true, confirm: false });
  assert.deepEqual(no.trashed, []); assert.match(no.out, /已取消/);
  const edited = await run('delete-dup', 11, { dup: true, touch: true });
  assert.deepEqual(edited.trashed, []); assert.equal(edited.code, 1);
  assert.equal((await run('delete-dup', 11, { dup: true, trashError: 'x' })).code, 1);
});
