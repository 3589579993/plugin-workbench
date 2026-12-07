'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const APP_BUNDLE = path.join(__dirname, '..', 'app', 'YesPlayMusic.app');

sdk.main(async () => {
  const cmd = process.argv[2] || 'launch';

  if (cmd === 'info') {
    console.log('🎵 YesPlayMusic v3.1.1（macOS arm64 原生内置版）');
    console.log('GitHub：https://github.com/qier222/YesPlayMusic');
    console.log('本地应用包：' + APP_BUNDLE);
    console.log('状态：' + (fs.existsSync(APP_BUNDLE) ? '✓ 已就绪，点击「启动 YesPlayMusic 播放器」即可听歌' : '✗ 缺少应用包'));
    return;
  }

  if (cmd === 'reveal') {
    await sdk.request('openPath', { path: path.dirname(APP_BUNDLE) });
    console.log('已在访达中打开：' + path.dirname(APP_BUNDLE));
    return;
  }

  if (!fs.existsSync(APP_BUNDLE)) {
    throw new Error('未找到内置 YesPlayMusic.app：' + APP_BUNDLE);
  }
  if (process.platform !== 'darwin') {
    throw new Error('当前内置应用包为 macOS arm64 版本，非 macOS 系统请前往 GitHub 下载对应版本');
  }

  console.log('正在启动 YesPlayMusic v3.1.1…');
  spawnSync('xattr', ['-cr', APP_BUNDLE], { stdio: 'ignore' });
  const r = spawnSync('open', ['-a', APP_BUNDLE], { encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error('启动失败：' + (r.stderr || r.stdout || '未知错误'));
  }
  console.log('[OK] YesPlayMusic 已启动！');
});
