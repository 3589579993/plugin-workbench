'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const BIN = path.join(__dirname, '..', 'bin', process.platform === 'win32' ? 'whisper-cli.exe' : 'whisper-cli');
const BUILTIN_MODEL = path.join(__dirname, '..', 'models', 'ggml-tiny-q5_1.bin');
const SAMPLE = path.join(__dirname, '..', 'samples', 'jfk.wav');

// 用户换的模型放在插件数据目录，卸载重装插件也不会丢
const modelDir = () => path.join(process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data'), 'models');
function customModel() {
  try { return fs.readdirSync(modelDir()).filter(f => f.endsWith('.bin')).map(f => path.join(modelDir(), f))[0] || ''; }
  catch (_) { return ''; }
}
const MODEL = customModel() || BUILTIN_MODEL;

/** 看文件头判断是不是能用的多语言 Whisper 模型，不是就给出原因 */
function modelProblem(file) {
  const head = Buffer.alloc(8);
  const fd = fs.openSync(file, 'r');
  try { fs.readSync(fd, head, 0, 8, 0); } finally { fs.closeSync(fd); }
  if (head.readUInt32LE(0) !== 0x67676d6c) return '这不是 Whisper 语音模型，请选择 ggml 开头的 .bin 文件';
  if (head.readInt32LE(4) === 51864) return '这个模型只支持英文，请换一个文件名里没有 .en 的';
  return '';
}

async function changeModel() {
  const file = await sdk.request('file', { title: '选择下载好的语音模型（ggml-….bin）', filters: [{ name: '语音模型', extensions: ['bin'] }] });
  if (!file) return sdk.cancelled();
  const problem = modelProblem(file);
  if (problem) throw new Error(problem);
  console.log('正在检查模型能不能用…');
  const r = spawnSync(BIN, ['-np', '-m', file, '-f', SAMPLE, '-l', 'en'], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0 || !/country/i.test(r.stdout || '')) throw new Error('这个模型用不了，可能没下载完整，请重新下载');
  const dir = modelDir();
  fs.mkdirSync(dir, { recursive: true });
  const part = path.join(dir, 'new.part');
  fs.copyFileSync(file, part, fs.constants.COPYFILE_FICLONE);
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.bin')) fs.rmSync(path.join(dir, f));
  fs.renameSync(part, path.join(dir, path.basename(file)));
  console.log('✓ 已换成：' + path.basename(file) + '，之后的转写都用它');
}

function outDir() {
  const dir = path.join(process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data'), 'transcripts');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function ensureReady() {
  if (!fs.existsSync(BIN)) throw new Error('未找到内置 whisper-cli 引擎：' + BIN);
  if (!fs.existsSync(MODEL)) throw new Error('未找到内置语音模型：' + MODEL);
  try { fs.chmodSync(BIN, 0o755); } catch (_) {}
}

function toWav16k(inputFile) {
  const ext = path.extname(inputFile).toLowerCase();
  const tmpWav = path.join(os.tmpdir(), 'wb-whisper-' + Date.now() + '.wav');
  if (process.platform === 'darwin') {
    const r = spawnSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', inputFile, tmpWav], {
      encoding: 'utf8',
      windowsHide: true
    });
    if (r.status === 0 && fs.existsSync(tmpWav)) return { wav: tmpWav, cleanup: true };
  }
  const ff = spawnSync('ffmpeg', ['-y', '-i', inputFile, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', tmpWav], {
    encoding: 'utf8',
    windowsHide: true
  });
  if (ff.status === 0 && fs.existsSync(tmpWav)) return { wav: tmpWav, cleanup: true };
  if (ext === '.wav') return { wav: inputFile, cleanup: false };
  throw new Error('音频格式转换失败：请提供 .wav/.m4a/.mp3 文件，或安装 ffmpeg 支持视频音轨提取');
}

/** 先听出是什么语言：中文需要单独加提示词，否则模型容易写成繁体、不加标点 */
function detectLanguage(wav) {
  const r = spawnSync(BIN, ['-dl', '-m', MODEL, '-f', wav], { encoding: 'utf8', windowsHide: true });
  const m = /auto-detected language:\s*([a-z]+)/.exec((r.stderr || '') + (r.stdout || ''));
  return m ? m[1] : 'auto';
}

async function pickAudioFile() {
  const file = await sdk.request('file', {
    title: '选择要转写的音频文件或视频文件',
    filters: [{ name: '音频或视频', extensions: ['wav', 'm4a', 'mp3', 'aac', 'flac', 'aiff', 'aif', 'caf', 'ogg', 'mp4', 'm4v', 'mov'] }]
  });
  return file || '';
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'demo-sample';
  ensureReady();

  if (cmd === 'change-model') return changeModel();
  if (cmd === 'default-model') {
    fs.rmSync(modelDir(), { recursive: true, force: true });
    console.log('✓ 已恢复成内置模型');
    return;
  }

  if (cmd === 'open-output') {
    const dir = outDir();
    await sdk.request('openPath', { path: dir });
    console.log('已打开转写结果目录：' + dir);
    return;
  }

  let inputFile = '';
  let lang = 'auto';
  let formatFlag = '-otxt';
  let extOut = '.txt';

  if (cmd === 'demo-sample') {
    inputFile = SAMPLE;
    lang = 'en';
    console.log('正在使用内置示例音频（jfk.wav）测试 Whisper.cpp 离线转写…');
  } else {
    inputFile = await pickAudioFile();
    if (!inputFile) return sdk.cancelled();
    if (cmd === 'transcribe-zh') { lang = 'zh'; formatFlag = '-otxt'; extOut = '.txt'; }
    else if (cmd === 'transcribe-srt') { lang = 'auto'; formatFlag = '-osrt'; extOut = '.srt'; }
    else { lang = 'auto'; formatFlag = '-otxt'; extOut = '.txt'; }
  }

  console.log('输入文件：' + inputFile);
  console.log('语音模型：' + path.basename(MODEL) + '（完全离线，无需联网）');

  const conv = toWav16k(inputFile);
  const baseName = path.basename(inputFile, path.extname(inputFile)) + '-' + Date.now();
  const outPrefix = path.join(outDir(), baseName);

  try {
    if (lang === 'auto') lang = detectLanguage(conv.wav);
    const args = ['-np', '-m', MODEL, '-f', conv.wav, '-l', lang, formatFlag, '-of', outPrefix];
    if (lang === 'zh') args.push('--prompt', '以下是普通话的句子，包含标点符号。');
    console.log('开始离线转写…');
    console.log('────────────────────────────────────────────────────');
    await sdk.run(BIN, args);
    const outFile = outPrefix + extOut;
    if (fs.existsSync(outFile)) {
      console.log('────────────────────────────────────────────────────');
      console.log('✓ 转写结果已保存：' + outFile);
    }
  } finally {
    if (conv.cleanup) {
      try { fs.rmSync(conv.wav, { force: true }); } catch (_) {}
    }
  }
});
