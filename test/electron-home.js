'use strict';
// 真实 Electron 回归：个人首页（默认打开、待办、任务与产物、桌宠、热榜、音乐、自动任务、快捷动作）
const { app, BrowserWindow, Notification, dialog, net } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-home-'));
app.setPath('userData', tmp);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('mute-audio');
const music = path.join(tmp, 'music'); fs.mkdirSync(music);
function wav(file, sec) {                                  // 一段静音
  const n = 8000 * sec, b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  fs.writeFileSync(file, b);
}
wav(path.join(music, '歌手甲 - 海边的傍晚.wav'), 60); wav(path.join(music, '第二首.wav'), 60);
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [music] });
Notification.isSupported = () => false;
const realNet = process.env.WB_REAL_NET;
if (!realNet) net.fetch = async url => new Response(JSON.stringify({ items: ['第一条', '<b>第二条</b>', '明星八卦'].map(t => ({ title: url.split('=')[1] + t, url: 'https://example.com/' })) }));
const put = (id, m, files) => { const d = path.join(tmp, 'workspaces', id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify({ id, ...m })); for (const [n, t] of Object.entries(files || {})) fs.writeFileSync(path.join(d, n), t); };
const SDK = "const sdk=require(process.env.WB_SDK_PATH),fs=require('fs');";
put('whisper-cpp', { version: '99.0.0', name: '转写插件', icon: '🎙️', actions: [{ id: 'transcribe-zh', title: '音频转中文逐字稿 (.txt)', script: 'a.js' }] }, { 'a.js': SDK + "sdk.main(async()=>{const f=await sdk.request('file',{});fs.writeFileSync(f+'.txt','x');console.log('✓ 转写结果已保存：'+f+'.txt')})" });
put('demo', { name: '测试插件', icon: '🧪', actions: [{ id: 'make', title: '生成录音', script: 'm.js' }, { id: 'bad', title: '会失败', command: 'exit 3' }, { id: 'slow', title: '慢动作', script: 's.js' }] },
  { 'm.js': SDK + "sdk.main(async()=>{const f=sdk.dataFile('我的 录音.mp3');fs.writeFileSync(f,'x');console.log('已保存：'+f)})", 's.js': 'setTimeout(()=>{},60000)' });
fs.writeFileSync(path.join(tmp, 'workspaces-initialized'), '');
const shots = process.env.WB_SHOTS_DIR || '';
require('../main');
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.error('FAIL timeout'); app.exit(1); }, 90000);
app.whenReady().then(async () => {
  let code = 1;
  try {
    await sleep(500);
    const win = BrowserWindow.getAllWindows()[0], errors = [];
    win.webContents.setBackgroundThrottling(false);
    win.webContents.on('console-message', e => { if (e.level === 'error') errors.push(e.message); });
    const js = require('./lib/page-js').pageJs(win.webContents);
    const until = async (c, what) => { for (let i = 0; i < 150; i++) { try { if (await js.raw(c)) return; } catch (_) {} await sleep(80); } throw Error('等待超时：' + what + '｜' + await js("document.querySelector('.hm-toast')?.textContent")); };
    const click = s => js(`document.querySelector(${JSON.stringify(s)}).click()`);
    const txt = (s, t) => until(`document.querySelector(${JSON.stringify(s)})?.textContent.includes(${JSON.stringify(t)})`, s + ' 出现 ' + t);
    const shot = async n => { if (!shots) return; await sleep(500); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
    const saved = () => JSON.parse(fs.readFileSync(path.join(tmp, 'home.json'), 'utf8'));

    await until("document.documentElement.dataset.view==='home' && document.querySelectorAll('.qa button').length", '默认打开首页');
    assert.equal(await js("document.querySelectorAll('.home .w').length"), 9);
    assert.equal(await js("getComputedStyle(document.querySelector('.main')).display"), 'none');
    assert.equal(await js("[...document.querySelectorAll('.home .in')].filter(x=>x.scrollHeight>x.clientHeight+1).map(x=>x.className).join()"), '', '模块内容没有溢出');
    await txt('.say', 'dried fish'); await shot('1-first');
    // 宠物样式表要加载：猫是方的、整只在场景里（之前缺 pet-art.css，五张图竖着叠，只露出一截）
    assert.equal(await js("(()=>{const c=document.querySelector('.cat').getBoundingClientRect(),s=document.querySelector('[data-m=pet] .scene').getBoundingClientRect();return Math.abs(c.width-c.height)<2&&c.height<=s.height+1})()"), true, '首页宠物完整显示');
    // 语言按钮：一键切中文再切回来
    await click('#btnLang'); await txt('.side-foot', '中文'); await txt('[data-m=pet]', '饱食');
    await click('#btnLang'); await txt('.side-foot', 'English'); await txt('[data-m=pet]', 'Food');

    // 热榜：转义、换平台、屏蔽词
    if (!realNet) {
      await txt('.hot', 'weibo第一条'); await txt('.hot', '<b>');
      await click('[data-a=hotMenu]'); await js("[...document.querySelectorAll('.hm-menu button')].find(b=>b.textContent==='Zhihu').click()"); await txt('.hot', 'zhihu第一条');
      await js("window.wb.home('hotSet',{block:'明星'}).then(()=>document.getElementById('btnHome').click())");
      await js("window.wb.home('hotList').then(r=>r.value.items.length)").then(n => assert.equal(n, 2));
    } else await until("document.querySelectorAll('.hot li').length>5", '真实热榜');

    // 待办
    await click('[data-a=tab][data-v=todo]');
    await js("(f=>{f.t.value='写报告 <i>';f.d.value='2020-01-02';f.requestSubmit()})(document.querySelector('.add'))");
    await txt('.todo', '写报告 <i>'); assert.ok(await js("!!document.querySelector('.todo .late')"), '过期标红');
    await js("document.querySelector('.add').t.value='没写完'; window.wb.home('todoAdd',{text:'另一条'})"); await until("document.querySelectorAll('.todo').length===2", '两条');
    assert.equal(await js("document.querySelector('.add').t.value"), '没写完', '刷新不丢正在输入的字');
    await click('.todo [data-a=check]'); await until("document.querySelectorAll('.todo.ok').length===1", '勾选');
    await click('.todo:not(.ok) [data-a=drop]'); await until("document.querySelectorAll('.todo').length===1", '删除');

    // 任务：产物、接着处理、失败、进行中
    const fish = saved().pet.fish;
    await js("window.wb.run({workspaceId:'demo',actionId:'demo:make'})");
    await click('[data-a=tab][data-v=done]'); await txt('.tasks', '我的 录音.mp3'); await txt('.say', 'Done!');
    assert.equal(saved().pet.fish, fish + 1, '完成任务得小鱼干');
    await click('[data-a=product]'); await txt('.hm-menu', 'Transcribe'); await shot('2-product');
    await js("[...document.querySelectorAll('.hm-menu button')].find(b=>b.textContent==='Transcribe').click()");
    await txt('.tasks', '我的 录音.mp3.txt');
    await js("window.wb.run({workspaceId:'demo',actionId:'demo:bad',command:'exit 3'})"); await txt('.tasks', '会失败 (failed)'); await txt('.say', "didn't work");
    await js("window.wb.run({workspaceId:'demo',actionId:'demo:slow'})"); await click('[data-a=tab][data-v=run]'); await txt('.tasks .rows', '慢动作');
    await click('[data-a=stop]'); await txt('.tasks', 'Nothing is running');
    assert.equal(Object.values(saved().days).reduce((a, b) => a + b), 3, '足迹 = 1 条待办 + 2 个任务'); await txt('.heat', 'Finished 3 task(s)');

    // 桌宠
    const before = saved().pet;
    await click('[data-a=feed]'); await sleep(200);
    const fed = saved().pet; assert.ok(fed.fish === before.fish - 1 && fed.food > before.food, '喂食');
    await click('[data-a=pat]'); await txt('.say', ''); await click('[data-a=dress]');
    await until("document.querySelectorAll('.hm-scn:disabled').length===2 && document.querySelectorAll('.hm-tile').length===10 && document.querySelector('.hm-prev .pv img')", '十个伙伴随便换，背景按等级解锁');
    assert.equal(await js("(m=>m.scrollWidth<=m.clientWidth+1)(document.querySelector('.hm-studio .store-modal-body'))"), true, '装扮窗口不横向溢出'); await shot('2b-dress');
    await js("[...document.querySelectorAll('.hm-tile')].find(b=>b.textContent.includes('Sock Corgi')).click()"); await until("document.querySelector('.cat .m-normal')?.src.includes('/corgi/') && document.querySelector('.hm-prev .m-normal').src.includes('/corgi/') && document.querySelector('.hm-tile[aria-pressed=true]').textContent.includes('Corgi')", '换成柯基，预览跟着变');
    const night = "document.querySelector('.hm-prev svg').innerHTML.includes('#2E3B48') && document.querySelector('.hm-scn svg').innerHTML.includes('#2E3B48')";
    assert.equal(await js(night), false);
    await click('#btnTheme'); await until(night, '切到深色，预览和缩略图跟着换'); await shot('2c-dress-dark');
    await click('#btnTheme'); await until(`!(${night})`, '切回浅色');
    await js("document.querySelector('.hm-input').value='豆豆'; [...document.querySelectorAll('.store-modal .btn')].find(b=>b.textContent==='Done').click()"); await txt('.ptag', '豆豆');

    // 音乐：能播、能拖、切页面不断
    await click('[data-a=musicPick]'); await txt('.mu b', '第二首'); await click('[data-a=skip]'); await txt('.mu b', '海边的傍晚'); await txt('.mu .sub', '歌手甲');
    await click('[data-a=play]'); await until("document.querySelector('.pp').getAttribute('aria-label')==='Pause' && document.querySelector('.tm .now').textContent!=='0:00'", '播放中');
    await js("(i=>{i.value=500;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))})(document.querySelector('.tm input'))");
    await until("/^0:3\\d/.test(document.querySelector('.tm .now').textContent)", '拖到一半'); await shot('3-music');
    await js("selectWorkspace('demo')"); assert.equal(await js("getComputedStyle(document.querySelector('.home')).display"), 'none'); await sleep(2500);
    assert.ok(await js("document.querySelectorAll('#cards .card').length===3"), '插件页照常');
    await click('#btnHome'); await until("parseInt(document.querySelector('.tm .now').textContent.slice(2))>=32", '离开期间没停'); await click('[data-a=play]');

    // 自动任务、快捷动作、改名
    await js("window.wb.autoSave({enabled:true,workspaceId:'demo',actionId:'demo:make',trigger:{type:'daily',time:'21:00',days:[0,1,2,3,4,5,6]}})"); await txt('.auto', 'Every day 21:00');
    await click('.auto .sw'); await until("document.querySelector('.auto .sw').getAttribute('aria-checked')==='false'", '关掉自动任务');
    await click('[data-a=quickEdit]'); await until("document.querySelectorAll('.hm-pick').length===4", '可选动作');
    await js("[...document.querySelectorAll('.hm-pick')].find(b=>b.textContent.includes('慢动作')).click()");
    await js("[...document.querySelectorAll('.store-modal .btn')].find(b=>b.textContent==='Save').click()"); await txt('.qa', '慢动作');
    await click('[data-a=rename]'); await js("(i=>{i.value='小明';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})(document.querySelector('.hi input'))"); await txt('.hi', '小明');
    await click('#btnTheme'); await shot('4-dark'); await click('#btnTheme');
    await win.webContents.reload(); await sleep(400); await until("document.querySelector('.hi h2')?.textContent.includes('小明')", '重开后还在');
    win.setSize(900, 600); await sleep(300); assert.equal(await js("document.documentElement.scrollWidth<=900 && document.querySelector('.home').scrollWidth<=document.querySelector('.home').clientWidth"), true, '最小窗口不横向溢出'); await shot('5-small');
    assert.deepEqual(errors.filter(e => !/Security Warning/.test(e)), []);
    console.log('PASS 个人首页'); code = 0;
  } catch (e) { console.error('FAIL', e); }
  app.exit(code);
});
