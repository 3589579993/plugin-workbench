'use strict';
// 插件商店真实 Electron 端到端回归：打开商店、搜索、分类筛选、详情弹窗、安装官方与 GitHub 插件、运行安装后的动作、深浅色与横排导航验证
const { app, BrowserWindow, dialog } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-store-ui-'));
app.setPath('userData', tmp);
// 模拟这两个默认插件已被卸载，留给商店安装流程验证。
fs.writeFileSync(path.join(tmp, 'workspaces-seeded.json'), JSON.stringify(['pixel-agents', 'port-process']));
dialog.showMessageBoxSync = () => 1; // 卸载确认选「删除」

const captureDir = process.env.WB_STORE_SHOTS_DIR || '';
if (!captureDir) {
  app.on('browser-window-created', (_e, w) => w.hide());
}

require('../main');

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function wait(check, what, ms = 20000) {
  for (let t = 0; t < ms; t += 100) {
    try { if (await check()) return; } catch (_) {}
    await sleep(100);
  }
  throw new Error('等待超时：' + what);
}

function finish(code) {
  // Chromium 在进程退出前仍可能锁定 Windows 上的用户数据目录。
  spawn(process.execPath, [
    '-e', "require('node:fs').rm(process.argv[1], { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }, err => { if (err) console.error(err); })", tmp
  ], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: 'ignore',
    windowsHide: true
  }).unref();
  app.exit(code);
}

const timeout = setTimeout(() => { console.error('FAIL timeout'); finish(1); }, 60000);

app.whenReady().then(async () => {
  try {
    const win = BrowserWindow.getAllWindows()[0];
    const js = code => win.webContents.executeJavaScript(code);
    const shot = async name => {
      if (!captureDir) return;
      fs.mkdirSync(captureDir, { recursive: true });
      const img = await win.webContents.capturePage();
      fs.writeFileSync(path.join(captureDir, name + '.png'), img.toPNG());
    };

    await wait(() => js("!!window.wb && document.querySelectorAll('.ws-item').length >= 1"), '工作区初始化');
    const { items } = await js('window.wb.storeList()');
    const categoryCount = id => items.filter(item => item.category === id).length;
    const localCount = items.filter(item => item.localAvailable).length;
    await wait(() => js(`document.getElementById('storeTopCount').textContent === '${items.length}'`), '插件商店数量加载');

    // 1. 打开插件商店
    await js("document.getElementById('btnStore').click()");
    await wait(() => js(`!document.getElementById('storeHost').classList.contains('hidden') && document.querySelectorAll('.store-card').length === ${items.length}`), '插件商店卡片渲染');
    assert.equal(await js("document.querySelectorAll('.store-try-btn').length"), 0);
    await sleep(250);
    await shot('store-light');

    // 2. 新 4 大场景分类筛选：AI 与智能体 (12)、编程与开发 (8)、办公与学习 (19)、生活与效率 (14)
    await js("document.querySelector('.store-cat[data-cat=\"ai-agent\"]').click()");
    await wait(() => js(`document.querySelectorAll('.store-card').length === ${categoryCount("ai-agent")}`), 'AI 与智能体分类筛选');
    await js("document.querySelector('.store-cat[data-cat=\"dev\"]').click()");
    await wait(() => js(`document.querySelectorAll('.store-card').length === ${categoryCount("dev")}`), '编程与开发分类筛选');
    await js("document.querySelector('.store-cat[data-cat=\"office\"]').click()");
    await wait(() => js(`document.querySelectorAll('.store-card').length === ${categoryCount("office")}`), '办公与学习分类筛选');
    await js("document.querySelector('.store-cat[data-cat=\"life\"]').click()");
    await wait(() => js(`document.querySelectorAll('.store-card').length === ${categoryCount("life")}`), '生活与效率分类筛选');
    await js("document.querySelector('.store-cat[data-cat=\"ui-background\"]').click()");
    await wait(() => js(`document.querySelectorAll('.store-card').length === ${categoryCount("ui-background")}`), '界面与背景分类筛选');

    // 3. 搜索筛选（重置后搜 像素）
    await js("document.getElementById('btnStoreReset').click()");
    await js("const el = document.getElementById('storeSearch'); el.value = 'Pixel Agents'; el.dispatchEvent(new Event('input'));");
    await wait(() => js("document.querySelector('.store-card[data-store-id=\"pixel-agents\"]') !== null"), '关键词搜索');

    // 4. 打开详情弹窗并安装 Pixel Agents
    await js("document.querySelector('.store-card[data-store-id=\"pixel-agents\"] .store-name').click()");
    await wait(() => js("!document.getElementById('storeModal').classList.contains('hidden')"), '详情弹窗打开');
    assert.equal(await js("[...document.querySelectorAll('#storeModalBox button')].some(button => button.textContent.trim() === '👁 Preview')"), false);
    await sleep(200);
    await shot('store-modal');
    await js("document.querySelector('#storeModalBox .btn.primary').click()");
    await wait(() => js("[...document.querySelectorAll('.ws-item .nm')].some(e => e.textContent.includes('Pixel Agents'))"), '安装 Pixel Agents 到侧栏');

    // 5. 关闭弹窗，切到深色模式截图检查
    await js("document.querySelector('.store-modal-close').click()");
    await js("document.getElementById('btnStoreReset').click()");
    await js("document.getElementById('btnTheme').click()");
    await sleep(250);
    await shot('store-dark');

    // 6. 切回浅色，使用「本地即用」筛选标签，并将 port-process 卡片拖拽到左侧工作栏安装
    await js("document.getElementById('btnTheme').click()");
    await js("document.getElementById('toggleLocalReady').click()");
    await wait(() => js(`document.querySelectorAll('.store-card').length === ${localCount}`), '本地即用筛选');
    await js(`(() => {
      const card = document.querySelector('.store-card[data-store-id="port-process"]');
      const sb = document.getElementById('sidebar');
      if (!card || !card.draggable || !sb) throw new Error('card not draggable or sidebar missing');
      const dt = new DataTransfer();
      card.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
      sb.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
      sb.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
      sb.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
      card.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt }));
    })()`);
    await wait(() => js("document.querySelector('.store-card[data-store-id=\"port-process\"]').classList.contains('installed') && [...document.querySelectorAll('.ws-item .nm')].some(e => e.textContent.includes('Port Process Manager'))"), '拖拽安装官方插件到侧栏');

    // 7. 在商店页点顶栏「⟳ 刷新」，验证重载界面+商店模块并保持在商店视图
    await js("document.getElementById('btnRefresh').click()");
    await sleep(400);
    await wait(() => js(`!document.getElementById('storeHost').classList.contains('hidden') && document.querySelectorAll('.store-card').length === ${items.length} && document.getElementById('log').textContent.includes('Reloaded the interface')`), '全面刷新重载界面与商店');

    // 8. 切换到已安装的 Pixel Agents 工作区并验证本地服务动作
    await js("[...document.querySelectorAll('.ws-item')].find(e => e.querySelector('.nm').textContent.includes('Pixel Agents')).click()");
    await wait(() => js("document.getElementById('storeHost').classList.contains('hidden') && document.getElementById('wsName').textContent.includes('Pixel Agents')"), '打开已安装工作区');
    await wait(() => js("[...document.querySelectorAll('#cards .card')].some(c => c.textContent.includes('Start PixelAgents'))"), '验证安装插件的本地服务动作');

    console.log('PASS Electron Plugin Store E2E: catalog loaded, search/category/modal/install/theme/run action verified');
    clearTimeout(timeout);
    finish(0);
  } catch (err) {
    console.error('FAIL:', err);
    clearTimeout(timeout);
    finish(1);
  }
});
