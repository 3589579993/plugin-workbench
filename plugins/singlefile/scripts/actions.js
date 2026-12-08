'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sdk = require(process.env.WB_SDK_PATH);

const VENDOR = path.join(__dirname, '..', 'app', 'vendor_modules');
const CLI = path.join(VENDOR, 'single-file-cli', 'single-file-node.js');

/** 依赖随包放在 vendor_modules（node_modules 会被 .gitignore 忽略）；ESM 不认 NODE_PATH，所以启动前补一个 node_modules 链接 */
function linkModules() {
  const link = path.join(path.dirname(VENDOR), 'node_modules');
  if (fs.existsSync(link)) return;
  fs.rmSync(link, { force: true });
  fs.symlinkSync(process.platform === 'win32' ? VENDOR : 'vendor_modules', link, 'junction');
}

function archiveDir() {
  const dir = path.join(process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data'), 'archives');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function findBrowser() {
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Arc.app/Contents/MacOS/Arc'
  ];
  return candidates.find(p => fs.existsSync(p)) || '';
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'clip-url';

  if (cmd === 'open-dir') {
    const dir = archiveDir();
    await sdk.request('openPath', { path: dir });
    console.log('已打开离线剪藏档案库：' + dir);
    return;
  }

  if (cmd === 'list-clips') {
    const dir = archiveDir();
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort().reverse();
    if (!files.length) {
      console.log('档案库暂无剪藏文件，请先点击「🗂️ 剪藏网页为离线 HTML」。');
      return;
    }
    console.log(`共 ${files.length} 份离线剪藏网页（目录：${dir}）：`);
    files.forEach((f, i) => {
      const sz = (fs.statSync(path.join(dir, f)).size / 1024).toFixed(1);
      console.log(`  ${i + 1}. ${f} (${sz} KB)`);
    });
    return;
  }

  const raw = await sdk.request('input', {
    title: '输入要离线剪藏的网页链接',
    message: '粘贴 http/https 网址（如文章、攻略、文档页）：'
  });
  if (!raw || !String(raw).trim()) return sdk.cancelled();
  let url = String(raw).trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  const dir = archiveDir();
  const safeHost = url.replace(/^https?:\/\//i, '').replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, '_').slice(0, 48);
  const stamp = new Date().toISOString().replace(/[:.T]/g, '-').slice(0, 19);
  const outFile = path.join(dir, `${stamp}_${safeHost}.html`);

  const browser = findBrowser();
  const args = [CLI, url, outFile];
  if (browser) args.push('--browser-executable-path', browser);

  console.log('目标网页：' + url);
  console.log('输出文件：' + outFile);
  if (browser) console.log('使用浏览器内核：' + browser);

  linkModules();
  await sdk.run(process.execPath, args, {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', NODE_PATH: VENDOR }
  });
  if (!fs.existsSync(outFile)) throw new Error('剪藏未生成文件，请检查网址是否可访问');
  console.log('✓ 网页离线剪藏完成：' + outFile);
});
