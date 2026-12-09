'use strict';
// 下方窗口真实 Electron 回归：简洁 / 终端切换、隐藏 / 打开、任务行、停止与重试、记住选择
const { app, BrowserWindow, dialog } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-panel-'));
app.setPath('userData', tmp);
dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
const put = (id, actions) => {
  const d = path.join(tmp, 'workspaces', id); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify({ id, name: '测试插件', actions }));
};
put('demo', [
  { id: 'ok', title: '打开 记事本', command: 'echo fine' },
  { id: 'bad', title: '同步资料', command: 'exit 3' },
  { id: 'slow', title: '整理照片', command: 'node -e "setTimeout(()=>{},60000)"' }
]);
fs.cpSync(path.join(__dirname, '..', 'plugins', 'port-process'), path.join(tmp, 'workspaces', 'port-process'), { recursive: true });
const shots = process.env.WB_SHOTS_DIR || '';
if (!shots) app.on('browser-window-created', (_e, w) => w.hide());
require('../main');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const timeout = setTimeout(() => { console.error('FAIL timeout'); app.exit(1); }, 60000);
app.whenReady().then(async () => {
  try {
    const win = BrowserWindow.getAllWindows()[0];
    const js = c => win.webContents.executeJavaScript(c);
    const errors = [];
    win.webContents.on('console-message', e => { if (e.level === 'error') errors.push(e.message); });
    const wait = async (c, what) => { for (let i = 0; i < 120; i++) { try { if (await js(c)) return; } catch (_) {} await sleep(100); } throw Error('等待超时：' + what); };
    const shot = async n => { if (!shots) return; await sleep(400); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
    const click = id => js(`document.getElementById('${id}').click()`);
    const shown = id => js(`document.getElementById('${id}').offsetParent !== null`);
    const pick = n => js(`[...document.querySelectorAll('.ws-item')].find(e=>e.textContent.includes('${n}')).click()`);
    const card = n => js(`[...document.querySelectorAll('.card')].find(e=>e.textContent.includes('${n}')).click()`);
    const row = (uid, state) => `!!document.querySelector('.sp-row[data-uid="demo:${uid}"][data-state="${state}"]')`;
    const rowBtn = (uid, t) => js(`[...document.querySelector('.sp-row[data-uid="demo:${uid}"]').querySelectorAll('button')].find(b=>b.textContent==='${t}').click()`);

    await wait("document.querySelectorAll('.ws-item').length >= 2", '初始化');
    await pick('测试插件');
    await wait("document.querySelector('.sp-empty')", '空状态');
    assert.equal(await shown('simpleList'), true); assert.equal(await shown('log'), false);
    await shot('1-empty');

    await card('记事本'); await wait(row('ok', 'done'), '完成');
    await card('同步资料'); await wait(row('bad', 'failed'), '失败');
    await card('整理照片'); await wait(row('slow', 'running'), '进行中');
    await shot('2-simple');
    await rowBtn('bad', 'Try again.'); await wait(row('bad', 'failed'), '重试');
    await rowBtn('slow', 'Stop'); await wait(row('slow', 'stopped'), '停止');
    const slowCard = await js("[...document.querySelectorAll('.card')].find(e=>e.textContent.includes('整理照片')).innerText");
    assert.match(slowCard, /Stopped/); assert.doesNotMatch(slowCard, /Failed/);

    await rowBtn('bad', 'View Reasons');
    assert.equal(await shown('log'), true); assert.equal(await shown('simpleList'), false);
    assert.match(await js("document.getElementById('log').innerText"), /Exited with code 3/);
    await shot('3-terminal');
    await click('tabSimple'); assert.equal(await shown('simpleList'), true);

    const before = await js("document.querySelector('.panel.works').offsetHeight");
    await click('btnHidePanel');
    assert.equal(await shown('simpleList'), false); assert.equal(await shown('panelBar'), true);
    assert.ok(await js("document.querySelector('.panel.works').offsetHeight") > before);
    await shot('4-hidden');
    await click('panelBar'); assert.equal(await shown('simpleList'), true);
    await click('btnPanel'); assert.equal(await shown('panelBar'), true);
    await js("window.dispatchEvent(new KeyboardEvent('keydown',{key:'j',ctrlKey:true}))");
    assert.equal(await shown('simpleList'), true);

    await click('btnClear'); await wait("!document.querySelector('.sp-row')", '清空');
    await pick('Port Process'); await card('Common development port');
    await wait("!!document.querySelector('.sp-result')", '查询结果展开');
    await shot('5-result');
    await js("document.getElementById('btnTheme').click()"); await shot('6-dark'); await js("document.getElementById('btnTheme').click()");
    win.setSize(900, 600); await sleep(300);
    assert.equal(await js("document.getElementById('wcClose').getBoundingClientRect().right <= innerWidth"), true, '窄窗口按钮不溢出');
    await shot('7-small');

    await click('tabTerminal'); await click('btnHidePanel');
    win.webContents.reload(); await sleep(800);
    await wait("document.querySelectorAll('.ws-item').length >= 2", '重载');
    await js("document.querySelector('.ws-item').click()"); // 重开后默认在首页，先回到插件
    await sleep(200);
    assert.equal(await shown('panelBar'), true);
    await click('panelBar'); assert.equal(await shown('log'), true);
    assert.deepEqual(errors, []);
    console.log('PASS 下方窗口：切换、隐藏/打开、任务状态、停止/重试、结果、记忆');
    app.exit(0);
  } catch (e) { console.error(e); app.exit(1); }
  finally { clearTimeout(timeout); fs.rmSync(tmp, { recursive: true, force: true }); }
});
