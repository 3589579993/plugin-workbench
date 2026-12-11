'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sdk = require(process.env.WB_SDK_PATH);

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
    title: 'Enter a video link',
    message: 'Paste a video page link from YouTube, Bilibili, Douyin and so on (a whole share message also works):'
  });
  if (!raw || !String(raw).trim()) { sdk.cancelled(); return ''; }
  const found = String(raw).match(/https?:\/\/[^\s"'<>，。】）]+/i);
  if (!found) throw new Error('No video link found; paste a URL that starts with http or https');
  return found[0];
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'download-video';

  if (cmd === 'pick-dir') {
    const dir = await sdk.request('folder', { title: 'Choose a folder for downloaded videos' });
    if (!dir) return sdk.cancelled();
    saveCfg({ dir });
    console.log('✓ Download folder set: ' + dir);
    return;
  }

  if (cmd === 'open-dir') {
    const dir = getSaveDir();
    await sdk.request('openPath', { path: dir });
    console.log('Opened download folder: ' + dir);
    return;
  }

  if (cmd === 'login-source') {
    const value = await sdk.request('input', {
      title: 'Use browser sign-in cookies',
      message: 'Enter a browser name (' + BROWSERS.join(' / ') + '). Downloads will read its sign-in cookies to reach video sites with your account. Leave it empty to turn this off.',
      defaultValue: loadCfg().browser || ''
    });
    if (value == null) return sdk.cancelled();
    const browser = String(value).trim().toLowerCase();
    if (browser && !BROWSERS.includes(browser)) throw new Error('Unsupported browser: ' + browser);
    saveCfg({ browser });
    console.log(browser
      ? '✓ Downloads will now use the sign-in cookies from ' + browser + '. Sign in to the video site there first; the first download may ask for Keychain access.'
      : '✓ Turned off; downloads no longer read browser sign-in cookies.');
    return;
  }

  const url = await askUrl();
  if (!url) return;
  const dir = getSaveDir();
  const bin = await sdk.runtime.tool('yt-dlp');
  const ffmpeg = ['download-audio', 'download-video'].includes(cmd) ? await sdk.runtime.toolDirectory('ffmpeg') : '';
  const { browser } = loadCfg();
  const common = commonArgs(ffmpeg);
  const out = ['-o', path.join(dir, '%(title).150B [%(id)s].%(ext)s'), '--newline'];

  console.log('Link: ' + url);
  console.log('Save to: ' + dir);
  console.log('Sign-in: ' + (browser ? 'Using ' + browser : 'Not used'));
  console.log('────────────────────────────────────────────────────');

  const jobs = {
    'list-formats': [['-F'], ''],
    'download-audio': [ffmpeg
      ? ['-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '0', ...out]
      : ['-f', 'ba/b', ...out], '✓ Audio downloaded to: ' + dir],
    'download-subs': [['--skip-download', '--write-subs', '--write-auto-subs', '--sub-langs', 'zh-Hans,zh-CN,zh,en.*', ...out], '✓ Subtitles done (no file if the video has none), saved to: ' + dir],
    'download-video': [ffmpeg
      ? ['-f', 'bv*+ba/b', '-S', 'res,vcodec:h264,acodec:aac', '--merge-output-format', 'mp4/mkv', ...out]
      : ['-f', 'b[ext=mp4]/b', ...out], '✓ Video downloaded to: ' + dir]
  };
  const job = jobs[cmd];
  if (!job) throw new Error('Unknown action: ' + cmd);
  try {
    await sdk.run(bin, [...common, ...job[0], '--', url]);
  } catch (error) {
    if (!browser) console.log('Tip: if you see 412, 403 or a sign-in request above, sign in to the site in your browser, click "🔑 Use browser sign-in cookies", then try again.');
    throw error;
  }
  if (job[1]) console.log(job[1]);
});
