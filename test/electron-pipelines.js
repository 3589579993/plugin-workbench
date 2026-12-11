'use strict';
// 真实 Electron 回归：插件流水线（命令面板一句话组装 → 预览 → 运行；产物逐步传递；失败后接着跑；编辑；首页模块；存储箱菜单）
const { app, BrowserWindow, Notification, dialog, net, safeStorage } = require('electron');
const http = require('node:http');
// 不碰系统钥匙串：测试里用一个可逆的假加密
safeStorage.isEncryptionAvailable = () => true;
safeStorage.encryptString = t => Buffer.from('enc:' + t);
safeStorage.decryptString = b => { const t = Buffer.from(b).toString(); if (!t.startsWith('enc:')) throw Error('bad'); return t.slice(4); };
// 本机假 AI 服务（Claude 接口格式）：测连接回 ready；结构化输出 = 组装；带逐字稿 = 写笔记
const aiSeen = [];
const aiServer = http.createServer((req, res) => {
  let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
    const b = JSON.parse(body); aiSeen.push({ path: req.url, key: req.headers['x-api-key'], b });
    const text = b.output_config?.format ? JSON.stringify({ ok: true, steps: ['whisper-cpp:transcribe-zh', 'host:ai-notes', 'pandoc:md-to-docx'], name: 'Lecture for classmates', why: 'Transcribe, write notes, share as Word' })
      : /<transcript>/.test(b.messages[0].content) ? '# 需求分析课\n> 讲了怎么弄清用户要什么\n## Summary\n先弄清需求再设计。\n## Key points\n- 先问用户要什么\n## To-dos\n- [ ] 下次课前写需求清单\n## Notes\n### 需求\n我们要先弄清楚用户要什么。'
      : 'ready';
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ content: [{ type: 'text', text }], stop_reason: 'end_turn' }));
  });
}).listen(0, '127.0.0.1');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-pipe-'));
app.setPath('userData', tmp);
process.env.WB_DESK_PET = '0';
const wsDir = path.join(tmp, 'workspaces');
const put = (id, m, files) => { const d = path.join(wsDir, id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify({ id, ...m })); for (const [n, t] of Object.entries(files || {})) fs.writeFileSync(path.join(d, n), t); };
const SDK = "const sdk=require(process.env.WB_SDK_PATH),fs=require('fs'),path=require('path');";
// 假的下载和转写（不联网、不跑模型），输出格式照真插件来；Pandoc 用真的
put('yt-dlp', { version: '9999.0.0', name: 'yt-dlp', icon: '⬇️', actions: [{ id: 'download-audio', title: 'Only extract audio', script: 'a.js' }] }, { 'a.js': SDK +
  "sdk.main(async()=>{const u=await sdk.request('input',{title:'link'});if(!/^https?:/.test(u||''))throw new Error('no link');const f=sdk.dataFile('第一课 软件工程 [BV1].mp3');fs.writeFileSync(f,'x');console.log('目标链接：'+u);console.log('[ExtractAudio] Destination: '+f);console.log('✓ 音频下载完成，保存至：'+path.dirname(f))})" });
put('whisper-cpp', { version: '9999.0.0', name: 'Whisper', icon: '🎙️', actions: [{ id: 'transcribe-zh', title: 'Transcribe', script: 'w.js' }] }, { 'w.js': SDK +
  "sdk.main(async()=>{const f=await sdk.request('file',{title:'audio'});if(!f)return sdk.cancelled();const flag=path.join(process.env.WB_DATA_DIR,'..','..','fail-once');if(fs.existsSync(flag)){fs.unlinkSync(flag);throw new Error('model file is damaged')}" +
  "const out=sdk.dataFile(path.basename(f,path.extname(f))+'-'+Date.now()+'.txt');fs.writeFileSync(out,'[00:00:00.000 --> 00:00:03.000] 嗯，大家好，今天讲需求分析。\\n那个，我们要先弄清楚用户要什么。然后再做设计。');console.log('Enter a file:'+f);console.log('* Transliterated results saved:'+out)})" });
fs.cpSync(path.join(__dirname, '..', 'plugins', 'pandoc'), path.join(wsDir, 'pandoc'), { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
fs.writeFileSync(path.join(tmp, 'workspaces-initialized'), '');
const rec = path.join(tmp, '组会录音.m4a'); fs.writeFileSync(rec, 'x');
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [rec] });
Notification.isSupported = () => false;
const realFetch = net.fetch.bind(net);
net.fetch = async (u, o) => /^http:\/\/127\.0\.0\.1:/.test(String(u)) ? realFetch(u, o) : new Response('{"items":[]}');
const shots = process.env.WB_SHOTS_DIR || '';
require('../main');
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.error('FAIL timeout'); app.exit(1); }, 120000);
app.whenReady().then(async () => {
  let code = 1;
  try {
    await sleep(500);
    const win = BrowserWindow.getAllWindows().find(w => /index\.html/.test(w.webContents.getURL())) || BrowserWindow.getAllWindows()[0], errors = [];
    win.webContents.setBackgroundThrottling(false);
    win.webContents.on('console-message', e => { if (e.level === 'error') errors.push(e.message); });
    const js = require('./lib/page-js').pageJs(win.webContents);
    const until = async (c, what, n = 150) => { for (let i = 0; i < n; i++) { try { if (await js.raw(c)) return; } catch (_) {} await sleep(80); } throw Error('等待超时：' + what + '｜' + await js("(document.querySelector('.pipe-modal .pipe-msg')?.textContent||'')+' '+(document.querySelector('.pipe-run')?.textContent||'')")); };
    const click = s => js(`document.querySelector(${JSON.stringify(s)}).click()`);
    const press = (t, scope = '.pipe-modal') => js(`[...document.querySelectorAll('${scope} button')].find(b=>b.textContent.trim()===${JSON.stringify(t)} && b.offsetParent).click()`);
    const shot = async n => { if (!shots) return; await sleep(400); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
    const runs = () => js("window.wb.pipe('list').then(r=>r.value.runs)");

    // 首页模块：4 条模板，缺插件的那条（开发者面板）灰掉
    await until("document.querySelectorAll('[data-m=pipes] .pp-card').length===4", '首页流水线模块');
    assert.equal(await js("document.querySelectorAll('[data-m=pipes] .pp-card:not([disabled])').length"), 2, '网课笔记、会议纪要能跑');
    assert.match(await js("document.querySelector('[data-m=pipes] .pp-card[disabled]').textContent"), /Needs/);
    assert.equal(await js("document.getElementById('pipeCount').textContent"), '4');
    await shot('1-home');

    // 命令面板：打一句话，第一行就是拼好的流水线，回车后在主窗口打开预览
    await js('window.wb.openPalette()');
    let pal; for (let i = 0; i < 60 && !pal; i++) { pal = BrowserWindow.getAllWindows().find(w => /palette\.html/.test(w.webContents.getURL())); await sleep(80); }
    const pj = require('./lib/page-js').pageJs(pal.webContents);
    for (let i = 0; i < 60 && !await pj.raw("!!document.getElementById('q')").catch(() => false); i++) await sleep(80);
    await pj("const q=document.getElementById('q');q.value='把这节网课整理成 Word 笔记';q.dispatchEvent(new Event('input'))");
    for (let i = 0; i < 60 && !await pj.raw("!!document.querySelector('li.plan')").catch(() => false); i++) await sleep(80);
    assert.equal(await pj("document.querySelector('li.plan .t').textContent"), 'Download audio → Transcribe → Tidy into notes → Convert to Word'.replace('Transcribe', 'Transcribe (Chinese)'));
    assert.equal(await pj("document.querySelector('li[aria-selected=true]').classList.contains('plan')"), true, '默认选中第一行');
    await pj("dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))");
    await until("!document.querySelector('.pipe-modal').parentElement.classList.contains('hidden') && document.querySelectorAll('.pipe-preview .pipe-step').length===4", '预览出 4 步');
    assert.equal(await js("document.querySelector('.pipe-ask').value"), '把这节网课整理成 Word 笔记');
    assert.equal(await js("[...document.querySelectorAll('.pipe-preview .pipe-type')].map(x=>x.textContent).join()"), 'Link,Word');
    await shot('2-preview');

    // 运行：链接 → 音频 → 逐字稿 → 笔记 → Word，每一步拿到上一步的文件
    await js("document.querySelector('.pipe-preview .pipe-input').value='看看这个 https://b23.tv/BV1'");
    await press('Run once');
    await until("document.querySelector('.pipe-run')?.classList.contains('r-ok')", '整条跑完', 400);
    let r = (await runs())[0];
    assert.deepEqual(r.steps.map(s => s.status), ['ok', 'ok', 'ok', 'ok']);
    assert.deepEqual(r.steps.map(s => path.extname(s.product)), ['.mp3', '.txt', '.md', '.docx']);
    assert.equal(r.input.value, 'https://b23.tv/BV1');
    const md = fs.readFileSync(r.steps[2].product, 'utf8');
    assert.match(md, /大家好，今天讲需求分析。我们要先弄清楚用户要什么。/); assert.doesNotMatch(md, /00:00|嗯/);
    assert.ok(fs.statSync(r.steps[3].product).size > 3000, '真的生成了 Word');
    assert.equal(await js("document.querySelectorAll('.pipe-run.r-ok button.pipe-step').length"), 4, '每一步的产物都能点开');
    await until("document.querySelector('[data-m=pipes] [data-a=pipeResult]')", '首页出现“打开结果”');
    await shot('3-done');

    // 存下来：编辑页只列能接上的步骤
    await press('Save as pipeline');
    await until("document.querySelector('.pipe-editor:not(.hidden) .pipe-eitem')", '编辑页');
    assert.equal(await js("document.querySelectorAll('.pipe-eitem').length"), 4);
    assert.match(await js("document.querySelector('.pipe-editor select').options[0].textContent"), /takes word/i);
    await js("document.querySelectorAll('.pipe-eitem')[3].querySelector('button:last-child').click()");      // 去掉“转 Word”
    assert.ok(await js("[...document.querySelector('.pipe-editor select').options].some(o=>o.value==='pandoc:md-to-epub')"), '笔记后面能接电子书');
    assert.ok(!(await js("[...document.querySelector('.pipe-editor select').options].some(o=>o.value==='yt-dlp:download-audio')")), '接不上的不列');
    await js("const s=document.querySelector('.pipe-editor select');s.value='pandoc:md-to-epub';s.dispatchEvent(new Event('change'))");
    await js("const i=document.querySelector('.pipe-editor input');i.value='网课变电子书';i.dispatchEvent(new Event('input'))");
    await shot('4-edit');
    await press('Save');
    await until("document.querySelectorAll('.pipe-card').length===5", '存好');
    assert.equal(await js("document.getElementById('pipeCount').textContent"), '5');

    // 失败停在那一步，修好后接着跑；前面做好的文件直接用
    fs.writeFileSync(path.join(tmp, 'fail-once'), '');
    const meeting = await js("window.wb.pipe('list').then(r=>r.value.items.find(p=>p.template==='tpl-meeting').id)");
    await js(`document.querySelector('.pipe-card[data-id="${meeting}"] .btn.primary').click()`);
    await until("document.querySelector('.pipe-run')?.classList.contains('r-fail')", '第一步失败');
    assert.match(await js("document.querySelector('.pipe-run .pipe-fail').textContent"), /model file is damaged/);
    await shot('5-fail');
    await js("[...document.querySelectorAll('.pipe-run')[0].querySelectorAll('button')].find(b=>/Continue from step 1/.test(b.textContent)).click()");
    await until("document.querySelector('.pipe-run')?.classList.contains('r-ok')", '接着跑完', 400);
    r = (await runs())[0];
    assert.equal(r.input.value, rec); assert.equal(path.extname(r.steps.at(-1).product), '.docx');

    // AI：没设置时“AI notes”退回离线整理并注明
    assert.match(r.steps[1].note, /not set up; tidied offline/);
    await press('Set up AI');
    await until("!document.querySelector('.pipe-modal input[type=password]')?.closest('.hidden') && document.querySelector('.pipe-modal input[type=password]')", 'AI 设置页');
    await shot('7-ai-settings');
    await js(`(()=>{const f=[...document.querySelectorAll('.pipe-modal .pipe-editor:not(.hidden) input')];f[0].value='http://127.0.0.1:${aiServer.address().port}';f[2].value='test-key-local'})()`);
    await press('Test and save');
    await until("/Connected/.test(document.querySelector('.pipe-msg').textContent)", 'AI 连上并保存');
    assert.equal(await js("document.querySelector('.pipe-aibtn').textContent"), '✦ AI: Claude');
    assert.equal(aiSeen[0].key, 'test-key-local'); assert.equal(aiSeen[0].b.model, 'claude-opus-5-5');
    assert.doesNotMatch(fs.readFileSync(path.join(tmp, 'ai.json'), 'utf8'), /test-key-local/, '本机文件里没有明文 key');
    await press('Back');
    // 规则听不懂的话交给 AI 组装，预览标出“Built by AI”
    await js("{const a=document.querySelector('.pipe-ask');a.value='帮我把老师的讲座弄成能发给同学的东西';a.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))}");
    await until("/Built by AI/.test(document.querySelector('.pipe-preview')?.textContent||'')", 'AI 组装');
    assert.equal(await js("[...document.querySelectorAll('.pipe-preview .pipe-step')].map(x=>x.textContent).join(' → ')"), 'Transcribe (Chinese) → AI notes → Convert to Word');
    assert.equal(aiSeen.at(-1).b.output_config.effort, 'low');
    assert.doesNotMatch(JSON.stringify(aiSeen.at(-1).b), /组会录音|<transcript>/, '组装时只发这句话和步骤名');
    await shot('8-ai-plan');
    // 规则能拼的也可以点“Not right? Ask AI”
    await js("{const a=document.querySelector('.pipe-ask');a.value='把会议录音做成纪要';a.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))}");
    await until("document.querySelector('.pipe-preview .pipe-link')", '“让 AI 来”');
    assert.match(await js("document.querySelector('.pipe-preview').textContent"), /AI notes/, '设置了 AI 后，要纪要就用 AI 整理');
    // 真跑：AI 写的笔记 → Word
    const before = (await runs()).length;
    await press('Run once');
    await until(`window.Pipes.list().runs.length===${before + 1} && window.Pipes.list().runs[0].status==='ok'`, 'AI 整理跑完', 400);
    r = (await runs())[0];
    assert.match(r.steps[1].note, /Written by claude-opus-5-5/, JSON.stringify(r.steps));
    assert.match(fs.readFileSync(r.steps[1].product, 'utf8'), /## To-dos\n- \[ \] 下次课前写需求清单/);
    assert.match(aiSeen.at(-1).b.messages[0].content, /<transcript>\n嗯，大家好，今天讲需求分析。/);
    assert.ok(fs.statSync(r.steps[2].product).size > 3000);
    await shot('9-ai-run');
    // 关掉 AI：key 删掉
    await js("document.querySelector('.pipe-aibtn').click()");
    await until("[...document.querySelectorAll('.pipe-modal button')].some(b=>b.textContent==='Turn off AI')", '关 AI 按钮');
    await press('Turn off AI');
    await until("document.querySelector('.pipe-aibtn').textContent==='AI: off'", 'AI 关了');
    assert.equal(JSON.stringify(JSON.parse(fs.readFileSync(path.join(tmp, 'ai.json'), 'utf8'))), '{}');
    await press('Back');

    // 存储箱：录音的“处理”菜单里有能吃它的流水线
    await press('✕');
    await js(`window.wb.home('inboxAdd',[${JSON.stringify(rec)}])`);
    await until("document.querySelector('[data-m=inbox] [data-a=inboxGo]')", '存储箱有文件');
    await click('[data-m=inbox] [data-a=inboxGo]');
    await until("document.querySelector('.hm-menu')", '处理菜单');
    const items = await js("[...document.querySelectorAll('.hm-menu button')].map(b=>b.textContent)");
    assert.ok(items.some(t => /Recording → meeting minutes/.test(t)), items.join('|'));
    assert.ok(items.includes('Build a pipeline for this file…'));
    await js("[...document.querySelectorAll('.hm-menu button')].find(b=>b.textContent==='Build a pipeline for this file…').click()");
    await until("!document.querySelector('.pipe-from').classList.contains('hidden')", '带着文件打开');
    await js("{const a=document.querySelector('.pipe-ask');a.value='整理成 Word 笔记';a.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))}");
    await until("document.querySelectorAll('.pipe-preview .pipe-step').length===3", '从录音出发拼出 3 步');
    await js("document.getElementById('btnTheme').click()"); await shot('6-dark'); await js("document.getElementById('btnTheme').click()");
    assert.deepEqual(errors.filter(e => !/Security Warning|ERR_|Permissions/.test(e)), []);
    console.log('PASS 插件流水线');
    code = 0;
  } catch (e) { console.error('FAIL', e.stack || e.message); }
  app.exit(code);
});
