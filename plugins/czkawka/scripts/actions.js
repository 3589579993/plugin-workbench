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
  dir = await sdk.request('folder', { title: '选择要扫描的文件夹' });
  if (!dir) { sdk.cancelled(); return ''; }
  saveDir(dir);
  console.log('✓ 已记住扫描目录：' + dir);
  return dir;
}

function ensureBin() {
  if (!fs.existsSync(BIN)) {
    throw new Error('未找到内置 czkawka_cli 引擎：' + BIN);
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
  for (const unit of ['字节', 'KB', 'MB', 'GB']) {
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
    if (!rel) return '（这个文件夹本身）';
    if (rel.split(path.sep)[0] !== '..' && !path.isAbsolute(rel)) return rel;
  }
  return file;
}
function show(headline, blocks) {
  console.log(headline);
  for (const b of blocks.slice(0, MAX_SHOWN)) console.log(b);
  if (blocks.length > MAX_SHOWN) console.log('还有 ' + (blocks.length - MAX_SHOWN) + ' 项没有列出');
}
function showDuplicates(dir, groups) {
  const extra = groups.reduce((n, g) => n + g.length - 1, 0);
  const bytes = groups.reduce((n, g) => n + (g.length - 1) * g[0].size, 0);
  show(extra ? '找到 ' + extra + ' 个重复文件，清理后可腾出 ' + size(bytes) : '没有发现重复文件',
    groups.map((g, i) => '第 ' + (i + 1) + ' 组：' + g.length + ' 个文件相同，每个 ' + size(g[0].size) + '\n' +
      g.map(f => '  · ' + short(dir, f.path)).join('\n')));
  return extra;
}
const BROKEN = { Image: '图片打不开', Archive: '压缩包打不开', Audio: '音频打不开', PDF: 'PDF 打不开', Pdf: 'PDF 打不开', Video: '视频打不开' };

/** 文件和扫描时相比有没有变过（确认框可能开了很久） */
function unchanged(f) {
  const st = fs.lstatSync(f.path, { throwIfNoEntry: false });
  return !!st && st.isFile() && st.size === f.size && Math.floor(st.mtimeMs / 1000) === f.modified_date;
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'version';
  ensureBin();

  if (cmd === 'pick-dir') {
    const dir = await sdk.request('folder', { title: '选择 Czkawka 扫描目录' });
    if (!dir) return sdk.cancelled();
    saveDir(dir);
    console.log('✓ 已设置当前扫描目录：' + dir);
    return;
  }

  if (cmd === 'version') {
    console.log('清理工具版本：' + (/\d[\d.]*/.exec(sdk.capture(BIN, ['--version'])) || ['未知'])[0]);
    console.log('当前扫描目录：' + (readDir() || '（尚未选择，请先点「选择扫描目录」）'));
    return;
  }

  const dir = await ensureDir();
  if (!dir) return;

  const at = f => '  · ' + short(dir, typeof f === 'string' ? f : f.path);
  if (cmd === 'dup') {
    showDuplicates(dir, await findDuplicates(dir));
  } else if (cmd === 'big') {
    const list = await report('big', dir, ['-n', '30']);
    show(list.length ? '最大的 ' + list.length + ' 个文件' : '没有找到文件', list.map(f => at(f) + '（' + size(f.size) + '）'));
  } else if (cmd === 'similar-img') {
    const groups = await report('image', dir);
    show(groups.length ? '找到 ' + groups.length + ' 组相似照片' : '没有发现相似照片',
      groups.map((g, i) => '第 ' + (i + 1) + ' 组\n' + g.map(f => at(f) + '（' + f.width + '×' + f.height + '，' + size(f.size) + '）').join('\n')));
  } else if (cmd === 'empty-dirs') {
    const list = await report('empty-folders', dir);
    show(list.length ? '找到 ' + list.length + ' 个空文件夹' : '没有发现空文件夹', list.map(at));
  } else if (cmd === 'empty-files') {
    const list = await report('empty-files', dir);
    show(list.length ? '找到 ' + list.length + ' 个空文件' : '没有发现空文件', list.map(at));
  } else if (cmd === 'broken') {
    const list = await report('broken', dir);
    show(list.length ? '找到 ' + list.length + ' 个可能损坏的文件' : '没有发现损坏的文件',
      list.map(f => at(f) + '（' + (Object.keys(f.errors || {}).map(k => BROKEN[k]).find(Boolean) || '文件打不开') + '）'));
  } else if (cmd === 'delete-dup') {
    const groups = await findDuplicates(dir);
    const total = showDuplicates(dir, groups);
    if (!total) return;
    const ok = await sdk.request('confirm', {
      title: '确认清理重复文件',
      message: '文件夹「' + dir + '」里有 ' + total + ' 个重复文件。每组保留最早的一份，其余移到废纸篓（可以恢复）。确认继续？'
    });
    if (!ok) return sdk.cancelled();
    let moved = 0;
    for (const [keep, ...rest] of groups) {
      for (const f of rest) {
        if (!unchanged(keep) || !unchanged(f)) { console.log('文件有变动，已跳过：' + f.path); continue; }
        try { await sdk.request('trash', { path: f.path }); moved++; }
        catch (error) { console.log('没能移走：' + f.path + '（' + error.message + '）'); }
      }
    }
    if (moved < total) throw new Error('已移走 ' + moved + ' 个，还有 ' + (total - moved) + ' 个没能移到废纸篓');
    console.log('✓ 已把 ' + moved + ' 个重复文件移到废纸篓，需要时可以恢复。');
  } else {
    throw new Error('未知操作：' + cmd);
  }
});
