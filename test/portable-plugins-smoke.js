'use strict';

const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { tool, toolDirectory, executable, python } = require('../lib/plugin-runtime');

function readLocalPage(url) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, { timeout: 5000 }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => resolve({ status: response.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    request.on('error', reject);
    request.on('timeout', () => request.destroy(new Error('Timed out waiting for ' + url)));
  });
}

async function barehands(binary) {
  const child = spawn(binary, ['server.py'], {
    cwd: path.resolve(__dirname, '../plugins/barehands-holo/app'),
    env: { ...process.env, BAREHANDS_PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  let output = '';
  child.stdout.on('data', chunk => { output += chunk; });
  try {
    let address;
    for (let i = 0; i < 100 && !address; i++) {
      address = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (child.exitCode !== null) throw new Error('BareHands terminated before binding');
      if (!address) await wait(100);
    }
    assert.ok(address, 'BareHands published its actual address');
    const health = await readLocalPage(address + '/__workbench_barehands_ready');
    assert.equal(health.status, 200);
    assert.equal(health.body, 'barehands-workbench');
    assert.equal((await readLocalPage(address + '/stage.html')).status, 200);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'exit');
      child.kill();
      await closed;
    }
  }
}

async function main() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-portable-smoke-'));
  process.env.WB_DATA_DIR = directory;
  const run = (bin, args) => execFileSync(bin, args, { timeout: 30_000, windowsHide: true, stdio: 'pipe' });
  try {
    const pending = [
      (async () => {
        const pandoc = await tool('pandoc');
        const input = path.join(directory, '文档 sample.md');
        const output = path.join(directory, '输出 sample.docx');
        fs.writeFileSync(input, '# Plugin Workbench\n');
        run(pandoc, [input, '-o', output]);
        assert.equal(fs.readFileSync(output).subarray(0, 2).toString(), 'PK');
        assert.equal(await tool('pandoc'), pandoc, 'second launch reuses the runtime');
        console.log('PASS Pandoc conversion');
      })(),
      (async () => {
        const media = await toolDirectory('ffmpeg');
        for (const command of ['ffmpeg', 'ffprobe']) run(path.join(media, executable(command)), ['-version']);
        run(await tool('yt-dlp'), ['--version']);
        console.log('PASS yt-dlp, FFmpeg and FFprobe');
      })(),
      (async () => {
        run(await tool('glance'), ['--version']);
        run(await tool('memos'), ['--help']);
        console.log('PASS Glance and Memos');
      })(),
      (async () => {
        const barehandsPython = await python(path.resolve(__dirname, '../plugins/barehands-holo/scripts/python.lock'));
        await barehands(barehandsPython);
        console.log('PASS BareHands stage and runtime handshake');
      })()
    ];
    for (const [name, modules] of [
      ['bilinote', ['uvicorn', 'av', 'chromadb', 'faster_whisper']],
      ['changedetection', ['changedetectionio']],
      ['cowagent', ['web', 'yaml']]
    ]) {
      pending.push((async () => {
        const command = await python(path.resolve(__dirname, '../plugins', name, 'scripts/python.lock'), modules);
        assert.match(run(command, ['--version']).toString(), /^Python 3\.13\.11/);
        console.log('PASS ' + name + ' locked Python dependencies');
      })());
    }
    const results = await Promise.allSettled(pending);
    const failures = results.filter(result => result.status === 'rejected');
    if (failures.length) throw new AggregateError(failures.map(result => result.reason), 'Portable plugin smoke failed');
  } finally {
    fs.rmSync(directory, { force: true, recursive: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
