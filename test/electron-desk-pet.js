'use strict';
// 真实 Electron 回归：桌面桌宠（透明小窗、点开工作台、吃文件进存储箱、开关）+ 首页存储箱
const { app, BrowserWindow, Notification, net } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-desk-'));
app.setPath('userData', tmp);
Notification.isSupported = () => false;
net.fetch = async () => new Response('{"items":[]}');
const files = path.join(tmp, '素材'); fs.mkdirSync(files);
const video = path.join(files, '周会 录像.mp4'), note = path.join(files, '读书笔记.txt');
fs.writeFileSync(video, Buffer.alloc(3.2e6)); fs.writeFileSync(note, 'hello');
const d = path.join(tmp, 'workspaces', 'demo'); fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify({ id: 'demo', name: '测试插件', icon: '🧪', actions: [{ id: 'up', title: '转大写', accepts: ['txt'], script: 'u.js' }] }));
fs.writeFileSync(path.join(d, 'u.js'), "const sdk=require(process.env.WB_SDK_PATH),fs=require('fs');sdk.main(async()=>{const f=await sdk.request('file',{});fs.writeFileSync(f+'.up.txt',fs.readFileSync(f,'utf8').toUpperCase());console.log('已保存：'+f+'.up.txt')})");
fs.writeFileSync(path.join(tmp, 'workspaces-initialized'), '');
const shots = process.env.WB_SHOTS_DIR || '', sleep = ms => new Promise(r => setTimeout(r, ms));
require('../main');
setTimeout(() => { console.error('FAIL timeout'); app.exit(1); }, 60000);
app.whenReady().then(async () => {
  let code = 1;
  try {
    const find = f => BrowserWindow.getAllWindows().find(w => f(w.webContents.getURL()));
    const until = async (fn, what) => { for (let i = 0; i < 120; i++) { try { if (await fn()) return; } catch (_) {} await sleep(80); } throw Error('等待超时：' + what); };
    await until(() => find(u => u.endsWith('desk-pet.html')), '桌宠窗口出现');
    const main = find(u => u.endsWith('index.html')), pet = find(u => u.endsWith('desk-pet.html')), errors = [];
    for (const w of [main, pet]) { w.webContents.setBackgroundThrottling(false); w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(e.message); }); }
    const { pageJs } = require('./lib/page-js'), js = pageJs(main.webContents), pj = pageJs(pet.webContents);
    const home0 = (op, arg) => js(`window.wb.home(${JSON.stringify(op)},${JSON.stringify(arg)}).then(r=>r.ok)`);
    const shot = async (w, n) => { if (!shots) return; await sleep(400); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    await until(() => pj("[...document.querySelectorAll('.pa img')].length===5 && [...document.querySelectorAll('.pa img')].every(i=>i.complete&&i.naturalWidth>0)"), '桌宠五张图都加载了');
    assert.equal(await pj("document.querySelector('.cat').dataset.mood"), 'normal', '刚出现时醒着（夜里一分钟后才睡）');
    assert.ok(pet.isAlwaysOnTop(), '默认总在最前'); assert.equal(pet.isFocused(), false, '出现时不抢焦点');
    const [px, py] = pet.getPosition(), wa = require('electron').screen.getPrimaryDisplay().workArea;
    assert.ok(px > wa.x + wa.width / 2 && py > wa.y + wa.height / 2, '默认在右下角');
    await until(() => js("document.querySelectorAll('[data-m=inbox]').length===1 && document.querySelector('[data-m=inbox]').innerText.includes('Drop files on')"), '首页有空的存储箱（默认小尺寸）');
    await js("window.wb.home('state').then(r=>{const l=r.value.layout;l.items.find(x=>x.m==='inbox').s='M';return window.wb.home('setLayout',l)})");
    await until(() => js("document.querySelector('[data-m=inbox]').innerText.includes('on the desktop')"), '换成中尺寸');

    // 拖文件到身上：张嘴；拿不到路径的（比如网页里拖来的）会摇头
    await pj("(()=>{const t=new DataTransfer();t.items.add(new File(['x'],'a.txt'));window.dispatchEvent(new DragEvent('dragenter',{dataTransfer:t,bubbles:true}))})()");
    await until(() => pj("document.querySelector('.cat').dataset.mood==='eat' && getComputedStyle(document.querySelector('.m-eat')).opacity==='1' && getComputedStyle(document.querySelector('.m-normal')).opacity==='0'"), '张嘴'); await shot(pet, '1-open');
    await pj("(()=>{const t=new DataTransfer();t.items.add(new File(['x'],'a.txt'));window.dispatchEvent(new DragEvent('drop',{dataTransfer:t,bubbles:true,cancelable:true}))})()");
    await until(() => pj("document.querySelector('.say').textContent===\"I can't eat this\" && document.querySelector('.cat').dataset.mood==='sad'"), '吃不了就难过'); await shot(pet, '1b-sad');

    // 真的喂进去（路径由预加载换好）
    main.hide();
    const r = await pj(`window.desk.feed(${JSON.stringify([video, note, files])})`);
    assert.deepEqual(r.added, ['周会 录像.mp4', '读书笔记.txt']); assert.equal(r.skipped[0].why, 'Folders cannot go in');
    await until(() => js("document.querySelectorAll('[data-m=inbox] .rows li').length===2"), '存储箱里有两个');
    // 吃的动作
    // 走两步：窗口真的挪了，走完回到原来的神态
    await pj("window.desk.walk(1)"); const [wx] = pet.getPosition(); assert.notEqual(wx, px, '走动时窗口挪了');
    await home0('deskSet', { walk: false }); assert.equal(await pj("window.desk.walk(1)"), null, '关掉“到处走走”就不走');
    await pj("document.querySelector('.cat').dataset.mood='happy'"); await shot(pet, '2-happy');

    // 点桌宠：主窗口回来，并且在首页
    await js("selectWorkspace('demo')"); await sleep(200);
    const b = await pj("(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector('.cat').getBoundingClientRect())");
    pet.webContents.sendInputEvent({ type: 'mouseDown', x: b[0], y: b[1], button: 'left', clickCount: 1 });
    pet.webContents.sendInputEvent({ type: 'mouseUp', x: b[0], y: b[1], button: 'left', clickCount: 1 });
    await until(() => main.isVisible() && js("document.documentElement.dataset.view==='home'"), '点桌宠打开工作台首页');

    // 存储箱：处理（只列对口的插件）、文件被删
    await js("document.querySelectorAll('[data-m=inbox] [data-a=inboxGo]')[1].click()"); await until(() => js("!!document.querySelector('.hm-menu')"), '菜单');
    assert.ok((await js("document.querySelector('.hm-menu').innerText")).includes('No plugin can handle it yet'), '视频没有对口插件');
    await js("document.querySelector('.hm-menu button').click()"); await sleep(200);
    await js("document.getElementById('btnHome').click()"); await sleep(300);
    await js("document.querySelector('[data-m=inbox] [data-a=inboxGo]').click()"); await until(() => js("!!document.querySelector('.hm-menu')"), '菜单');
    await shot(main, '3-inbox-menu');
    await js("[...document.querySelectorAll('.hm-menu button')].find(b=>b.textContent==='转大写').click()");
    await until(() => fs.existsSync(note + '.up.txt'), '交给插件处理'); assert.equal(fs.readFileSync(note + '.up.txt', 'utf8'), 'HELLO');
    await until(() => js("document.querySelector('[data-m=inbox]').innerText.includes('Sent to: 转大写')"), '记下交给过谁');
    fs.unlinkSync(video); await js("window.dispatchEvent(new Event('focus'))");
    await until(() => js("document.querySelector('[data-m=inbox] .gone')?.innerText.includes('Original file is gone')"), '文件被删');
    await shot(main, '4-inbox');

    // 开关：只在首页 → 窗口没了；再打开 → 回来，位置记住
    const home = (op, arg) => js(`window.wb.home(${JSON.stringify(op)},${JSON.stringify(arg)}).then(r=>r.ok)`);
    await home('deskSet', { on: false }); await until(() => !find(u => u.endsWith('desk-pet.html')), '藏起来');
    await home('deskSet', { on: true }); await until(() => find(u => u.endsWith('desk-pet.html')), '回来');
    for (const z of ['S', 'M', 'T', 'L']) {
      await js(`window.wb.home('state').then(r=>{const l=r.value.layout;l.items.find(x=>x.m==='inbox').s='${z}';return window.wb.home('setLayout',l)})`); await sleep(500);
      assert.equal(await js("(x=>x.scrollWidth<=x.clientWidth+1)(document.querySelector('[data-m=inbox]>.in'))"), true, z + ' 不横向溢出');
    }
    assert.deepEqual(errors.filter(e => !/Security Warning/.test(e)), []);
    console.log('PASS 桌面桌宠'); code = 0;
  } catch (e) { console.error('FAIL', e); }
  app.exit(code);
});
