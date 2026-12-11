'use strict';
// 真实 Electron 回归：流水线接进桌宠（喂文件 → 冒泡问 → 跑 → 做好了点开）、自动任务（文件夹来新录音就跑）、命令面板（搜到已存的流水线直接跑）
const { app, BrowserWindow, Notification, dialog, net, shell } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-plink-'));
app.setPath('userData', tmp);
const wsDir = path.join(tmp, 'workspaces');
const put = (id, m, files) => { const d = path.join(wsDir, id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify({ id, ...m })); for (const [n, t] of Object.entries(files || {})) fs.writeFileSync(path.join(d, n), t); };
const SDK = "const sdk=require(process.env.WB_SDK_PATH),fs=require('fs'),path=require('path');";
// 假的转写（不跑模型），输出格式照真插件来；Pandoc 用真的
put('whisper-cpp', { version: '9999.0.0', name: 'Whisper', icon: '🎙️', actions: [{ id: 'transcribe-zh', title: 'Transcribe', script: 'w.js' }] }, { 'w.js': SDK +
  "sdk.main(async()=>{const f=await sdk.request('file',{title:'audio'});if(!f)return sdk.cancelled();" +
  "const out=sdk.dataFile(path.basename(f,path.extname(f))+'-'+Date.now()+'.txt');fs.writeFileSync(out,'[00:00:00.000 --> 00:00:03.000] 大家好，今天开周会。\\n下周五之前交需求文档。');console.log('* Transliterated results saved:'+out)})" });
fs.cpSync(path.join(__dirname, '..', 'plugins', 'pandoc'), path.join(wsDir, 'pandoc'), { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
fs.writeFileSync(path.join(tmp, 'workspaces-initialized'), '');
const rec = path.join(tmp, '周会录音.m4a'); fs.writeFileSync(rec, 'x');
const inbox = path.join(tmp, '录音收件夹'); fs.mkdirSync(inbox);
let pick = rec;
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [pick] });
const opened = [];
shell.openPath = async p => { opened.push(p); return ''; };
Notification.isSupported = () => false;
net.fetch = async () => new Response('{"items":[]}');
const shots = process.env.WB_SHOTS_DIR || '', sleep = ms => new Promise(r => setTimeout(r, ms));
require('../main');
setTimeout(() => { console.error('FAIL timeout'); app.exit(1); }, 150000);
app.whenReady().then(async () => {
  let code = 1;
  try {
    const find = f => BrowserWindow.getAllWindows().find(w => f(w.webContents.getURL()));
    const until = async (fn, what, n = 150) => { for (let i = 0; i < n; i++) { try { if (await fn()) return; } catch (_) {} await sleep(80); } throw Error('等待超时：' + what); };
    await until(() => find(u => u.endsWith('desk-pet.html')) && find(u => u.endsWith('index.html')), '窗口出现');
    const main = find(u => u.endsWith('index.html')), pet = find(u => u.endsWith('desk-pet.html')), errors = [];
    for (const w of [main, pet]) { w.webContents.setBackgroundThrottling(false); w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(e.message); }); }
    const { pageJs } = require('./lib/page-js'), js = pageJs(main.webContents), pj = pageJs(pet.webContents);
    const shot = async (w, n) => { if (!shots) return; await sleep(400); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    const runs = () => js("window.wb.pipe('list').then(r=>r.value.runs)");
    const press = (t, scope) => js(`[...document.querySelectorAll('${scope} button')].find(b=>b.textContent.trim()===${JSON.stringify(t)} && b.offsetParent).click()`);
    await until(() => pj("!!document.querySelector('.cat .pa')"), '桌宠画好了');
    await until(() => js("window.Pipes && window.Pipes.list().items.length===4"), '流水线读好了');

    // ── 1. 桌宠：喂一段录音，它问要不要做成会议纪要 ──
    const [, y0] = pet.getPosition();
    // 用调试接口模拟从访达拖一个真文件过来（页面能拿到真实路径）
    pet.webContents.debugger.attach('1.3');
    const at = await pj("(r=>[Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)])(document.querySelector('.cat').getBoundingClientRect())");
    for (const type of ['dragEnter', 'dragOver', 'drop']) await pet.webContents.debugger.sendCommand('Input.dispatchDragEvent', { type, x: at[0], y: at[1], data: { items: [], files: [rec], dragOperationsMask: 1 } });
    await until(() => pj("document.querySelector('.say').textContent.includes('Ate ')"), '吃掉了');
    await until(() => pj("document.querySelector('.say.ask')?.textContent.includes('Recording → meeting minutes')"), '冒泡问要不要处理');
    assert.equal(pet.getBounds().height, 168 + 70, '窗口往上长高放泡泡'); assert.equal(pet.getPosition()[1], y0 - 70, '猫的位置不动');
    await shot(pet, '1-pet-offer');
    await pj("[...document.querySelectorAll('.say button')].find(b=>b.textContent.includes('meeting minutes')).click()");
    await until(() => pet.getBounds().height === 168, '点了就收起');
    await until(async () => (await runs())[0]?.status === 'ok', '桌宠开始的流水线跑完', 300);
    const r1 = (await runs())[0];
    assert.equal(r1.input.value, rec); assert.match(r1.steps.at(-1).product, /\.docx$/);
    await until(() => pj("document.querySelector('.say.ask')?.textContent.startsWith('All done!')"), '跑完冒泡“做好啦”');
    await shot(pet, '2-pet-done');
    await pj("[...document.querySelectorAll('.say button')].find(b=>b.textContent==='Open it').click()");
    await until(() => opened.includes(r1.steps.at(-1).product), '点“打开看看”打开 Word');
    assert.equal(await pj("window.desk.openResult('/etc/passwd')"), 'Unknown file', '只能打开流水线做出来的文件'); assert.ok(!opened.includes('/etc/passwd'));

    // ── 2. 命令面板：搜“会议”就有已存的流水线，回车直接跑（挑文件） ──
    main.show();
    await js('window.wb.openPalette()');
    let pal; await until(() => (pal = find(u => u.endsWith('palette.html'))), '命令面板');
    const qj = pageJs(pal.webContents);
    await until(() => qj("!!document.getElementById('q') && document.querySelectorAll('#list li').length>0"), '面板就绪');
    await qj("const q=document.getElementById('q');q.value='会议';q.dispatchEvent(new Event('input'))");
    await until(() => qj("document.querySelector('#list li[aria-selected=true] .t')?.textContent==='Recording → meeting minutes'"), '搜到已存的流水线排第一');
    assert.equal(await qj("document.querySelector('#list li[aria-selected=true] .s').textContent"), 'Pipeline');
    const before = (await runs()).length;
    await qj("dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))");
    await until(async () => (await runs()).length === before + 1, '回车就跑（文件从选择框来）');
    await until(() => js("!document.querySelector('.pipe-modal').parentElement.classList.contains('hidden') && !!document.querySelector('.pipe-run')"), '流水线页打开，看得到进度').catch(async e => { console.log('DIAG', await js("JSON.stringify({hidden:document.querySelector('.pipe-modal').parentElement.className,runs:!!document.querySelector('.pipe-run'),view:document.documentElement.dataset.view,modals:[...document.querySelectorAll('.store-modal-backdrop:not(.hidden)')].map(x=>x.className)})")); throw e; });
    await until(async () => (await runs())[0].status === 'ok', '面板启动的那次跑完', 300);
    await shot(main, '3-palette-run');
    await js("document.querySelector('.pipe-modal .store-modal-close').click()");

    // ── 3. 自动任务：文件夹里来新录音就做成纪要 ──
    await js("document.getElementById('btnAuto').click()");
    await until(() => js("[...document.querySelectorAll('.auto-modal button')].some(b=>b.textContent==='New automation')"), '自动任务窗口');
    await press('New automation', '.auto-modal');
    await until(() => js("!!document.querySelector('.auto-modal select[aria-label=Plugin]')"), '编辑页');
    assert.equal(await js("document.querySelector('.auto-modal select[aria-label=Plugin] option').textContent"), '⛓ Pipelines', 'Pipelines 排第一');
    await js("const s=document.querySelector('.auto-modal select[aria-label=Plugin]');s.value='@pipeline';s.dispatchEvent(new Event('change'))");
    assert.match(await js("document.querySelector('.auto-modal select[aria-label=Action]').selectedOptions[0].textContent"), /Recording → meeting minutes/);
    assert.equal(await js("document.querySelector('.auto-modal select[aria-label=Action]').options.length"), 1, '只列能跑的（网课缺 yt-dlp、字幕缺 yt-dlp、自检缺开发者面板）');
    assert.equal(await js("document.querySelector('.auto-modal input[name=autoKind]:checked').value"), 'folder', '从文件开始的流水线自动选“文件夹来新文件”');
    assert.match(await js("document.querySelector('.auto-modal .auto-hint:not(.hidden)').textContent"), /Transcribe \(Chinese\) → AI notes → Convert to Word/);
    pick = inbox;
    await press('Choose folder', '.auto-modal');
    await until(() => js(`document.querySelector('.auto-modal .auto-path').textContent===${JSON.stringify(inbox)}`), '选好文件夹');
    await shot(main, '4-auto-edit');
    await press('Save', '.auto-modal');
    await until(() => js("document.querySelector('.auto-modal .auto-title')?.textContent.includes('→ Recording → meeting minutes')"), '列表里有这条');
    const rule = (await js("window.wb.autoList().then(r=>r.value)"))[0];
    assert.equal(rule.workspaceId, '@pipeline'); assert.ok(rule.trigger.exts.includes('m4a') && !rule.trigger.exts.includes('docx'), '没写类型就只收音频');
    await shot(main, '5-auto-list');
    const n0 = (await runs()).length;
    fs.writeFileSync(path.join(inbox, 'readme.txt'), 'not audio');
    fs.writeFileSync(path.join(inbox, '组会 12-10.m4a'), 'x');
    await until(async () => (await runs()).length === n0 + 1 && (await runs())[0].status === 'ok', '新录音自动跑完', 600);
    assert.equal((await runs())[0].input.value, path.join(inbox, '组会 12-10.m4a'));
    await until(() => js("window.wb.autoList().then(r=>r.value[0].lastStatus==='ok' && /Made 组会 12-10 notes\\.docx/.test(r.value[0].lastNote))"), '自动任务记下结果', 150);
    await sleep(6000);
    assert.equal((await runs()).length, n0 + 1, '不是音频的文件不会触发');
    await until(() => js("document.querySelector('.auto-modal .auto-sub')?.textContent.includes('Last run succeeded')"), '列表显示成功');
    await shot(main, '6-auto-done');

    assert.deepEqual(errors.filter(e => !/Security Warning/.test(e)), []);
    console.log('PASS 流水线接进桌宠、自动任务、命令面板'); code = 0;
  } catch (e) { console.error('FAIL', e); }
  app.exit(code);
});
