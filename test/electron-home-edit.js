'use strict';
// 真实 Electron 回归：自定义首页（拖动、改大小、增删、模板、取消/保存、插件自带模块）
const { app, BrowserWindow, Notification, net } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-homeedit-'));
app.setPath('userData', tmp);
Notification.isSupported = () => false;
const ws = id => path.join(tmp, 'workspaces', id);
net.fetch = async () => new Response(JSON.stringify({ items: [...Array(20)].map((_, i) => ({ title: '热榜标题第 ' + (i + 1) + ' 条内容', url: 'https://example.com/' })) }));
fs.mkdirSync(ws('demo'), { recursive: true });
fs.writeFileSync(path.join(ws('demo'), 'manifest.json'), JSON.stringify({ id: 'demo', name: '测试插件', icon: '🧪', home: [{ id: 'card', title: '我的卡片', entry: 'card.html', sizes: ['S', 'M'] }, { id: 'bad', entry: '../x.html' }],
  actions: [{ id: 'hi', title: '打招呼', command: 'echo hello-home' }] }));
fs.writeFileSync(path.join(ws('demo'), 'card.html'), `<body style="margin:16px;font:14px sans-serif"><div id="t">等待</div><script>
addEventListener('message',e=>{const m=e.data;if(m.type==='host-init'){t.textContent='你好 '+m.workspace.name+' '+m.home.size;window.go=()=>{parent.postMessage({type:'run',actionId:'other:x'},'*');parent.postMessage({type:'run',actionId:m.actions[0].id},'*')}}if(m.type==='output'&&/hello-home/.test(m.text))t.textContent='收到输出'});parent.postMessage({type:'ready'},'*')</script>`);
for (const p of ['pqina-flip', 'meteocons']) fs.cpSync(path.join(__dirname, '../plugins', p), ws(p), { recursive: true });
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
    const until = async (c, what) => { for (let i = 0; i < 120; i++) { try { if (await js.raw(c)) return; } catch (_) {} await sleep(80); } throw Error('等待超时：' + what); };
    const shot = async n => { if (!shots) return; await sleep(700); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
    const click = s => js(`document.querySelector(${JSON.stringify(s)}).click()`);
    const press = t => js(`[...document.querySelectorAll('.tools button,.store-modal button')].find(b=>b.textContent===${JSON.stringify(t)}).click()`);
    const order = () => js("[...document.querySelectorAll('.home .w')].sort((a,b)=>a.style.order-b.style.order).map(a=>a.dataset.m+'/'+a.dataset.s).join(' ')");
    const saved = () => JSON.parse(fs.readFileSync(path.join(tmp, 'home.json'))).layout;
    const center = m => js(`(r=>[Math.round(r.left+r.width/2),Math.round(r.top+r.height*.3)])(document.querySelector('[data-m="${m}"]').getBoundingClientRect())`);
    const mouse = (type, [x, y]) => win.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1, modifiers: ['leftButtonDown'] });
    await until("document.querySelectorAll('.home .w').length===9 && document.querySelector('.qa,.quick .none')", '首页');
    const first = await order(); assert.equal(first, 'tasks/L pet/T hot/T pipes/W quick/M music/M heat/M inbox/S auto/S');
    for (const t of ['交软件工程作业', '整理实验截图', '复习第三章']) await js(`window.wb.home('todoAdd',{text:'${t}'})`);

    // 拖动
    await click('[data-a=edit]'); await until("document.querySelectorAll('.ed').length===9", '进入编辑'); await shot('1-edit');
    const a = await center('music'), b = await center('pet');
    mouse('mouseMove', a); mouse('mouseDown', a);
    // 先挪一点开始拖，再直接跳到桌宠上：一路慢慢拖会先后碰到中间的模块，换几次取决于时机（以前偶发失败的原因）
    mouse('mouseMove', [a[0] + 10, a[1] + 10]); await sleep(60); mouse('mouseMove', b); await sleep(80);
    assert.ok(await js("!!document.querySelector('.w.drag')"), '拖着'); await shot('2-drag');
    mouse('mouseUp', b); await until("!document.querySelector('.w.drag')", '松手');
    assert.ok(/^tasks\/L (music\/M pet\/T|pet\/T music\/M) hot\/T/.test(await order()), await order());   // 换完后页面重排，松手时可能又落在桌宠上：在它前后都算拖到了
    // 键盘、改大小、移除，然后取消：全部还原
    await js("document.querySelector('[data-m=heat] .ed').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))"); assert.ok(/heat\/M auto\/S$/.test(await order()), await order());
    await click('[data-a=edSize][data-v=tasks][data-s=XL]'); await until("document.querySelectorAll('.kan section').length===3", '任务板');
    await click('[data-a=edRemove][data-v=hot]'); assert.ok(!/hot/.test(await order()));
    await press('Cancel'); await until("!document.querySelector('.ed')", '退出'); assert.equal(await order(), first); assert.equal(saved(), null);
    await click('[data-a=edit]'); await js("dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.equal(await js("!!document.querySelector('.ed')"), false);

    // 5 套模板：都不溢出
    for (const [i, t] of (await js('HomeLayout.TEMPLATES')).entries()) {
      await click('[data-a=edit]'); await press('Templates'); await until("document.querySelectorAll('.hm-tpl').length===5", '模板窗口'); if (!i) await shot('3-templates');
      await js(`document.querySelectorAll('.hm-tpl')[${i}].click()`); await press('Done'); await until("!document.querySelector('.ed')", '保存模板');
      assert.equal(await order(), t.items.map(x => x.m + '/' + x.s).join(' ')); assert.deepEqual(saved().items, t.items);
      await sleep(300);
      assert.equal(await js("[...document.querySelectorAll('.home .in')].filter(x=>x.scrollHeight>x.clientHeight+1||x.scrollWidth>x.clientWidth+1).map(x=>x.className).join()"), '', t.name + '没有溢出');
      await shot('4-' + t.id);
    }
    // 待办小尺寸也能添加
    await js("window.wb.home('setLayout',{items:[{m:'tasks',s:'S'},{m:'quick',s:'S'},{m:'瞎写',s:'S'}]})"); await until("document.querySelectorAll('.home .w').length===2", '只剩两个');
    await click('[data-a=todoNew]'); await js("document.querySelector('.hm-input').value='小尺寸待办'"); await press('Add'); await until("/小尺寸待办/.test(document.querySelector('.tasks').textContent)", '添加待办');

    // 插件自带模块
    await click('[data-a=edit]'); await press('Add module'); await until("document.querySelectorAll('.hm-pick').length===12", '模块库'); await shot('5-library');
    for (const t of ['我的卡片', 'Flip', '天气挂件', 'Pet', 'Music']) await js(`[...document.querySelectorAll('.hm-pick')].find(b=>b.textContent.includes('${t}')).click()`);
    await press('OK'); await press('Done'); await until("!document.querySelector('.ed') && document.querySelectorAll('.home .w iframe').length===3", '小窗口');
    const inner = async () => { const f = win.webContents.mainFrame.framesInSubtree.find(x => /card\.html/.test(x.url)); return f ? f.executeJavaScript("document.getElementById('t').textContent") : ''; };
    for (let i = 0; i < 60 && !/你好 测试插件 S/.test(await inner()); i++) await sleep(100);
    await win.webContents.mainFrame.framesInSubtree.find(x => /card\.html/.test(x.url)).executeJavaScript('go()');
    for (let i = 0; i < 60 && await inner() !== '收到输出'; i++) await sleep(100);
    assert.equal(await inner(), '收到输出', '插件模块能运行自己的动作并收到结果');
    const f = win.webContents.mainFrame.framesInSubtree.find(x => /card\.html/.test(x.url));
    assert.equal(await f.executeJavaScript("(()=>{try{return parent.document.title}catch(e){return 'blocked'}})()"), 'blocked');
    await sleep(2500); await shot('6-plugin');
    await js("document.getElementById('btnTheme').click()"); await shot('7-dark'); await js("document.getElementById('btnTheme').click()");
    const last = await order(); win.webContents.reload(); await sleep(600); await until("document.querySelectorAll('.home .w').length===7", '重开'); assert.equal(await order(), last);
    // 卸载后藏起来，装回来还在
    fs.renameSync(ws('demo'), path.join(tmp, 'demo-off')); await js("refresh().then(()=>window.wb.home('setName','小明'))"); await until("document.querySelectorAll('.home .w').length===6", '卸载后隐藏');
    fs.renameSync(path.join(tmp, 'demo-off'), ws('demo')); await js("refresh().then(()=>window.wb.home('setName','小红'))"); await until("document.querySelectorAll('.home .w').length===7", '装回来'); assert.equal(await order(), last);
    // 全部移除
    await click('[data-a=edit]'); while (await js("!!document.querySelector('[data-a=edRemove]')")) await click('[data-a=edRemove]');
    await press('Done'); await until("!document.querySelector('.ed') && !!document.querySelector('.blank')", '空首页'); await click('[data-a=edAdd]'); await until("!!document.querySelector('.hm-pick')", '空首页也能添加');
    win.setSize(900, 600); await sleep(200); assert.ok(await js("document.querySelector('.home').scrollWidth<=document.querySelector('.home').clientWidth"), '最小窗口不溢出');
    assert.deepEqual(errors.filter(e => !/Security Warning|open-meteo|ERR_|Permissions/.test(e)), []);
    console.log('PASS 自定义首页'); code = 0;
  } catch (e) { console.error('FAIL', e); }
  app.exit(code);
});
