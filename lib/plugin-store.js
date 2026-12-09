/**
 * 插件商店后台服务（纯 Node 模块，可在单元测试与主进程中直接复用）
 * ---------------------------------------------------------------
 * 职责：
 *  1. 提供完整目录与当前Installed状态的实时合并视图
 *  2. 提供多维度检索、分类/形态筛选与排序（纯函数）
 *  3. 安全安装：
 *     - 官方本地包（plugins/<id>）：整包原子复制到工作区目录
 *     - GitHub 高星项目：生成标准跨平台工作区包（manifest.json + SDK 助手脚本 + 内嵌预览）
 */
const fs = require('node:fs');
const path = require('node:path');
const { CATEGORIES, COLLECTIONS, STORE_CATALOG } = require('./store-catalog');

const SKIP_NAMES = new Set(['node_modules', '.git', '.DS_Store', '__MACOSX', '.vscode']);

function safeCopyDir(srcDir, destDir) {
  fs.cpSync(srcDir, destDir, {
    recursive: true,
    verbatimSymlinks: true,
    filter: (src) => {
      const parts = path.relative(srcDir, src).split(path.sep);
      const name = parts[parts.length - 1];
      // .app 是带签名的整体，少一个文件系统就会拒绝运行
      if (parts.slice(0, -1).some((p) => p.endsWith('.app'))) return true;
      // 只跳过包根目录的开发依赖；更深层的 node_modules 是插件自带的运行文件
      if (name === 'node_modules') return parts.length > 1;
      return !SKIP_NAMES.has(name);
    }
  });
}

/** 这个文件夹是不是该插件自己的（可以覆盖重装） */
function ownsDir(dir, id) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8').replace(/^\uFEFF/, ''));
    return (m.id || id) === id;
  } catch { return false; }   // 认不出来就当是用户的，不动它
}

function atomicInstallDir(managedDir, id, preserveExisting, populateFn) {
  fs.mkdirSync(managedDir, { recursive: true });
  const staging = fs.mkdtempSync(path.join(managedDir, '.store-install-'));
  const stagedPkg = path.join(staging, id);
  try {
    fs.mkdirSync(stagedPkg, { recursive: true });
    populateFn(stagedPkg);
    let target = path.join(managedDir, id);
    // 同名文件夹里如果是别的工作区（用户自己建的），换个文件夹名，不能覆盖它
    if (preserveExisting || (fs.existsSync(target) && !ownsDir(target, id))) {
      for (let suffix = 2; fs.existsSync(target); suffix++) {
        target = path.join(managedDir, id + '-' + suffix);
      }
    } else if (fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
    fs.renameSync(stagedPkg, target);
    return target;
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

function buildHelperScript() {
  return `'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const meta = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'meta.json'), 'utf8'));

function probe(cmd, args = ['--version']) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true });
  if (res.error || res.status !== 0) return null;
  const line = String(res.stdout || res.stderr || '').trim().split(/\\r?\\n/)[0] || 'Installed';
  return line;
}

function runtimeProbes(kind) {
  const common = [['git', ['--version'], 'Git (for cloning repositories)']];
  const map = {
    node: [['node', ['-v'], 'Node.js'], ['npm', ['-v'], 'npm']],
    python: [['python3', ['--version'], 'Python 3'], ['python', ['--version'], 'Python']],
    docker: [['docker', ['--version'], 'Docker']],
    go: [['go', ['version'], 'Go']],
    ffmpeg: [['ffmpeg', ['-version'], 'FFmpeg']],
    'yt-dlp': [['yt-dlp', ['--version'], 'yt-dlp'], ['ffmpeg', ['-version'], 'FFmpeg (optional, for merging high-quality streams)']],
    pandoc: [['pandoc', ['--version'], 'Pandoc']],
    php: [['php', ['-v'], 'PHP']]
  };
  return [...common, ...(map[kind] || [])];
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'show-guide';

  if (cmd === 'open-github') {
    if (!meta.url) throw new Error('This project has no GitHub repository URL.');
    console.log('Opening GitHub repository: ' + meta.url);
    await sdk.request('openUrl', { url: meta.url });
    console.log('Opened the default browser.');
    return;
  }

  if (cmd === 'clone-repo') {
    if (!meta.url) throw new Error('This project has no GitHub repository URL.');
    if (!probe('git')) throw new Error('Install Git before cloning this repository.');
    const parent = await sdk.request('folder', { title: 'Choose a folder for the ' + meta.name + ' source code' });
    if (!parent) { sdk.cancelled(); return; }
    const folderName = (meta.repo && meta.repo.split('/').pop()) || meta.id;
    const dest = path.join(parent, folderName);
    if (fs.existsSync(dest)) throw new Error('The destination folder already exists: ' + dest);
    console.log('Repository: ' + meta.url);
    console.log('Destination: ' + dest);
    await sdk.run('git', ['clone', '--depth', '1', meta.url, dest]);
    console.log('✓ Repository cloned to ' + dest);
    const openNow = await sdk.request('confirm', {
      title: 'Repository cloned',
      message: 'Source code saved to ' + dest + '. Open the folder now?'
    });
    if (openNow) await sdk.request('openPath', { path: dest });
    return;
  }

  if (cmd === 'check-env') {
    console.log('══ ' + meta.name + ' · Local requirements check ══');
    console.log('System: ' + process.platform + ' (' + process.arch + ')');
    console.log('Platform support: ' + meta.platformNote);
    console.log('Requirements: ' + meta.dependency);
    console.log('');
    for (const [bin, args, label] of runtimeProbes(meta.runtimeCheck)) {
      const ver = probe(bin, args);
      console.log((ver ? '[✓] ' : '[✗] ') + label + ': ' + (ver || 'Not found'));
    }
    if (meta.demoUrl) {
      console.log('');
      console.log('An online version is available. Select Open ' + meta.name + ' to use the embedded version.');
    }
    return;
  }

  console.log('════════════════════════════════════════════════════');
  console.log((meta.icon || '📦') + ' ' + meta.name + (meta.starsLabel ? '  ★ ' + meta.starsLabel : ''));
  if (meta.repo) console.log('GitHub: ' + meta.url);
  console.log('Suggested plugin type: ' + meta.mode);
  console.log('Supported platforms: ' + meta.platformNote);
  console.log('Dependencies: ' + meta.dependency);
  if (meta.linkedApps) console.log('App integrations: ' + meta.linkedApps);
  if (meta.visualStyle) console.log('Visual style: ' + meta.visualStyle);
  console.log('────────────────────────────────────────────────────');
  console.log('Highlights: ' + meta.highlights);
  console.log('Workbench integration: ' + meta.integrationPlan);
  console.log('════════════════════════════════════════════════════');
});
`;
}

function buildReadme(item) {
  const lines = [
    `# ${item.icon || '📦'} ${item.name}`,
    '',
    `> Installed by the Workbench Plugin Store.`,
    '',
    `- **GitHub repository**:${item.url || 'Official local plugin'}`,
    `- **GitHub Stars**：${item.starsLabel}`,
    `- **Recommended **:${item.mode}`,
    `- ** Cross Platform Support**:${item.platformNote}`,
    `- ** External dependence**:${item.dependency}`
  ];
  if (item.linkedApps) lines.push(`- **Continue application**:${item.linkedApps}`);
  if (item.visualStyle) lines.push(`- ** Visualization**:${item.visualStyle}`);
  lines.push('', '# Core bright spot', '', item.highlights, '', '# Workbench Fitness Programme', '', item.integrationPlan, '');
  return lines.join('\n');
}

function buildStarterManifest(item) {
  const actions = [];
  if (item.demoUrl) {
    actions.push({
      id: 'open-web',
      title: `Embedded Open ${item.name}`,
      icon: '🌐',
      command: item.demoUrl,
      web: item.demoUrl
    });
  }
  if (item.url) {
    actions.push({
      id: 'open-github',
      title: 'Open GitHub Repository',
      icon: '⭐',
      script: 'scripts/helper.js',
      args: ['open-github']
    });
    actions.push({
      id: 'clone-repo',
      title: 'Cloning source to local',
      icon: '📥',
      script: 'scripts/helper.js',
      args: ['clone-repo']
    });
  }
  actions.push({
    id: 'check-env',
    title: 'Check the local operating environment',
    icon: '🩺',
    script: 'scripts/helper.js',
    args: ['check-env']
  });
  actions.push({
    id: 'show-guide',
    title: 'View Access and Adaptation Schemes',
    icon: '📖',
    script: 'scripts/helper.js',
    args: ['show-guide']
  });

  return {
    id: item.id,
    name: item.name,
    icon: item.icon || '📦',
    description: item.summary,
    version: '1.0.0',
    permissions: ['exec'],
    storeId: item.id,
    repo: item.repo || '',
    homepage: item.url || '',
    actions
  };
}

/** 获取带安装状态的完整商店列表 */
function listStoreItems({ workspaces = [], localPluginsDir = '', platform = process.platform } = {}) {
  const byId = new Map();
  for (const w of workspaces) {
    if (w && w.id) byId.set(w.id, w);
    if (w && w.storeId) byId.set(w.storeId, w);
  }

  return STORE_CATALOG.map((item, index) => {
    const installedWs = byId.get(item.id) || null;
    const localDir = item.localSource && localPluginsDir
      ? path.join(localPluginsDir, item.localSource)
      : '';
    const localAvailable = !!(localDir && fs.existsSync(path.join(localDir, 'manifest.json')));

    return {
      ...item,
      order: index,
      collectionLabel: COLLECTIONS[item.collection] || '',
      installed: !!installedWs,
      installedDir: installedWs ? installedWs.dir : null,
      installedVersion: installedWs ? installedWs.version : null,
      localAvailable,
      platformSupported: !Array.isArray(item.platforms) || item.platforms.includes(platform),
      hasWebPreview: !!item.demoUrl
    };
  });
}

/** 纯函数：搜索、多维筛选与排序 */
function filterStoreItems(items, options = {}) {
  const {
    query = '',
    category = 'all',
    mode = 'all',
    onlyLocalReady = false,
    onlyInstalled = false,
    onlyWebPreview = false,
    onlyZeroDep = false,
    sort = 'recommended'
  } = options;

  const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);

  const filtered = items.filter((item) => {
    if (category && category !== 'all' && item.category !== category) return false;
    if (mode && mode !== 'all' && !(item.modeTags || []).includes(mode)) return false;
    if (onlyLocalReady && !item.localAvailable) return false;
    if (onlyInstalled && !item.installed) return false;
    if (onlyWebPreview && !item.hasWebPreview) return false;
    if (onlyZeroDep && !item.zeroDep) return false;

    if (tokens.length) {
      const haystack = [
        item.name,
        item.id,
        item.repo,
        item.summary,
        item.highlights,
        item.integrationPlan,
        item.linkedApps,
        item.visualStyle,
        item.dependency,
        item.platformNote,
        item.mode,
        item.collectionLabel,
        ...(item.tags || [])
      ].filter(Boolean).join(' ').toLowerCase();

      if (!tokens.every((t) => haystack.includes(t))) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (sort === 'stars') {
    sorted.sort((a, b) => (b.stars || 0) - (a.stars || 0) || a.order - b.order);
  } else if (sort === 'name') {
    sorted.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  } else if (sort === 'installed') {
    sorted.sort((a, b) => Number(b.installed) - Number(a.installed) || (b.stars || 0) - (a.stars || 0) || a.order - b.order);
  } else {
    sorted.sort((a, b) => a.order - b.order);
  }
  return sorted;
}

/** 安装插件到工作区目录（支持官方本地包整包复制 + GitHub 高星项目标准包生成） */
function installStorePlugin({ itemId, managedDir, localPluginsDir = '', preserveExisting = false }) {
  const id = String(itemId || '').trim();
  const item = STORE_CATALOG.find((x) => x.id === id);
  if (!item) return { ok: false, error: 'This item was not found in the plugin shop:' + id };
  if (!managedDir) return { ok: false, error: 'Cannot initialise Evolution\'s mail component.' };

  try {
    if (item.localSource && localPluginsDir) {
      const srcDir = path.join(localPluginsDir, item.localSource);
      if (fs.existsSync(path.join(srcDir, 'manifest.json'))) {
        const dest = atomicInstallDir(managedDir, item.id, preserveExisting, (staged) => {
          safeCopyDir(srcDir, staged);
        });
        return {
          ok: true,
          installType: 'local-package',
          workspace: { id: item.id, name: item.name, icon: item.icon, dir: dest }
        };
      }
    }

    const manifest = buildStarterManifest(item);
    const dest = atomicInstallDir(managedDir, item.id, preserveExisting, (staged) => {
      fs.writeFileSync(path.join(staged, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
      fs.writeFileSync(path.join(staged, 'meta.json'), JSON.stringify(item, null, 2), 'utf8');
      fs.writeFileSync(path.join(staged, 'README.md'), buildReadme(item), 'utf8');
      const scriptsDir = path.join(staged, 'scripts');
      fs.mkdirSync(scriptsDir, { recursive: true });
      fs.writeFileSync(path.join(scriptsDir, 'helper.js'), buildHelperScript(), 'utf8');
    });

    return {
      ok: true,
      installType: 'github-starter',
      workspace: { id: item.id, name: item.name, icon: item.icon, dir: dest }
    };
  } catch (err) {
    return { ok: false, error: 'Could not install plugin: ' + err.message };
  }
}

module.exports = {
  CATEGORIES,
  COLLECTIONS,
  STORE_CATALOG,
  listStoreItems,
  filterStoreItems,
  installStorePlugin,
  buildStarterManifest
};
