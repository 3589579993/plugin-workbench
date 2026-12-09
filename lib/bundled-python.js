'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const { run } = require('./plugin-command');

function findBundledPython() {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') return null;

  const candidates = ['python3.13', '/opt/homebrew/bin/python3.13', '/usr/local/bin/python3.13', 'python3'];
  for (const command of candidates) {
    const check = spawnSync(command, ['-c',
      'import platform,sys; sys.exit(sys.version_info[:2] != (3, 13) or platform.machine() != "arm64")'
    ], { stdio: 'ignore' });
    if (check.status === 0) return command;
  }
  return null;
}

async function* archiveChunks(directory, parts) {
  for (const part of parts) yield* fs.createReadStream(path.join(directory, part));
}

async function unpackBundledPython(directory, destination) {
  const packages = path.join(destination, 'site-packages');
  if (fs.existsSync(packages)) return packages;

  const parts = (await fs.promises.readdir(directory)).filter(name => /^python313-arm64\.tar\.gz\.[a-z]{2}$/.test(name)).sort();
  if (!parts.length) throw new Error('Missing Python Dependent File with Package');

  const staging = await fs.promises.mkdtemp(path.join(path.dirname(destination), '.runtime-'));
  try {
    console.log('The first run is decompressing the Python provided with the package dependent...');
    const archive = path.join(staging, 'runtime.tar.gz');
    const extracted = path.join(staging, 'extracted');
    await fs.promises.mkdir(extracted);
    await pipeline(archiveChunks(directory, parts), fs.createWriteStream(archive));
    await run('/usr/bin/tar', ['-xzf', archive, '-C', extracted]);
    if (!fs.existsSync(packages)) await fs.promises.rename(extracted, destination);
    return packages;
  } finally {
    await fs.promises.rm(staging, { recursive: true, force: true });
  }
}

module.exports = { findBundledPython, unpackBundledPython };
