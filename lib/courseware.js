const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { createInterface } = require('readline');

const MAX_GENERATION_BATCH_SIZE = 10;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function folders(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && UUID.test(entry.name))
      .map(entry => path.join(dir, entry.name));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function hashFile(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

function createCourseware(getRoot, killTree) {
  const progress = new Map();
  let activeBatch = null;
  let importing = false;

  function coursePath(id) {
    if (typeof id !== 'string' || !UUID.test(id)) throw new Error('找不到该科目。');
    return path.join(getRoot(), id);
  }

  function getCourse(id) {
    const dir = coursePath(id);
    const record = readJson(path.join(dir, 'course.json'));
    if (!record) throw new Error('找不到该科目。');
    return { record, dir };
  }

  function materials(dir) {
    return folders(path.join(dir, 'materials')).flatMap(folder => {
      const record = readJson(path.join(folder, 'document.json'));
      return record ? [{ record, dir: folder }] : [];
    }).sort((a, b) => a.record.importedAt - b.record.importedAt);
  }

  function list() {
    const courses = folders(getRoot()).flatMap(dir => {
      const record = readJson(path.join(dir, 'course.json'));
      if (!record) return [];
      const documents = materials(dir).map(({ record: document, dir: folder }) => {
        const rendered = readJson(path.join(folder, 'output', 'result.json'));
        const ready = rendered && fs.existsSync(path.join(folder, 'output', 'courseware.html'));
        const current = progress.get(document.id);
        return {
          id: document.id,
          name: document.name,
          ready: !!ready,
          status: ready ? '已生成' : current?.status || '待生成',
          message: ready ? rendered.pages + ' 页' : current?.message || ''
        };
      });
      return [{ ...record, documents }];
    }).sort((a, b) => a.createdAt - b.createdAt);
    return { ok: true, courses, generating: !!activeBatch };
  }

  function createCourse(rawName) {
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    if (!name || name.length > 60) throw new Error('请输入 1 到 60 个字符的科目名称。');
    if (list().courses.some(course => course.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('已有同名科目。');
    }
    const record = { id: crypto.randomUUID(), name, createdAt: Date.now() };
    const dir = coursePath(record.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'course.json'), JSON.stringify(record), 'utf8');
    return { ok: true, id: record.id };
  }

  async function importPdfs(id, files) {
    if (importing) throw new Error('正在导入 PDF，请稍候。');
    const { dir } = getCourse(id);
    const root = path.join(dir, 'materials');
    fs.mkdirSync(root, { recursive: true });
    importing = true;
    try {
      const known = new Set(materials(dir).map(({ record }) => record.hash));
      const result = { ok: true, added: 0, skipped: 0, errors: [] };
      for (const file of files) {
        const name = path.basename(file);
        const documentId = crypto.randomUUID();
        const folder = path.join(root, documentId);
        try {
          if (path.extname(name).toLowerCase() !== '.pdf') throw new Error('请选择 PDF 文件。');
          const hash = await hashFile(file);
          if (known.has(hash)) {
            result.skipped++;
            continue;
          }
          fs.mkdirSync(folder);
          await fs.promises.copyFile(file, path.join(folder, 'source.pdf'), fs.constants.COPYFILE_EXCL);
          const record = { id: documentId, name, hash, importedAt: Date.now() };
          fs.writeFileSync(path.join(folder, 'document.json'), JSON.stringify(record), 'utf8');
          known.add(hash);
          result.added++;
        } catch (error) {
          fs.rmSync(folder, { recursive: true, force: true });
          result.errors.push(name + '：' + error.message);
        }
      }
      return result;
    } finally {
      importing = false;
    }
  }

  function runGenerator(batch, document, pipeline) {
    const { record, dir } = document;
    const draft = path.join(dir, 'draft');
    const args = [
      '-B', path.join(pipeline, 'generate.py'), path.join(dir, 'source.pdf'), draft,
      path.parse(record.name).name
    ];
    return new Promise((resolve, reject) => {
      const child = spawn('python', args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      batch.child = child;
      let errorText = '';
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', chunk => { errorText = (errorText + chunk).slice(-1000); });
      createInterface({ input: child.stdout }).on('line', line => {
        try {
          const update = JSON.parse(line);
          progress.set(record.id, { status: '生成中', message: String(update.message) });
        } catch { /* Progress lines must be JSON. */ }
      });
      child.once('error', error => {
        reject(new Error(error.code === 'ENOENT' ? '未找到 Python，请安装 Python 并将其加入 PATH。' : error.message));
      });
      child.once('close', code => {
        if (batch.canceled) { reject(new Error('生成已暂停。')); return; }
        if (code !== 0) { reject(new Error(errorText.trim() || '课件生成失败。')); return; }
        try {
          const result = readJson(path.join(draft, 'result.json'));
          if (!result?.pages || !fs.existsSync(path.join(draft, 'courseware.html'))) {
            throw new Error('生成器未产出完整课件。');
          }
          fs.renameSync(draft, path.join(dir, 'output'));
          resolve();
        } catch (error) { reject(error); }
      });
    });
  }

  async function runBatch(batch, documents, pipeline) {
    try {
      for (const document of documents) {
        if (batch.canceled) break;
        const id = document.record.id;
        progress.set(id, { status: '生成中', message: '准备读取 PDF' });
        try {
          await runGenerator(batch, document, pipeline);
          progress.delete(id);
        } catch (error) {
          progress.set(id, { status: '生成失败', message: error.message });
        } finally {
          batch.child = null;
        }
      }
    } finally {
      for (const { record } of documents) {
        if (progress.get(record.id)?.status === '排队中') progress.delete(record.id);
      }
      activeBatch = null;
    }
  }

  function generate(id, pipeline) {
    if (activeBatch) throw new Error('正在生成课件，请等待当前任务完成。');
    const { dir } = getCourse(id);
    const pending = materials(dir).filter(document => !fs.existsSync(path.join(document.dir, 'output', 'courseware.html')));
    if (!pending.length) return { ok: true, queued: 0, remaining: 0 };

    // Give deferred PDFs a turn before retrying failed ones.
    const firstAttempts = pending.filter(({ record }) => !progress.has(record.id));
    const retries = pending.filter(({ record }) => progress.has(record.id));
    const batch = firstAttempts.concat(retries).slice(0, MAX_GENERATION_BATCH_SIZE);
    activeBatch = { child: null, canceled: false };
    for (const { record } of batch) progress.set(record.id, { status: '排队中', message: '' });
    void runBatch(activeBatch, batch, pipeline);
    return { ok: true, queued: batch.length, remaining: pending.length - batch.length };
  }

  function outputFile(courseId, documentId) {
    const { dir } = getCourse(courseId);
    if (typeof documentId !== 'string' || !UUID.test(documentId)) throw new Error('找不到该课件。');
    const documentDir = path.join(dir, 'materials', documentId);
    if (!readJson(path.join(documentDir, 'document.json'))) throw new Error('找不到该课件。');
    const output = path.join(documentDir, 'output');
    const file = path.join(output, 'courseware.html');
    if (!readJson(path.join(output, 'result.json')) || !fs.existsSync(file)) {
      throw new Error('请先生成课件。');
    }
    return file;
  }

  function stop() {
    if (!activeBatch) return;
    activeBatch.canceled = true;
    if (activeBatch.child?.pid) killTree(activeBatch.child.pid);
  }

  return { list, createCourse, getCourse, importPdfs, generate, outputFile, stop };
}

module.exports = { createCourseware };

