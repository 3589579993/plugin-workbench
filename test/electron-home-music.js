'use strict';
// 真实 Electron 回归：首页音乐模块连 YesPlayMusic（用假的本地服务）
const { app, BrowserWindow, Notification, net } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-ypm-'));
app.setPath('userData', tmp);
Notification.isSupported = () => false;
net.fetch = async () => new Response('{"items":[]}');
const d = path.join(tmp, 'workspaces', 'yesplaymusic'); fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify({ id: 'yesplaymusic', version: '99.0.0', name: 'YesPlayMusic', icon: '🎵', actions: [{ id: 'launch', title: '启动', command: 'echo ok' }] }));
fs.writeFileSync(path.join(tmp, 'workspaces-initialized'), '');
const shots = process.env.WB_SHOTS_DIR || '', sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.error('FAIL timeout'); app.exit(1); }, 60000);
(async () => {
  const f = await require('./lib/fake-ypm').fakeYpm();
  process.env.WB_YPM_PORT = f.port;
  f.s.auth = true;                                           // 先当作没连上
  require('../main');
  await app.whenReady();
  let code = 1;
  try {
    await sleep(800);
    const win = BrowserWindow.getAllWindows()[0], errors = [];
    win.webContents.setBackgroundThrottling(false);
    win.webContents.on('console-message', e => { if (e.level === 'error') errors.push(e.message); });
    const js = c => win.webContents.executeJavaScript(c);
    const until = async (c, what) => { for (let i = 0; i < 100; i++) { try { if (await js(c)) return; } catch (_) {} await sleep(80); } throw Error('等待超时：' + what + '｜' + await js("document.querySelector('[data-m=music]')?.innerText")); };
    const click = a => js(`document.querySelector('[data-m=music] [data-a=${a}]').click()`);
    const txt = t => until(`document.querySelector('[data-m=music]')?.innerText.includes(${JSON.stringify(t)})`, t);
    const shot = async n => { if (!shots) return; await sleep(500); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
    const fits = async w => assert.equal(await js("(x=>x.scrollHeight<=x.clientHeight+1&&x.scrollWidth<=x.clientWidth+1)(document.querySelector('[data-m=music]>.in'))"), true, w + '不溢出');
    const sizes = async n => { for (const z of ['S', 'M']) { await js(`window.wb.home('state').then(r=>{const l=r.value.layout;const it=(l.items||l).find(x=>x.m==='music'||x.id==='music');it.s='${z}';it.size!==undefined&&(it.size='${z}');return window.wb.home('setLayout',l)}).then(()=>document.getElementById('btnHome').click())`); await js("location.reload()").catch(() => {}); await sleep(1500); await until("document.querySelector('[data-m=music] .in')?.innerText.length>5 && !document.querySelector('[data-m=music]').innerText.includes('正在连接')", '重画'); await shot(n + z); await fits(n + z); } };
    await txt('token'); await shot('0-auth');
    f.s.auth = false; f.s.empty = true; await txt('nothing queued');
    f.s.empty = false; await txt('晴天 <b>'); await txt('周杰伦');
    await until("document.querySelector('.mu .cov').style.background.includes('data:image')", '封面');
    await until("document.querySelector('.tm .len').textContent==='4:00'", '时长');
    await click('play'); await sleep(400); assert.equal(f.s.playing, false); await until("document.querySelector('.pp').getAttribute('aria-label')==='Play'", '暂停了');
    await click('play'); await sleep(400); assert.equal(f.s.playing, true);
    await js("(i=>{i.value=500;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))})(document.querySelector('.tm input'))"); await sleep(400); assert.equal(f.s.pos, 120);
    await click('skip'); await txt('第二首歌'); await click('prev'); await txt('晴天');
    await click('musicMenu'); await until("document.querySelectorAll('.hm-menu button').length===5", '菜单'); await shot('1-menu');
    await js("[...document.querySelectorAll('.hm-menu button')].find(b=>b.textContent.includes('第二首歌')).click()"); await txt('第二首歌');
    await sizes('2-song-');
    await click('musicMenu'); await until("document.querySelector('.hm-menu')", '菜单'); await js("[...document.querySelectorAll('.hm-menu button')].find(b=>b.textContent.includes('local music')).click()");
    await txt('Choose music folder'); await sleep(300); assert.equal(f.s.playing, false, '换来源时那边暂停');
    await js("location.reload()").catch(() => {}); await sleep(1000); await txt('Choose music folder'); await sizes('3-local-');
    await click('musicSrc'); await txt('第二首歌');
    await f.close(); await txt('Not connected'); await sizes('4-off-');
    assert.deepEqual(errors.filter(e => !/Security Warning/.test(e)), []);
    console.log('PASS 首页 YesPlayMusic'); code = 0;
  } catch (e) { console.error('FAIL', e); }
  app.exit(code);
})();
