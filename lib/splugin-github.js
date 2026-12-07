const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');

const API = 'https://api.github.com';
const RAW = 'https://raw.githubusercontent.com';
const DOCX = 'AlJohri/docx2pdf';
const docxRevision = 'aef5cec1d93da629a3727df7d9955804213b7062';
const docxFiles = [
  { path: 'docx2pdf/__init__.py', size: 5205, sha: '5943106a01abcdc9f777cde98404b9fee893703b' },
  { path: 'LICENSE', size: 1065, sha: '87e3cc44a56a5f2bb5652bcc6a16feb486a155f5' }
];
const permissive = new Set(['MIT', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'Unlicense', 'CC0-1.0', 'Zlib']);
const openSource = /^(?:A?GPL-|LGPL-|MPL-|EPL-|Artistic-)/;
const staticFile = /\.(?:html?|css|m?js|json|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|txt|csv|wasm)$/i;
const sha = /^[a-f0-9]{40}$/;
const repoName = /^[a-z0-9][a-z0-9-]*\/[a-z0-9_][a-z0-9_.-]*$/i;
const legalFile = /^(?:licen[cs]e|copying|notice)(?:\.[a-z]+)?$/i;

function isOpen(license) { return permissive.has(license) || openSource.test(license); }

function safePath(name) {
  return name.length <= 220 && name.split('/').every(part =>
    /^[\p{L}\p{N}_.@+() -]+$/u.test(part) && !/[. ]$/.test(part) &&
    !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part));
}

function wantsWordToPdf(keywords) {
  return keywords.some(word => /(?:word|docx).*pdf/i.test(word));
}

function isGitHubFollowup(text) {
  return /github/i.test(text) && /^(?:你|不能|能不能|可以|能否|那|请|也|改|从|用|去|github)/i.test(text.trim()) &&
    /^(?:(?:你|那|请|也|改成|换成|改|去|能不能|不能|能否|是否|可以|不可以|从|用|在|再|直接|帮我|就|吗|么|嘛|马|呀|啦|里|面|上|找|搜索|搜|查找|查|一下|看看|试试|试一试|开源|插件|仓库|上面|刚才|上一轮|之前|那个|这个|的|github|[\s？，。?!.！、]))+$/i.test(text.trim());
}

function createGitHub({ fetcher, workspaceDir, validate, wordAvailable }) {
  const plans = new Map();
  const searchCache = new Map();

  async function request(base, route, signal) {
    const response = await fetcher(base + route, {
      redirect: 'error',
      headers: { Accept: base === API ? 'application/vnd.github+json' : '*/*', 'User-Agent': 'Workbench-Splugin' },
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000)
    });
    if (response.ok) return response;
    if (response.status === 403 || response.status === 429) throw new Error('GitHub 暂时限制了请求次数，请稍后再试。');
    throw new Error('GitHub 请求失败（HTTP ' + response.status + '）。');
  }

  const json = async (route, signal) => (await request(API, route, signal)).json();

  async function search(keywords, signal) {
    const terms = [...new Set(keywords.map(term => term.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().slice(0, 110)).filter(Boolean))].slice(0, 2);
    const wordConversion = wantsWordToPdf(keywords);
    const key = JSON.stringify([wordConversion, terms]);
    const cached = searchCache.get(key);
    if (cached && cached.expires > Date.now()) return cached.result;
    const calls = terms.map(term => json('/search/repositories?' + new URLSearchParams({
      q: term + ' in:name,description,readme is:public archived:false fork:false', per_page: '14'
    }), signal).then(result => result.items || []));
    const results = await Promise.allSettled(calls);
    if (signal?.aborted) throw new Error('已停止本次请求。');
    const matches = new Map();
    if (wordConversion) matches.set(DOCX.toLowerCase(), {
      name: DOCX, url: 'https://github.com/' + DOCX, license: 'MIT',
      description: 'Word 转 PDF。此版本已有 Workbench 适配，需要本机 Microsoft Word。'
    });
    for (const result of results) {
      if (result.status !== 'fulfilled') continue;
      for (const item of result.value) {
        const license = item.license?.spdx_id;
        if (item.private || !repoName.test(item.full_name) || !isOpen(license)) continue;
        if (wordConversion && !/(?:word|docx)[ _-]*(?:to|2|into)[ _-]*pdf/i.test(item.full_name + ' ' + (item.description || ''))) continue;
        if (!matches.has(item.full_name.toLowerCase())) matches.set(item.full_name.toLowerCase(), {
          name: item.full_name, description: item.description || '',
          url: 'https://github.com/' + item.full_name, license
        });
      }
    }
    const liveError = results.some(result => result.status === 'fulfilled') ? ''
      : results[0]?.reason?.message || '我没有可用于搜索 GitHub 的检索词。';
    const result = { repositories: [...matches.values()].slice(0, 5), error: liveError };
    if (!liveError) {
      if (searchCache.size >= 20) searchCache.delete(searchCache.keys().next().value);
      searchCache.set(key, { result, expires: Date.now() + 90000 });
    }
    return result;
  }

  function preview(plan, explanation) {
    const token = randomUUID();
    if (plans.size >= 20) plans.delete(plans.keys().next().value);
    plans.set(token, { ...plan, expires: Date.now() + 15 * 60 * 1000 });
    return { token, title: plan.title, revision: plan.revision, license: plan.license, explanation, files: plan.files.length };
  }

  async function inspect(name) {
    if (typeof name !== 'string' || !repoName.test(name)) throw new Error('仓库名称无效。');
    if (name.toLowerCase() === DOCX.toLowerCase()) {
      if (!wordAvailable()) throw new Error('这个仓库的 Word 转 PDF 方案需要 Windows 和已安装的 Microsoft Word。');
      return preview({
        name: DOCX, revision: docxRevision, license: 'MIT', files: docxFiles, kind: 'docx', title: 'Word 转 PDF'
      }, '保留上游 MIT 许可证与转换源码，添加 Workbench 文件选择按钮和本机 Word 转换入口。需要 Microsoft Word。');
    }
    const repo = await json('/repos/' + name);
    const license = repo.license?.spdx_id;
    if (repo.private || !permissive.has(license)) {
      throw new Error('这一版支持自动适配具有 MIT、Apache、BSD 等宽松许可的公开仓库。');
    }
    const commit = await json('/repos/' + name + '/commits/' + encodeURIComponent(repo.default_branch));
    const revision = commit.sha;
    const treeId = commit.commit?.tree?.sha;
    if (!sha.test(revision) || !sha.test(treeId)) throw new Error('无法确认仓库版本。');
    const tree = await json('/repos/' + name + '/git/trees/' + treeId + '?recursive=1');
    if (tree.truncated || !Array.isArray(tree.tree)) throw new Error('仓库目录过大，无法完整检查。');
    const blobs = tree.tree.filter(file => file.type === 'blob' && ['100644', '100755'].includes(file.mode) &&
      sha.test(file.sha) && Number.isSafeInteger(file.size) && file.size >= 0 && safePath(file.path));
    const notices = blobs.filter(file => legalFile.test(file.path));
    if (!notices.length) throw new Error('仓库中没有可保留的许可证文件。');
    const root = ['dist/', 'public/', 'docs/', ''].find(dir =>
      blobs.some(file => file.path === dir + 'index.html') &&
      !blobs.some(file => file.path === dir + 'package.json'));
    if (root === undefined) throw new Error('未找到可直接打开的静态入口。需要构建或启动后端的仓库要单独适配。');
    const entry = 'source/' + root + 'index.html';
    const files = [...new Set([...blobs.filter(file => file.path.startsWith(root) && staticFile.test(file.path) &&
      !/(?:^|\/)(?:\.github|node_modules|tests?|vendor|\.git)(?:\/|$)/i.test(file.path)), ...notices])];
    if (files.length > 120 || files.some(file => file.size > 2 * 1024 * 1024) ||
        files.reduce((total, file) => total + file.size, 0) > 12 * 1024 * 1024 ||
        new Set(files.map(file => file.path.toLowerCase())).size !== files.length) {
      throw new Error('仓库文件超过可适配范围，或包含 Windows 上冲突的文件名。');
    }
    return preview({ name, revision, license, files, entry, kind: 'static', title: repo.name },
      '复制静态界面和许可证，为它生成 Workbench 清单。界面在隔离窗口内运行，本地命令和网络访问关闭。');
  }

  async function pull(plan, file, dir) {
    const route = '/' + plan.name + '/' + plan.revision + '/' + file.path.split('/').map(encodeURIComponent).join('/');
    const response = await request(RAW, route);
    const reader = response.body.getReader();
    const hash = createHash('sha1').update('blob ' + file.size + '\0');
    const parts = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > file.size) {
        await reader.cancel();
        throw new Error('文件大小与上游版本不符。');
      }
      hash.update(value);
      parts.push(value);
    }
    if (size !== file.size || hash.digest('hex') !== file.sha) throw new Error('文件校验失败。');
    const target = path.join(dir, 'source', file.path);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, Buffer.concat(parts), { flag: 'wx' });
  }

  async function install(token) {
    const plan = plans.get(token);
    if (!plan || plan.expires < Date.now()) throw new Error('适配预览已过期，请重新检查仓库。');
    plans.delete(token);
    const id = 'github-' + createHash('sha256').update(plan.name.toLowerCase()).digest('hex').slice(0, 16);
    const root = workspaceDir();
    await fs.mkdir(root, { recursive: true });
    const dest = path.join(root, id);
    if (await fs.stat(dest).catch(() => null)) throw new Error('这个仓库已经安装在工作区。');
    const staging = await fs.mkdtemp(path.join(path.dirname(root), 'splugin-stage-'));
    try {
      for (let i = 0; i < plan.files.length; i += 6) {
        const batch = await Promise.allSettled(plan.files.slice(i, i + 6).map(file => pull(plan, file, staging)));
        const failed = batch.find(result => result.status === 'rejected');
        if (failed) throw failed.reason;
      }
      const manifest = {
        id, name: plan.title, icon: plan.kind === 'docx' ? '📄' : '📦',
        description: 'GitHub · ' + plan.name + ' · ' + plan.license, version: '1.0.0',
        source: { repository: 'https://github.com/' + plan.name, revision: plan.revision, license: plan.license },
        permissions: [], actions: []
      };
      if (plan.kind === 'static') {
        manifest.ui = { entry: plan.entry, isolated: true };
      } else {
        manifest.actions.push({ id: 'convert', title: '选择 DOCX 并转换为 PDF', script: 'convert.js', platforms: ['win32'] });
        await fs.copyFile(path.join(__dirname, 'github-adapters', 'docx2pdf.js'), path.join(staging, 'convert.js'));
        await fs.copyFile(path.join(__dirname, 'github-adapters', 'docx2pdf.ps1'), path.join(staging, 'convert.ps1'));
      }
      await fs.writeFile(path.join(staging, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
      const checked = validate(staging);
      if (!checked.ok) throw new Error(checked.error);
      await fs.rename(staging, dest);
      return { id, name: plan.title };
    } finally {
      await fs.rm(staging, { recursive: true, force: true });
    }
  }

  return { search, inspect, install };
}

module.exports = { createGitHub, isGitHubFollowup };
