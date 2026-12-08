'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sdk = require(process.env.WB_SDK_PATH);

const EXE = process.platform === 'win32' ? '.exe' : '';
const BIN_DIR = path.join(__dirname, '..', 'bin');
const BIN = path.join(BIN_DIR, 'yt-dlp' + EXE);
const BROWSERS = ['chrome', 'edge', 'firefox', 'safari', 'brave'];

const cfgPath = () => sdk.dataFile('config.json');
function loadCfg() {
  try { return JSON.parse(fs.readFileSync(cfgPath(), 'utf8')) || {}; } catch (_) { return {}; }
}
function saveCfg(patch) {
  fs.writeFileSync(cfgPath(), JSON.stringify({ ...loadCfg(), ...patch }, null, 2), 'utf8');
}

function getSaveDir() {
  const { dir } = loadCfg();
  if (dir && fs.existsSync(dir)) return dir;
  const fallback = path.join(os.homedir(), 'Downloads', 'yt-dlp');
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

/** 优先用插件自带的 ffmpeg，其次用系统里装的；返回所在目录，没有则返回空 */
function ffmpegDir() {
  const dirs = [process.arch === 'arm64' ? BIN_DIR : '', ...String(process.env.PATH || '').split(path.delimiter), '/opt/homebrew/bin', '/usr/local/bin'];
  return dirs.find(d => d && ['ffmpeg', 'ffprobe'].every(n => fs.existsSync(path.join(d, n + EXE)))) || '';
}

function commonArgs(ffmpeg) {
  // YouTube 解析需要 JS 运行环境：工作台自身就能当 Node 用（环境里已有 ELECTRON_RUN_AS_NODE）
  const args = ['--no-playlist', '--js-runtimes', 'node:' + process.execPath];
  if (ffmpeg) args.push('--ffmpeg-location', ffmpeg);
  const { browser } = loadCfg();
  if (BROWSERS.includes(browser)) args.push('--cookies-from-browser', browser);
  return args;
}

async function askUrl() {
  const raw = await sdk.request('input', {
    title: '输入视频链接',
    message: '粘贴 B站 / YouTube / 抖音等视频页面链接（整段分享文字也可以）：'
  });
  if (!raw || !String(raw).trim()) { sdk.cancelled(); return ''; }
  const found = String(raw).match(/https?:\/\/[^\s"'<>，。】）]+/i);
  if (!found) throw new Error('没有找到视频链接，请粘贴以 http 或 https 开头的网址');
  return found[0];
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'download-video';
  if (process.platform !== 'darwin') throw new Error('内置 yt-dlp 引擎需要 macOS');
  if (!fs.existsSync(BIN)) throw new Error('未找到内置 yt-dlp 引擎：' + BIN);

  if (cmd === 'pick-dir') {
    const dir = await sdk.request('folder', { title: '选择视频下载保存目录' });
    if (!dir) return sdk.cancelled();
    saveCfg({ dir });
    console.log('✓ 已设置下载保存目录：' + dir);
    return;
  }

  if (cmd === 'open-dir') {
    const dir = getSaveDir();
    await sdk.request('openPath', { path: dir });
    console.log('已打开下载目录：' + dir);
    return;
  }

  if (cmd === 'login-source') {
    const value = await sdk.request('input', {
      title: '使用浏览器登录状态',
      message: '填浏览器名（' + BROWSERS.join(' / ') + '），下载时会读取它的登录信息，用你的账号访问视频网站。留空表示不使用。',
      defaultValue: loadCfg().browser || ''
    });
    if (value == null) return sdk.cancelled();
    const browser = String(value).trim().toLowerCase();
    if (browser && !BROWSERS.includes(browser)) throw new Error('不支持的浏览器：' + browser);
    saveCfg({ browser });
    console.log(browser
      ? '✓ 之后下载会使用 ' + browser + ' 的登录状态。请先在其中登录视频网站；首次下载时系统可能弹出钥匙串授权。'
      : '✓ 已关闭，下载不再读取浏览器登录状态。');
    return;
  }

  const url = await askUrl();
  if (!url) return;
  const dir = getSaveDir();
  const ffmpeg = ffmpegDir();
  const { browser } = loadCfg();
  const common = commonArgs(ffmpeg);
  const out = ['-o', path.join(dir, '%(title).150B [%(id)s].%(ext)s'), '--newline'];

  console.log('目标链接：' + url);
  console.log('保存目录：' + dir);
  console.log('登录状态：' + (browser ? '使用 ' + browser : '未使用'));
  if (!ffmpeg) console.log('提示：未找到 ffmpeg，无法合并音画，部分网站（如 B站）会下载失败或画质较低。');
  console.log('────────────────────────────────────────────────────');

  const jobs = {
    'list-formats': [['-F'], ''],
    'download-audio': [ffmpeg
      ? ['-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '0', ...out]
      : ['-f', 'ba/b', ...out], '✓ 音频下载完成，保存至：' + dir],
    'download-subs': [['--skip-download', '--write-subs', '--write-auto-subs', '--sub-langs', 'zh-Hans,zh-CN,zh,en.*', ...out], '✓ 字幕任务完成（视频没有字幕时不会生成文件），保存至：' + dir],
    'download-video': [ffmpeg
      ? ['-f', 'bv*+ba/b', '-S', 'res,vcodec:h264,acodec:aac', '--merge-output-format', 'mp4/mkv', ...out]
      : ['-f', 'b[ext=mp4]/b', ...out], '✓ 视频下载完成，保存至：' + dir]
  };
  const job = jobs[cmd];
  if (!job) throw new Error('未知操作：' + cmd);
  try {
    await sdk.run(BIN, [...common, ...job[0], '--', url]);
  } catch (error) {
    if (!browser) console.log('提示：若上面显示 412、403 或要求登录，请先在浏览器登录该网站，再点「🔑 使用浏览器登录状态」后重试。');
    throw error;
  }
  if (job[1]) console.log(job[1]);
});
