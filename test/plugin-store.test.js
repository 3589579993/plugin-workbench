'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  CATEGORIES,
  STORE_CATALOG,
  listStoreItems,
  filterStoreItems,
  installStorePlugin
} = require('../lib/plugin-store');
const { validateAction, resolveAction } = require('../lib/action-spec');

const LOCAL_PLUGINS_DIR = path.join(__dirname, '..', 'plugins');

test('catalog contains all 75 plugins with unique valid metadata', () => {
  assert.equal(STORE_CATALOG.length, 75);
  assert.ok(!STORE_CATALOG.some(item => item.id === 'wechatsync'));

  const ids = new Set();
  const repos = new Set();
  const validCategories = new Set(CATEGORIES.map(c => c.id));
  const counts = { official: 0, featured30: 0, crossapp10: 0, aiagent10: 0, uibackground: 0, decorpet: 0 };

  for (const item of STORE_CATALOG) {
    assert.ok(item.id && /^[a-z0-9-]+$/.test(item.id), 'invalid id: ' + item.id);
    assert.ok(!ids.has(item.id), 'duplicate id: ' + item.id);
    ids.add(item.id);

    assert.ok(item.name && item.summary && item.highlights && item.integrationPlan, 'missing text: ' + item.id);
    assert.ok(validCategories.has(item.category), 'invalid category: ' + item.category);
    assert.ok(Array.isArray(item.platforms) && item.platforms.length > 0);
    assert.ok(Array.isArray(item.modeTags) && item.modeTags.length > 0);
    counts[item.collection] = (counts[item.collection] || 0) + 1;

    if (item.collection !== 'official') {
      assert.ok(item.repo && item.repo.includes('/'), 'missing repo: ' + item.id);
      assert.ok(!repos.has(item.repo.toLowerCase()), 'duplicate repo: ' + item.repo);
      repos.add(item.repo.toLowerCase());
      assert.match(item.url, /^https:\/\/github\.com\//);
      if (!['uibackground', 'decorpet'].includes(item.collection)) assert.ok(item.stars >= 4000, 'stars should be >= 4k: ' + item.id);
    }
    if (item.demoUrl) {
      assert.match(item.demoUrl, /^https:\/\//);
    }
  }

  assert.deepEqual(counts, { official: 3, featured30: 31, crossapp10: 9, aiagent10: 10, uibackground: 12, decorpet: 10 });
});

test('listStoreItems merges installed workspace status and local package availability', () => {
  const items = listStoreItems({
    workspaces: [{ id: 'excalidraw', dir: '/tmp/ws/excalidraw', version: '1.0.0' }],
    localPluginsDir: LOCAL_PLUGINS_DIR,
    platform: 'darwin'
  });

  const excalidraw = items.find(x => x.id === 'excalidraw');
  assert.equal(excalidraw.installed, true);
  assert.equal(excalidraw.installedDir, '/tmp/ws/excalidraw');
  assert.equal(excalidraw.hasWebPreview, true);

  const devPanel = items.find(x => x.id === 'dev-panel');
  assert.equal(devPanel.localAvailable, true);
  assert.equal(devPanel.installed, false);

  const paradevWin = listStoreItems({ workspaces: [], localPluginsDir: LOCAL_PLUGINS_DIR, platform: 'win32' })
    .find(x => x.id === 'paradev-superset');
  assert.equal(paradevWin.platformSupported, false);
});

test('filterStoreItems supports multi-keyword search, category, mode, toggles and sorting', () => {
  const items = listStoreItems({
    workspaces: [{ id: 'pixel-agents', dir: '/tmp/ws/pixel-agents', version: '1.0.0' }],
    localPluginsDir: LOCAL_PLUGINS_DIR,
    platform: 'darwin'
  });

  const pixelRes = filterStoreItems(items, { query: 'pixel office' });
  assert.ok(pixelRes.some(x => x.id === 'pixel-agents'));
  assert.ok(pixelRes.some(x => x.id === 'star-office-ui'));

  assert.deepEqual(CATEGORIES.map(c => c.id), ['all', 'ai-agent', 'dev', 'office', 'life', 'ui-background']);

  const aiAgent = filterStoreItems(items, { category: 'ai-agent' });
  assert.equal(aiAgent.length, 12);

  const devCat = filterStoreItems(items, { category: 'dev' });
  assert.equal(devCat.length, 8);

  const officeCat = filterStoreItems(items, { category: 'office' });
  assert.equal(officeCat.length, 19);

  const lifeCat = filterStoreItems(items, { category: 'life' });
  assert.equal(lifeCat.length, 14);

  const interfacePlugins = filterStoreItems(items, { category: 'ui-background' });
  assert.equal(interfacePlugins.length, 22);
  assert.ok(interfacePlugins.every(item => item.localAvailable));

  const onlyLocal = filterStoreItems(items, { onlyLocalReady: true });
  assert.equal(onlyLocal.length, 48);
  assert.ok(onlyLocal.every(x => x.localAvailable));

  const onlyWeb = filterStoreItems(items, { onlyWebPreview: true });
  assert.ok(onlyWeb.length >= 10);
  assert.ok(onlyWeb.every(x => x.hasWebPreview));

  const onlyZero = filterStoreItems(items, { onlyZeroDep: true });
  assert.ok(onlyZero.every(x => x.zeroDep));

  const onlyInst = filterStoreItems(items, { onlyInstalled: true });
  assert.deepEqual(onlyInst.map(x => x.id), ['pixel-agents']);

  const byStars = filterStoreItems(items, { sort: 'stars' });
  assert.ok(byStars[0].stars >= byStars[1].stars);
  assert.ok(byStars[0].stars >= 200000);
});

test('installStorePlugin copies official local packages and generates valid GitHub starter packages', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-store-test-'));
  try {
    // 1. Official local package copy
    const rLocal = installStorePlugin({
      itemId: 'dev-panel',
      managedDir: tmp,
      localPluginsDir: LOCAL_PLUGINS_DIR
    });
    assert.equal(rLocal.ok, true);
    assert.equal(rLocal.installType, 'local-package');
    assert.ok(fs.existsSync(path.join(rLocal.workspace.dir, 'manifest.json')));
    assert.ok(fs.existsSync(path.join(rLocal.workspace.dir, 'scripts', 'actions.js')));

    // 2. GitHub plugin with web preview (Excalidraw)
    const rWeb = installStorePlugin({
      itemId: 'excalidraw',
      managedDir: tmp,
      localPluginsDir: LOCAL_PLUGINS_DIR
    });
    assert.equal(rWeb.ok, true);
    assert.equal(rWeb.installType, 'github-starter');
    const webManifest = JSON.parse(fs.readFileSync(path.join(rWeb.workspace.dir, 'manifest.json'), 'utf8'));
    assert.equal(webManifest.id, 'excalidraw');
    assert.equal(webManifest.actions[0].web, 'https://excalidraw.com/');
    webManifest.actions.forEach((a, i) => {
      assert.doesNotThrow(() => validateAction(a, i));
      assert.equal(resolveAction(a).available, true);
    });
    assert.ok(fs.existsSync(path.join(rWeb.workspace.dir, 'scripts', 'helper.js')));
    assert.ok(fs.existsSync(path.join(rWeb.workspace.dir, 'README.md')));

    // 3. GitHub CLI/Agent plugin without demoUrl (star-office-ui)
    const rAgent = installStorePlugin({
      itemId: 'star-office-ui',
      managedDir: tmp,
      localPluginsDir: LOCAL_PLUGINS_DIR
    });
    assert.equal(rAgent.ok, true);
    const agentManifest = JSON.parse(fs.readFileSync(path.join(rAgent.workspace.dir, 'manifest.json'), 'utf8'));
    assert.equal(agentManifest.actions.some(a => a.id === 'clone-repo'), true);
    assert.equal(agentManifest.actions.some(a => a.id === 'check-env'), true);
    agentManifest.actions.forEach((a, i) => assert.doesNotThrow(() => validateAction(a, i)));

    // 4. Unknown plugin rejected cleanly
    const rBad = installStorePlugin({
      itemId: '../evil',
      managedDir: tmp,
      localPluginsDir: LOCAL_PLUGINS_DIR
    });
    assert.equal(rBad.ok, false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('store install keeps runtime files: nested node_modules and everything inside .app bundles', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-store-copy-'));
  try {
    const src = path.join(tmp, 'plugins', 'pandoc');
    const put = rel => {
      fs.mkdirSync(path.dirname(path.join(src, rel)), { recursive: true });
      fs.writeFileSync(path.join(src, rel), '{"name":"Fixture","actions":[]}');
    };
    const keep = ['manifest.json', 'app/vendor_modules/send/node_modules/ms/index.js', 'app/X.app/Contents/node_modules/a.js', 'app/X.app/Contents/.DS_Store'];
    const skip = ['node_modules/dev.js', 'app/.DS_Store', '.git/config'];
    [...keep, ...skip].forEach(put);
    const r = installStorePlugin({ itemId: 'pandoc', managedDir: path.join(tmp, 'ws'), localPluginsDir: path.join(tmp, 'plugins') });
    assert.equal(r.ok, true);
    keep.forEach(f => assert.ok(fs.existsSync(path.join(r.workspace.dir, f)), '应保留 ' + f));
    skip.forEach(f => assert.ok(!fs.existsSync(path.join(r.workspace.dir, f)), '应跳过 ' + f));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('service scripts report a crashed engine as failure (non-zero exit code)', { skip: process.platform === 'win32' }, async () => {
  const { spawn } = require('node:child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-svc-fail-'));
  try {
    // 用一启动就报错退出的假引擎；端口换掉，避免碰到正在运行的真服务
    const dir = path.join(tmp, 'memos');
    fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'bin'));
    const script = fs.readFileSync(path.join(LOCAL_PLUGINS_DIR, 'memos', 'scripts', 'server.js'), 'utf8').replace('18360', '18369');
    fs.writeFileSync(path.join(dir, 'scripts', 'server.js'), script);
    const cache = path.join(tmp, 'data', 'runtime', 'memos-26.11.3-' + process.platform + '-' + process.arch);
    fs.mkdirSync(cache, { recursive: true });
    fs.writeFileSync(path.join(cache, 'memos'), '#!/bin/sh\nexit 3\n', { mode: 0o755 });
    const child = spawn(process.execPath, [path.join(dir, 'scripts', 'server.js'), 'start'], {
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
      env: { ...process.env, WB_SDK_PATH: path.join(__dirname, '..', 'lib', 'plugin-sdk.js'), WB_DATA_DIR: path.join(tmp, 'data') }
    });
    let err = '';
    child.stderr.on('data', d => { err += d; });
    const code = await new Promise(resolve => child.on('close', resolve));
    assert.equal(code, 1);
    assert.match(err, /exited unexpectedly \(3\)/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
