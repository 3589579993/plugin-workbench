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
  if (head.readUInt32LE(0) !== 0x67676d6c) return 'This is not a Whisper voice model. Please select a .bin file starting with ggml';
  if (head.readInt32LE(4) === 51864) return 'This model only supports English. Please change the name of the file without .en.';
  return '';
}

async function changeModel() {
  const file = await sdk.request('file', { title: 'Select the sound model (ggml-....bin)', filters: [{ name: 'Voice model', extensions: ['bin'] }] });
  if (!file) return sdk.cancelled();
  const problem = modelProblem(file);
  if (problem) throw new Error(problem);
  console.log('Checking if the model can use...');
  const r = spawnSync(BIN, ['-np', '-m', file, '-f', SAMPLE, '-l', 'en'], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0 || !/country/i.test(r.stdout || '')) throw new Error('This model won\'t work. Maybe it\'s not downloaded. Please re-download.');
  const dir = modelDir();
  fs.mkdirSync(dir, { recursive: true });
  const part = path.join(dir, 'new.part');
  fs.copyFileSync(file, part, fs.constants.COPYFILE_FICLONE);
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.bin')) fs.rmSync(path.join(dir, f));
  fs.renameSync(part, path.join(dir, path.basename(file)));
  console.log('replaced by:' + path.basename(file) + 'And it\'s used for all subsequent transliterations.');
}

function outDir() {
  const dir = path.join(process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data'), 'transcripts');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function ensureReady() {
  if (!fs.existsSync(BIN)) throw new Error('No built-in Whisper-cli engine found:' + BIN);
  if (!fs.existsSync(MODEL)) throw new Error('No built-in voice model found:' + MODEL);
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
  throw new Error('Audio format conversion failed: please provide .wav/.m4a/.mp3 files or install ffmpeg to support video track extraction');
}

/** 先听出是什么语言：中文需要单独加提示词，否则模型容易写成繁体、不加标点 */
function detectLanguage(wav) {
  const r = spawnSync(BIN, ['-dl', '-m', MODEL, '-f', wav], { encoding: 'utf8', windowsHide: true });
  const m = /auto-detected language:\s*([a-z]+)/.exec((r.stderr || '') + (r.stdout || ''));
  return m ? m[1] : 'auto';
}

async function pickAudioFile() {
  const file = await sdk.request('file', {
    title: 'Select an audio or video file to rewrite',
    filters: [{ name: 'Audio or Video', extensions: ['wav', 'm4a', 'mp3', 'aac', 'flac', 'aiff', 'aif', 'caf', 'ogg', 'mp4', 'm4v', 'mov'] }]
  });
  return file || '';
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'demo-sample';
  ensureReady();

  if (cmd === 'change-model') return changeModel();
  if (cmd === 'default-model') {
    fs.rmSync(modelDir(), { recursive: true, force: true });
    console.log('* Resumed to built-in models');
    return;
  }

  if (cmd === 'open-output') {
    const dir = outDir();
    await sdk.request('openPath', { path: dir });
    console.log('Synchronising \"%s\":' + dir);
    return;
  }

  let inputFile = '';
  let lang = 'auto';
  let formatFlag = '-otxt';
  let extOut = '.txt';

  if (cmd === 'demo-sample') {
    inputFile = SAMPLE;
    lang = 'en';
    console.log('Testing Whisper.cpp offline with built-in example audio (jfk.wasv)...');
  } else {
    inputFile = await pickAudioFile();
    if (!inputFile) return sdk.cancelled();
    if (cmd === 'transcribe-zh') { lang = 'zh'; formatFlag = '-otxt'; extOut = '.txt'; }
    else if (cmd === 'transcribe-srt') { lang = 'auto'; formatFlag = '-osrt'; extOut = '.srt'; }
    else { lang = 'auto'; formatFlag = '-otxt'; extOut = '.txt'; }
  }

  console.log('Enter a file:' + inputFile);
  console.log('Voice model:' + path.basename(MODEL) + '(total offline, no need to network)');

  const conv = toWav16k(inputFile);
  const baseName = path.basename(inputFile, path.extname(inputFile)) + '-' + Date.now();
  const outPrefix = path.join(outDir(), baseName);

  try {
    if (lang === 'auto') lang = detectLanguage(conv.wav);
    const args = ['-np', '-m', MODEL, '-f', conv.wav, '-l', lang, formatFlag, '-of', outPrefix];
    if (lang === 'zh') args.push('--prompt', 'The following are the sentences in Mandarin containing the punctuations.');
    console.log('Start transliterating offline...');
    console.log('────────────────────────────────────────────────────');
    await sdk.run(BIN, args);
    const outFile = outPrefix + extOut;
    if (fs.existsSync(outFile)) {
      console.log('────────────────────────────────────────────────────');
      console.log('* Transliterated results saved:' + outFile);
    }
  } finally {
    if (conv.cleanup) {
      try { fs.rmSync(conv.wav, { force: true }); } catch (_) {}
    }
  }
});
