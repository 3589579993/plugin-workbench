'use strict';
// 真实 Electron 回归：命令面板（搜索、运行、收起）与自动任务（新建、文件触发、试运行、删除）
const { app, BrowserWindow, Notification, dialog } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-auto-'));
app.setPath('userData', tmp);
const inbox = path.join(tmp, 'inbox'); fs.mkdirSync(inbox);
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [inbox] });
dialog.showMessageBox = async () => ({ response: 0 });
Notification.isSupported = () => false;                    // 测试时不打扰桌面
const cp = require('node:child_process'); cp.execFile = (c, a, o, cb) => cb(null);
const d = path.join(tmp, 'workspaces', 'demo'); fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify({ id: 'demo', name: '测试插件', actions: [
  { id: 'echo', title: '说你好', command: 'echo hi' }, { id: 'take', title: '处理录音', script: 'take.js' }, { id: 'slow', title: '慢动作', script: 'slow.js' }] }));
fs.writeFileSync(path.join(d, 'take.js'), "const sdk=require(process.env.WB_SDK_PATH),fs=require('fs');sdk.main(async()=>{const f=await sdk.request('file',{});fs.appendFileSync(sdk.dataFile('got.txt'),f+'\\n');console.log('处理了 '+f)})");
fs.writeFileSync(path.join(d, 'slow.js'), 'setTimeout(()=>{},60000)');
fs.writeFileSync(path.join(tmp, 'workspaces-initialized'), '');
const shots = process.env.WB_SHOTS_DIR || '';
require('../main');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const timeout = setTimeout(() => { console.error('FAIL timeout'); app.exit(1); }, 90000);
app.whenReady().then(async () => {
  let code = 1;
  try {
    await sleep(500);
    const win = BrowserWindow.getAllWindows()[0], errors = [];
    const run = (w, c) => w.webContents.executeJavaScript(c);
    const js = c => run(win, c);
    win.webContents.on('console-message', e => { if (e.level === 'error') errors.push(e.message); });
    const until = async (fn, what) => { for (let i = 0; i < 200; i++) { try { const v = await fn(); if (v) return v; } catch (_) {} await sleep(100); } throw Error('等待超时：' + what); };
    const shot = async (w, n) => { if (!shots) return; await sleep(400); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    const pal = () => BrowserWindow.getAllWindows().find(w => w.getTitle() === 'Command palette');
    const openPal = async () => { await js('window.wb.openPalette()'); const p = await until(pal, '面板'); p.removeAllListeners('blur'); await until(() => run(p, "document.querySelectorAll('[role=option]').length>3"), '面板条目'); return p; };
    const type = (p, t) => run(p, `q.value=${JSON.stringify(t)};q.dispatchEvent(new Event('input'))`);
    const key = (p, k) => run(p, `window.dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',cancelable:true}));1`).catch(() => {});
    await until(() => js("document.querySelectorAll('.ws-item').length>=1 && document.getElementById('btnPalette').title"), '初始化');
    console.log('快捷键：', await js('window.wb.paletteShortcut()'));

    let p = await openPal(); await shot(p, '1-palette');
    await type(p, 'snh'); await until(() => run(p, "document.querySelector('[aria-selected=true] .t').textContent==='说你好'"), '拼音');
    await shot(p, '2-search');
    await key(p, 'Enter');
    await until(() => js("document.querySelector('.sp-row[data-uid=\"demo:echo\"][data-state=done]')"), '面板运行动作');
    await until(() => !pal(), '面板关闭');
    p = await openPal(); assert.equal(await run(p, "document.querySelector('[role=option] .t').textContent"), '说你好', '最近使用');
    await key(p, 'Escape'); await until(() => !pal(), 'Esc');
    win.focus(); win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'K', modifiers: [process.platform === 'darwin' ? 'meta' : 'control'] });
    p = await until(pal, '快捷键打开'); await js('window.wb.openPalette()'); await until(() => !pal(), '再按收起');

    p = await openPal(); await type(p, 'Automations'); await key(p, 'Enter');
    await until(() => js("!!document.querySelector('.auto-empty')?.offsetParent"), '自动任务窗口'); await shot(win, '3-auto-empty');
    const click = t => js(`[...document.querySelectorAll('.auto-modal button')].find(b=>b.textContent==='${t}').click()`);
    const pick = (label, v) => js(`(()=>{const s=document.querySelector('.auto-modal select[aria-label=${label}]');s.value='${v}';s.onchange&&s.onchange()})()`);
    const kind = v => js(`document.querySelector('input[name=autoKind][value=${v}]').click()`);
    await click('New automation'); await shot(win, '4-auto-form');
    await pick('Plugin', 'demo'); await pick('Action', 'demo:take'); await kind('folder');
    await click('Save'); await until(() => js("/folder/.test(document.querySelector('.auto-error').textContent)"), '缺文件夹提示');
    await click('Choose folder'); await until(() => js(`document.querySelector('.auto-path').textContent===${JSON.stringify(inbox)}`), '选文件夹');
    await js("document.querySelector('input[aria-label=\"File types\"]').value='mp3'"); await shot(win, '5-auto-folder');
    await click('Save'); await until(() => js("document.querySelectorAll('.auto-row').length===1"), '保存');
    fs.writeFileSync(path.join(inbox, '课堂.mp3'), 'x'); fs.writeFileSync(path.join(inbox, 'no.txt'), 'x');
    const got = path.join(tmp, 'plugin-data', 'demo', 'got.txt');
    await until(() => fs.readFileSync(got, 'utf8') === path.join(inbox, '课堂.mp3') + '\n', '新文件触发');
    await until(() => js("/succeeded.*课堂/.test(document.querySelector('.auto-sub').textContent)"), '结果显示');

    await click('New automation'); await pick('Plugin', 'demo'); await pick('Action', 'demo:slow'); await click('Save');
    await until(() => js("document.querySelectorAll('.auto-row').length===2"), '第二条'); await shot(win, '6-auto-list');
    await click('Run now'); await until(() => js("runOf['demo:slow']"), '卡片显示运行中');
    await js("window.wb.stop(runOf['demo:slow'])"); await until(() => js("/stopped/.test(document.querySelectorAll('.auto-sub')[1].textContent)&&!runOf['demo:slow']"), '停止');
    await click('Delete'); await click('Confirm delete'); await until(() => js("document.querySelectorAll('.auto-row').length===1"), '删除');
    assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'automations.json'))).length, 1);
    await js("document.getElementById('btnTheme').click()"); await shot(win, '7-dark');
    p = await openPal(); await shot(p, '8-palette-dark'); await key(p, 'Escape');

    // 主窗口关掉后（macOS 软件还在），从面板运行要能重新开窗并执行
    if (process.platform === 'darwin') {
      await until(() => !pal(), '面板关闭'); fs.rmSync(path.join(tmp, 'palette-recent.json'), { force: true });
      p = await openPal(); win.close(); await sleep(500);
      await type(p, '说你好'); await key(p, 'Enter');
      const w2 = await until(() => BrowserWindow.getAllWindows().find(w => w !== win && w.getTitle() === 'Plugin Workbench'), '重新开窗');
      await until(() => run(w2, "!!document.querySelector('.sp-row[data-uid=\"demo:echo\"][data-state=done]')"), '重开后执行');
    }
    assert.deepEqual(errors, []);
    console.log('PASS 命令面板与自动任务'); code = 0;
  } catch (e) { console.error(e); }
  finally { clearTimeout(timeout); fs.rmSync(tmp, { recursive: true, force: true }); app.exit(code); }
});
