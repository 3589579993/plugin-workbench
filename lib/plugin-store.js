/**
 * 插件商店后台服务（纯 Node 模块，可在单元测试与主进程中直接复用）
 * ---------------------------------------------------------------
 * 职责：
 *  1. 提供完整目录与当前已安装状态的实时合并视图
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

function atomicInstallDir(managedDir, id, preserveExisting, populateFn) {
  fs.mkdirSync(managedDir, { recursive: true });
  const staging = fs.mkdtempSync(path.join(managedDir, '.store-install-'));
  const stagedPkg = path.join(staging, id);
  try {
    fs.mkdirSync(stagedPkg, { recursive: true });
    populateFn(stagedPkg);
    let target = path.join(managedDir, id);
    if (preserveExisting) {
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
  const line = String(res.stdout || res.stderr || '').trim().split(/\\r?\\n/)[0] || '已安装';
  return line;
}

function runtimeProbes(kind) {
  const common = [['git', ['--version'], 'Git（用于克隆仓库）']];
  const map = {
    node: [['node', ['-v'], 'Node.js'], ['npm', ['-v'], 'npm']],
    python: [['python3', ['--version'], 'Python 3'], ['python', ['--version'], 'Python']],
    docker: [['docker', ['--version'], 'Docker']],
    go: [['go', ['version'], 'Go']],
    ffmpeg: [['ffmpeg', ['-version'], 'FFmpeg']],
    'yt-dlp': [['yt-dlp', ['--version'], 'yt-dlp'], ['ffmpeg', ['-version'], 'FFmpeg（可选，用于高清合并）']],
    pandoc: [['pandoc', ['--version'], 'Pandoc']],
    php: [['php', ['-v'], 'PHP']]
  };
  return [...common, ...(map[kind] || [])];
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'show-guide';

  if (cmd === 'open-github') {
    if (!meta.url) throw new Error('该项目没有关联 GitHub 仓库地址');
    console.log('正在浏览器中打开 GitHub 仓库：' + meta.url);
    await sdk.request('openUrl', { url: meta.url });
    console.log('已请求系统默认浏览器打开。');
    return;
  }

  if (cmd === 'clone-repo') {
    if (!meta.url) throw new Error('该项目没有关联 GitHub 仓库地址');
    if (!probe('git')) throw new Error('未检测到 git，请先安装 Git 后再克隆源码');
    const parent = await sdk.request('folder', { title: '选择保存 ' + meta.name + ' 源码的目录' });
    if (!parent) { sdk.cancelled(); return; }
    const folderName = (meta.repo && meta.repo.split('/').pop()) || meta.id;
    const dest = path.join(parent, folderName);
    if (fs.existsSync(dest)) throw new Error('目标目录已存在：' + dest);
    console.log('仓库地址：' + meta.url);
    console.log('目标目录：' + dest);
    await sdk.run('git', ['clone', '--depth', '1', meta.url, dest]);
    console.log('✓ 源码已克隆至：' + dest);
    const openNow = await sdk.request('confirm', {
      title: '克隆完成',
      message: '源码已下载到 ' + dest + '，是否立即在文件管理器中打开？'
    });
    if (openNow) await sdk.request('openPath', { path: dest });
    return;
  }

  if (cmd === 'check-env') {
    console.log('══ ' + meta.name + ' · 本地环境依赖检测 ══');
    console.log('当前系统：' + process.platform + ' (' + process.arch + ')');
    console.log('跨平台说明：' + meta.platformNote);
    console.log('依赖要求：' + meta.dependency);
    console.log('');
    for (const [bin, args, label] of runtimeProbes(meta.runtimeCheck)) {
      const ver = probe(bin, args);
      console.log((ver ? '[✓] ' : '[✗] ') + label + '：' + (ver || '未检测到'));
    }
    if (meta.demoUrl) {
      console.log('');
      console.log('提示：本项目提供在线 Web 版本，可直接点击「内嵌打开 ' + meta.name + '」免配置使用。');
    }
    return;
  }

  console.log('════════════════════════════════════════════════════');
  console.log((meta.icon || '📦') + ' ' + meta.name + (meta.starsLabel ? '  ★ ' + meta.starsLabel : ''));
  if (meta.repo) console.log('GitHub：' + meta.url);
  console.log('推荐形态：' + meta.mode);
  console.log('支持平台：' + meta.platformNote);
  console.log('外部依赖：' + meta.dependency);
  if (meta.linkedApps) console.log('联动应用：' + meta.linkedApps);
  if (meta.visualStyle) console.log('表现形式：' + meta.visualStyle);
  console.log('────────────────────────────────────────────────────');
  console.log('【核心亮点】' + meta.highlights);
  console.log('【工作台适配方案】' + meta.integrationPlan);
  console.log('════════════════════════════════════════════════════');
});
`;
}

function buildReadme(item) {
  const lines = [
    `# ${item.icon || '📦'} ${item.name}`,
    '',
    `> 由可插件化工作台「插件商店」自动安装生成。`,
    '',
    `- **GitHub 仓库**：${item.url || '官方内置插件'}`,
    `- **GitHub Stars**：${item.starsLabel}`,
    `- **推荐形态**：${item.mode}`,
    `- **跨平台支持**：${item.platformNote}`,
    `- **外部依赖**：${item.dependency}`
  ];
  if (item.linkedApps) lines.push(`- **联动应用**：${item.linkedApps}`);
  if (item.visualStyle) lines.push(`- **可视化形式**：${item.visualStyle}`);
  lines.push('', '## 核心亮点', '', item.highlights, '', '## 工作台适配方案', '', item.integrationPlan, '');
  return lines.join('\n');
}

function buildStarterManifest(item) {
  const actions = [];
  if (item.demoUrl) {
    actions.push({
      id: 'open-web',
      title: `内嵌打开 ${item.name}`,
      icon: '🌐',
      command: item.demoUrl,
      web: item.demoUrl
    });
  }
  if (item.url) {
    actions.push({
      id: 'open-github',
      title: '打开 GitHub 仓库',
      icon: '⭐',
      script: 'scripts/helper.js',
      args: ['open-github']
    });
    actions.push({
      id: 'clone-repo',
      title: '克隆源码到本地',
      icon: '📥',
      script: 'scripts/helper.js',
      args: ['clone-repo']
    });
  }
  actions.push({
    id: 'check-env',
    title: '检查本地运行环境',
    icon: '🩺',
    script: 'scripts/helper.js',
    args: ['check-env']
  });
  actions.push({
    id: 'show-guide',
    title: '查看接入与改造方案',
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
    sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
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
  if (!item) return { ok: false, error: '插件商店中找不到该项目：' + id };
  if (!managedDir) return { ok: false, error: '缺少工作区安装目录' };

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
    return { ok: false, error: '安装失败：' + err.message };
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
