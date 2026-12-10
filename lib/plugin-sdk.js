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
  for (const request of pending.values()) request.reject(new Error('Workbench connection closed'));
  pending.clear();
});

function request(method, params = {}) {
  return new Promise((resolve, reject) => {
    if (!process.connected) return reject(new Error('This script needs to be started from the plug-in workbench'));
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
  if (!dir) throw new Error('Missing plugin data directory');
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

function cancelled() { console.log('(Cancelled)'); }

async function main(fn) {
  try { await fn(); }
  catch (error) { console.error('[Error] ' + error.message); process.exitCode = 1; }
  finally { if (process.connected) process.disconnect(); }
}

async function integer(message, min, max) {
  while (true) {
    const value = await request('input', { title: 'Please enter a number.', message });
    if (value == null) return null;
    const text = String(value).trim();
    const number = Number(text);
    if (/^\d+$/.test(text) && Number.isSafeInteger(number) && number >= min && number <= max) return number;
    message = `Please enter ${min}–${max} The integer between them.`;
  }
}

module.exports = { request, dataFile, cancelled, main, integer, unpackMacArm64Executable,
  ...require('./plugin-command'), runtime: require('./plugin-runtime'), ...require('./bundled-python'), system: require('./plugin-system') };
