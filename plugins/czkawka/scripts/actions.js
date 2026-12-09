'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sdk = require(process.env.WB_SDK_PATH);

const BIN = path.join(__dirname, '..', 'bin', process.platform === 'win32' ? 'czkawka_cli.exe' : 'czkawka_cli');
const cfgPath = () => sdk.dataFile('config.json');

function readDir() {
  try {
    const j = JSON.parse(fs.readFileSync(cfgPath(), 'utf8'));
    if (j && j.dir && fs.existsSync(j.dir)) return j.dir;
  } catch (_) {}
  return '';
}

function saveDir(dir) {
  fs.writeFileSync(cfgPath(), JSON.stringify({ dir }, null, 2), 'utf8');
}

async function ensureDir() {
  let dir = readDir();
  if (dir) return dir;
  dir = await sdk.request('folder', { title: 'Select Folder to Scan' });
  if (!dir) { sdk.cancelled(); return ''; }
  saveDir(dir);
  console.log('*Remember scanned directory:' + dir);
  return dir;
}

function ensureBin() {
  if (!fs.existsSync(BIN)) {
    throw new Error('No built-in czkawka_cli engine found:' + BIN);
  }
  try { fs.chmodSync(BIN, 0o755); } catch (_) {}
}

// czkawka_cli 的退出码：0 = 没找到，11 = 找到了内容（不是出错），其余才是真的失败
const isFound = error => error.message.includes('执行失败（11）');

/** 运行扫描并显示输出；返回是否找到了内容 */
async function scan(args) {
  try { await sdk.run(BIN, args); return false; }
  catch (error) { if (isFound(error)) return true; throw error; }
}

/** 让引擎只产出报告文件、不打印英文，读回报告里的条目 */
async function report(cmd, dir, extra = []) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-czkawka-'));
  const file = path.join(tmp, 'report.json');
  try {
    if (!await scan([cmd, '-d', dir, '-p', file, '-N', '-M', ...extra])) return [];
    return Object.values(JSON.parse(fs.readFileSync(file, 'utf8')));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/** 重复文件分组：每组 [最早的一份, ...其余] */
async function findDuplicates(dir) {
  return (await report('dup', dir)).flat()
    .map(group => [...group].sort((x, y) => x.modified_date - y.modified_date || x.path.localeCompare(y.path)))
    .filter(group => group.length > 1);
}

const MAX_SHOWN = 100;
function size(n) {
  for (const unit of ['Bytes', 'KB', 'MB', 'GB']) {
    if (n < 1000 || unit === 'GB') return (unit === '字节' ? n : n.toFixed(1)) + ' ' + unit;
    n /= 1000;
  }
}
/** 只显示相对所选文件夹的路径，短一些 */
function short(dir, file) {
  let base = dir;
  try { base = fs.realpathSync(dir); } catch (_) {}
  for (const root of [base, dir]) {
    const rel = path.relative(root, file);
    if (!rel) return '(This folder itself)';
    if (rel.split(path.sep)[0] !== '..' && !path.isAbsolute(rel)) return rel;
  }
  return file;
}
function show(headline, blocks) {
  console.log(headline);
  for (const b of blocks.slice(0, MAX_SHOWN)) console.log(b);
  if (blocks.length > MAX_SHOWN) console.log('And... ' + (blocks.length - MAX_SHOWN) + ' Item not listed');
}
function showDuplicates(dir, groups) {
  const extra = groups.reduce((n, g) => n + g.length - 1, 0);
  const bytes = groups.reduce((n, g) => n + (g.length - 1) * g[0].size, 0);
  show(extra ? 'Found it. ' + extra + ' A duplicate file, clean up and free. ' + size(bytes) : 'No duplicates found',
    groups.map((g, i) => 'Rule ' + (i + 1) + ' Group:' + g.length + ' Each file is the same. ' + size(g[0].size) + '\n' +
      g.map(f => '  · ' + short(dir, f.path)).join('\n')));
  return extra;
}
const BROKEN = { Image: 'The picture won\'t open.', Archive: 'I can\'t open the compressor.', Audio: 'The audio won\'t turn on.', PDF: 'PDF can\'t open.', Pdf: 'PDF can\'t open.', Video: 'The video won\'t open.' };

/** 文件和扫描时相比有没有变过（确认框可能开了很久） */
function unchanged(f) {
  const st = fs.lstatSync(f.path, { throwIfNoEntry: false });
  return !!st && st.isFile() && st.size === f.size && Math.floor(st.mtimeMs / 1000) === f.modified_date;
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'version';
  ensureBin();

  if (cmd === 'pick-dir') {
    const dir = await sdk.request('folder', { title: 'Select Czkawka Scan Directory' });
    if (!dir) return sdk.cancelled();
    saveDir(dir);
    console.log('* Current scanned directory set up:' + dir);
    return;
  }

  if (cmd === 'version') {
    console.log('Cleanup tool version:' + (/\d[\d.]*/.exec(sdk.capture(BIN, ['--version'])) || ['Unknown'])[0]);
    console.log('Current scanned directory:' + (readDir() || '(No choice yet. Please click \"Scan Directory\" first)'));
    return;
  }

  const dir = await ensureDir();
  if (!dir) return;

  const at = f => '  · ' + short(dir, typeof f === 'string' ? f : f.path);
  if (cmd === 'dup') {
    showDuplicates(dir, await findDuplicates(dir));
  } else if (cmd === 'big') {
    const list = await report('big', dir, ['-n', '30']);
    show(list.length ? 'Largest ' + list.length + ' File' : 'File not found', list.map(f => at(f) + '（' + size(f.size) + '）'));
  } else if (cmd === 'similar-img') {
    const groups = await report('image', dir);
    show(groups.length ? 'Found it. ' + groups.length + ' Group Similar Photos' : 'No similar photos found.',
      groups.map((g, i) => 'Rule ' + (i + 1) + ' Group\n' + g.map(f => at(f) + '（' + f.width + '×' + f.height + '，' + size(f.size) + '）').join('\n')));
  } else if (cmd === 'empty-dirs') {
    const list = await report('empty-folders', dir);
    show(list.length ? 'Found it. ' + list.length + ' Cannot initialise Evolution\'s mail component.' : 'No empty folder found', list.map(at));
  } else if (cmd === 'empty-files') {
    const list = await report('empty-files', dir);
    show(list.length ? 'Found it. ' + list.length + ' An empty file' : 'No empty files found', list.map(at));
  } else if (cmd === 'broken') {
    const list = await report('broken', dir);
    show(list.length ? 'Found it. ' + list.length + ' A potentially damaged document.' : 'No damage found.',
      list.map(f => at(f) + '（' + (Object.keys(f.errors || {}).map(k => BROKEN[k]).find(Boolean) || 'The file won\'t open.') + '）'));
  } else if (cmd === 'delete-dup') {
    const groups = await findDuplicates(dir);
    const total = showDuplicates(dir, groups);
    if (!total) return;
    const ok = await sdk.request('confirm', {
      title: 'Confirm clean-up duplicate files',
      message: 'Folder' + dir + 'There\'s something in it. ' + total + ' A duplicate document. Each group retains the first one and the rest is moved to the scrap paper (recoverable). Confirming continuation?'
    });
    if (!ok) return sdk.cancelled();
    let moved = 0;
    for (const [keep, ...rest] of groups) {
      for (const f of rest) {
        if (!unchanged(keep) || !unchanged(f)) { console.log('Changed file Skipped:' + f.path); continue; }
        try { await sdk.request('trash', { path: f.path }); moved++; }
        catch (error) { console.log('Unable to remove:' + f.path + '（' + error.message + '）'); }
      }
    }
    if (moved < total) throw new Error('Moved ' + moved + ' One, and... ' + (total - moved) + ' One that didn\'t move to the scrap paper.');
    console.log('♪ Already got it ♪ ' + moved + ' A duplicate file is moved to the scrap paper and can be restored if required.');
  } else {
    throw new Error('Unknown operation:' + cmd);
  }
});
