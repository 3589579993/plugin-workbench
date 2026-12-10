'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createHash } = require('node:crypto');
const { downloadVerified, toolOutput } = require('../lib/plugin-runtime');
const releases = require('../lib/plugin-runtime-releases.json');
const { copyWorkspace, installWorkspace, restoreWorkspaceBackups } = require('../lib/workspace-install');

function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-portable-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('release matrix provides actual OS and architecture executables', () => {
  const platforms = ['darwin-arm64','darwin-x64','linux-arm64','linux-x64','win32-arm64','win32-x64'];
  for (const name of ['uv','pandoc','memos','glance','vibe-kanban','yt-dlp','ffmpeg']) {
    assert.deepEqual(Object.keys(releases[name].platforms).sort(), platforms, name);
    for (const assets of Object.values(releases[name].platforms)) for (const asset of assets) {
      assert.match(asset.url, /^https:\/\/github\.com\//);
      assert.match(asset.sha256, /^[0-9a-f]{64}$/);
    }
  }
  assert.equal(toolOutput('paradev', 'darwin-arm64'), 'Paradev.app');
  assert.equal(toolOutput('paradev', 'linux-x64'), 'paradev.AppImage');
  assert.equal(toolOutput('paradev', 'win32-x64'), null);
  assert.equal(toolOutput('paradev', 'linux-arm64'), null);
});

test('a mismatched download cannot pass checksum verification', async t => {
  const dir = temporary(t);
  const digest = createHash('sha256').update('trusted release').digest('hex');
  await downloadVerified('https://github.com/fake/tool', digest, path.join(dir, 'ok'), async () => new Response('trusted release'));
  assert.equal(fs.readFileSync(path.join(dir, 'ok'), 'utf8'), 'trusted release');
  await assert.rejects(downloadVerified('https://github.com/fake/tool', digest, path.join(dir, 'bad'), async () => new Response('bad payload')), /SHA-256 mismatch/);
});

test('bad staging and rename failures preserve the previous workspace', t => {
  const dir = temporary(t);
  const target = path.join(dir, 'a plugin');
  const add = (location, version) => fs.writeFileSync(path.join(location, 'manifest.json'), JSON.stringify({ name: 'Example', actions: [], version }));
  const installed = () => JSON.parse(fs.readFileSync(path.join(target, 'manifest.json'))).version;
  installWorkspace(target, stage => add(stage, '1'));
  assert.throws(() => installWorkspace(target, stage => {
    fs.writeFileSync(path.join(stage, 'manifest.json'), '{}');
  }), /Invalid workspace manifest/);
  assert.equal(installed(), '1');

  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (from.includes('.workbench-stage-') && to === target) throw new Error('simulated rename failure');
    return rename(from, to);
  });
  assert.throws(() => installWorkspace(target, stage => add(stage, '2')), /simulated rename failure/);
  assert.equal(installed(), '1');
  t.mock.restoreAll();
  installWorkspace(target, stage => add(stage, '2'));
  assert.equal(installed(), '2');
  assert.deepEqual(fs.readdirSync(dir), ['a plugin']);

  fs.renameSync(target, path.join(dir, '.workbench-backup-a plugin'));
  restoreWorkspaceBackups(dir);
  assert.equal(installed(), '2');
});

test('managed dependencies are excluded from installed copies and authors retain timestamps', t => {
  const dir = temporary(t);
  const source = path.join(dir, 'source');
  fs.mkdirSync(path.join(source, 'venv'), { recursive: true });
  fs.mkdirSync(path.join(source, 'bin'));
  fs.mkdirSync(path.join(source, 'scripts'));
  const file = path.join(source, 'scripts', 'python.lock');
  fs.writeFileSync(file, '');
  fs.utimesSync(file, 1700000000, 1700000000);
  copyWorkspace(source, path.join(dir, 'dest'), 'bilinote');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'dest')), ['scripts']);
  assert.equal(fs.statSync(path.join(dir, 'dest', 'scripts', 'python.lock')).mtimeMs, 1700000000000);
});

test('BareHands upgrades preserve the custom configuration and media', t => {
  const dir = temporary(t);
  const target = path.join(dir, 'barehands-holo');
  const app = path.join(target, 'app');
  const manifest = { id: 'barehands-holo', name: 'BareHands Holo', actions: [] };
  installWorkspace(target, stage => {
    fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(manifest));
    fs.mkdirSync(path.join(stage, 'app', 'media'), { recursive: true });
    fs.writeFileSync(path.join(stage, 'app', 'barehands.json'), '{"name":"Custom UI"}');
    fs.writeFileSync(path.join(stage, 'app', 'media', 'prop.txt'), 'custom prop');
  });
  installWorkspace(target, stage => {
    fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify({ ...manifest, version: '2' }));
    fs.mkdirSync(path.join(stage, 'app', 'media'), { recursive: true });
  });
  assert.equal(fs.readFileSync(path.join(app, 'barehands.json'), 'utf8'), '{"name":"Custom UI"}');
  assert.equal(fs.readFileSync(path.join(app, 'media', 'prop.txt'), 'utf8'), 'custom prop');
});
