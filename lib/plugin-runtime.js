'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { createGunzip } = require('node:zlib');
const releases = require('./plugin-runtime-releases.json');
const { run } = require('./plugin-command');

const platformKey = (platform = process.platform, arch = process.arch) => `${platform}-${arch}`;
const pythonVersion = '3.13.11';
const executable = name => process.platform === 'win32' ? name + '.exe' : name;
const exists = file => fs.existsSync(file);
function dataRoot(name) {
  if (!process.env.WB_DATA_DIR) throw new Error('The plugin data directory is unavailable');
  return path.join(process.env.WB_DATA_DIR, name);
}

async function downloadVerified(url, sha256, target, fetcher = fetch) {
  const response = await fetcher(url, { signal: AbortSignal.timeout(300_000) });
  if (!response.ok || !response.body) throw new Error(`Could not download ${url} (HTTP ${response.status})`);
  const hash = createHash('sha256');
  await pipeline(Readable.fromWeb(response.body), async function* (source) {
    for await (const chunk of source) {
      hash.update(chunk);
      yield chunk;
    }
  }, fs.createWriteStream(target, { flags: 'wx' }));
  if (hash.digest('hex') !== sha256) throw new Error(`SHA-256 mismatch for ${new URL(url).pathname}`);
}

async function findEntry(root, name, directory) {
  for (const entry of await fsp.readdir(root, { withFileTypes: true })) {
    const file = path.join(root, entry.name);
    if (entry.name === name && (directory ? entry.isDirectory() : entry.isFile())) return file;
    if (entry.isDirectory()) {
      const nested = await findEntry(file, name, directory);
      if (nested) return nested;
    }
  }
  return null;
}

async function materialize(asset, target, staging, index) {
  const archive = path.join(staging, `asset-${index}`);
  await downloadVerified(asset.url, asset.sha256, archive);
  const destination = path.join(target, asset.output);
  if (asset.format === 'raw') {
    await fsp.rename(archive, destination);
  } else if (asset.format === 'gz') {
    await pipeline(fs.createReadStream(archive), createGunzip(), fs.createWriteStream(destination));
  } else {
    const unpacked = path.join(staging, `unpacked-${index}`);
    await fsp.mkdir(unpacked);
    const app = asset.output.endsWith('.app');
    if (app && process.platform === 'darwin') {
      await run('/usr/bin/ditto', ['-x', '-k', archive, unpacked]);
    } else if (asset.format === 'zip' && process.platform !== 'win32') {
      await run('unzip', ['-q', archive, '-d', unpacked]);
    } else {
      await run(process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar',
        ['-xf', archive, '-C', unpacked]);
    }
    const file = await findEntry(unpacked, asset.entry, app);
    if (!file) throw new Error(`Release archive is missing ${asset.entry}`);
    if (app) await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', file]);
    await fsp.rename(file, destination);
  }
  if (process.platform !== 'win32' && !asset.output.endsWith('.app')) await fsp.chmod(destination, 0o755);
}

async function toolDirectory(name) {
  const release = releases[name];
  const key = platformKey();
  const assets = release?.platforms[key];
  if (!assets) throw new Error(`${name} has no supported release for ${key}`);
  const root = dataRoot('runtime');
  const version = `${name}-${release.version}-${key}`;
  const target = path.join(root, version);
  const ready = () => assets.every(asset => exists(path.join(target, asset.output)));
  if (ready()) return target;
  await fsp.mkdir(root, { recursive: true });
  const staging = await fsp.mkdtemp(path.join(root, '.download-'));
  try {
    const copy = path.join(staging, version);
    await fsp.mkdir(copy);
    console.log(`Preparing ${name} ${release.version} for ${key}…`);
    for (const [index, asset] of assets.entries()) await materialize(asset, copy, staging, index);
    try { await fsp.rename(copy, target); }
    catch (error) { if (!ready()) throw error; }
    return target;
  } finally {
    await fsp.rm(staging, { recursive: true, force: true });
  }
}

function toolOutput(name, key = platformKey()) {
  return releases[name]?.platforms[key]?.[0]?.output || null;
}

async function tool(name) {
  return path.join(await toolDirectory(name), toolOutput(name));
}

function pythonError(python, modules) {
  if (!exists(python)) return 'Python executable was not created';
  const script = [
    'import importlib, platform, sys',
    'actual = platform.python_version()',
    'if actual != sys.argv[1]: raise RuntimeError("Unexpected Python version: " + actual)',
    'for module in sys.argv[2:]:',
    '    print("Checking " + module, file=sys.stderr, flush=True)',
    '    importlib.import_module(module)'
  ].join('\n');
  const result = spawnSync(python, ['-c', script, pythonVersion, ...modules], {
    timeout: 120_000, windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe']
  });
  if (result.status === 0) return '';
  return [result.error?.message, result.stderr?.trim().slice(-3500)].filter(Boolean).join('\n')
    || 'Python exited with ' + (result.signal || result.status);
}

async function python(requirements, modules = []) {
  const digest = createHash('sha256').update(await fsp.readFile(requirements)).digest('hex').slice(0, 16);
  const root = path.join(dataRoot('python'), `${pythonVersion}-${platformKey()}-${digest}`);
  const marker = path.join(root, 'environment');
  const pythonIn = dir => process.platform === 'win32' ? path.join(dir, 'Scripts', 'python.exe') : path.join(dir, 'bin', 'python');
  const current = await fsp.readFile(marker, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  });
  if (/^venv-[A-Za-z0-9]+$/.test(current) && !pythonError(pythonIn(path.join(root, current)), modules)) {
    return pythonIn(path.join(root, current));
  }

  const uv = await tool('uv');
  await fsp.mkdir(root, { recursive: true });
  const envDir = await fsp.mkdtemp(path.join(root, 'venv-'));
  const pointer = path.join(root, path.basename(envDir) + '.ready');
  const binary = pythonIn(envDir);
  const env = {
    ...process.env,
    UV_PYTHON_INSTALL_DIR: path.join(dataRoot('python'), 'interpreters'),
    UV_CACHE_DIR: path.join(dataRoot('python'), 'cache')
  };
  try {
    console.log(`Preparing Python ${pythonVersion} and locked plugin dependencies…`);
    await run(uv, ['--no-config', 'venv', '--python', pythonVersion, envDir], { env });
    await run(uv, ['--no-config', 'pip', 'sync', '--python', binary, requirements], { env });
    const error = pythonError(binary, modules);
    if (error) throw new Error('The Python environment did not pass the dependency check: ' + error);
    await fsp.writeFile(pointer, path.basename(envDir), { flag: 'wx' });
    await fsp.rename(pointer, marker);
    return binary;
  } catch (error) {
    await fsp.rm(envDir, { recursive: true, force: true });
    throw error;
  } finally {
    await fsp.rm(pointer, { force: true });
  }
}

module.exports = { downloadVerified, executable, platformKey, python, tool, toolDirectory, toolOutput };
