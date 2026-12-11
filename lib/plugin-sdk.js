const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { createGunzip } = require('node:zlib');

let nextId = 0;
const pending = new Map();
process.on('message', msg => {
  if (msg?.type !== 'wb:reply') return;
  const request = pending.get(msg.id);
  if (!request) return;
  pending.delete(msg.id);
  if (msg.error) request.reject(new Error(msg.error));
  else request.resolve(msg.value);
});
process.channel?.unref();
process.on('disconnect', () => {
  for (const request of pending.values()) request.reject(new Error('工作台连接已关闭'));
  pending.clear();
});

function request(method, params = {}) {
  return new Promise((resolve, reject) => {
    if (!process.connected) return reject(new Error('此脚本需要从可插件化工作台启动'));
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    process.channel?.ref();
    process.send({ type: 'wb:request', id, method, params }, error => {
      if (!error) return;
      pending.delete(id);
      reject(error);
    });
  }).finally(() => {
    if (!pending.size) process.channel?.unref();
  });
}

function dataFile(name) {
  const dir = process.env.WB_DATA_DIR;
  if (!dir) throw new Error('缺少插件数据目录');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name);
}

async function unpackMacArm64Executable(archive) {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    throw new Error('Apple Silicon macos');
  }

  // The archive filename carries its content hash, so an updated bundle gets a new cache entry.
  const executable = dataFile(path.basename(archive, '.gz'));
  if (fs.existsSync(executable)) return executable;

  const staging = await fs.promises.mkdtemp(path.join(path.dirname(executable), '.unpack-'));
  const temporary = path.join(staging, 'executable');
  try {
    await pipeline(fs.createReadStream(archive), createGunzip(), fs.createWriteStream(temporary, { mode: 0o755 }));
    await fs.promises.rename(temporary, executable);
    return executable;
  } finally {
    await fs.promises.rm(staging, { recursive: true, force: true });
  }
}

function cancelled() { console.log('（已取消）'); }

async function main(fn) {
  try { await fn(); }
  catch (error) { console.error('[ERROR] ' + error.message); process.exitCode = 1; }
  finally { if (process.connected) process.disconnect(); }
}

async function integer(message, min, max) {
  while (true) {
    const value = await request('input', { title: '请输入数字', message });
    if (value == null) return null;
    const text = String(value).trim();
    const number = Number(text);
    if (/^\d+$/.test(text) && Number.isSafeInteger(number) && number >= min && number <= max) return number;
    message = `请输入 ${min}–${max} 之间的整数。`;
  }
}

module.exports = { request, dataFile, cancelled, main, integer, unpackMacArm64Executable,
  ...require('./plugin-command'), ...require('./bundled-python'), runtime: require('./plugin-runtime'), system: require('./plugin-system') };
