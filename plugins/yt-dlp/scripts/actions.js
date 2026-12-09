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
    title: 'Enter Video Link',
    message: 'Paste video page links such as station B / YouTube / shivering (the entire share text can also be):'
  });
  if (!raw || !String(raw).trim()) { sdk.cancelled(); return ''; }
  const found = String(raw).match(/https?:\/\/[^\s"'<>，。】）]+/i);
  if (!found) throw new Error('No video links found. Paste addresses starting with https or https');
  return found[0];
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'download-video';
  if (process.platform !== 'darwin') throw new Error('built-in yt-dlp engine needs macos');
  if (!fs.existsSync(BIN)) throw new Error('No built-in yt-dlp engine found:' + BIN);

  if (cmd === 'pick-dir') {
    const dir = await sdk.request('folder', { title: 'Select Video Download Saved Directory' });
    if (!dir) return sdk.cancelled();
    saveCfg({ dir });
    console.log('* Downloaded save directory set up:' + dir);
    return;
  }

  if (cmd === 'open-dir') {
    const dir = getSaveDir();
    await sdk.request('openPath', { path: dir });
    console.log('Open download directory:' + dir);
    return;
  }

  if (cmd === 'login-source') {
    const value = await sdk.request('input', {
      title: 'Use browser login status',
      message: 'Filled browser name (' + BROWSERS.join(' / ') + ') If you download, you will read its login information and use your account to access the video site. Leave space to indicate that it is not used.',
      defaultValue: loadCfg().browser || ''
    });
    if (value == null) return sdk.cancelled();
    const browser = String(value).trim().toLowerCase();
    if (browser && !BROWSERS.includes(browser)) throw new Error('Unsupported browser:' + browser);
    saveCfg({ browser });
    console.log(browser
      ? 'Downloads will be used after ' + browser + ' login status. Please log into the video site first; the system may eject a key string authorization when you download it for the first time.'
      : '* Closed, downloads do not read browser login status.');
    return;
  }

  const url = await askUrl();
  if (!url) return;
  const dir = getSaveDir();
  const ffmpeg = ffmpegDir();
  const { browser } = loadCfg();
  const common = commonArgs(ffmpeg);
  const out = ['-o', path.join(dir, '%(title).150B [%(id)s].%(ext)s'), '--newline'];

  console.log('Target link:' + url);
  console.log('Cannot initialise Evolution\'s mail component:' + dir);
  console.log('Login status:' + (browser ? 'Use ' + browser : 'Not used'));
  if (!ffmpeg) console.log('Note: No ffmpeg found, it is not possible to merge audio drawings, some sites (e.g., station B) fail to download or are of low quality.');
  console.log('────────────────────────────────────────────────────');

  const jobs = {
    'list-formats': [['-F'], ''],
    'download-audio': [ffmpeg
      ? ['-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '0', ...out]
      : ['-f', 'ba/b', ...out], 'Audio download completed, saved to:' + dir],
    'download-subs': [['--skip-download', '--write-subs', '--write-auto-subs', '--sub-langs', 'zh-Hans,zh-CN,zh,en.*', ...out], 'Subtitles completed (do not generate files without subtitles), saved to:' + dir],
    'download-video': [ffmpeg
      ? ['-f', 'bv*+ba/b', '-S', 'res,vcodec:h264,acodec:aac', '--merge-output-format', 'mp4/mkv', ...out]
      : ['-f', 'b[ext=mp4]/b', ...out], '* Video download completed and saved to:' + dir]
  };
  const job = jobs[cmd];
  if (!job) throw new Error('Unknown operation:' + cmd);
  try {
    await sdk.run(BIN, [...common, ...job[0], '--', url]);
  } catch (error) {
    if (!browser) console.log('Nintendo: If you have 412, 403 or request to log in, please log in on the web site on the browser and try again after the \"Browser login status \" .');
    throw error;
  }
  if (job[1]) console.log(job[1]);
});
