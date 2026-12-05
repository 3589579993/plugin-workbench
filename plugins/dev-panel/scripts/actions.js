const fs = require('fs');
const path = require('path');
const os = require('os');
const sdk = require(process.env.WB_SDK_PATH);
const action = process.argv[2];
let project;
const gitArgs = ['-c', 'core.quotepath=false', '-c', 'color.ui=never'];
const git = (...args) => sdk.capture('git', [...gitArgs, ...args], { cwd: project });
const gitRun = (...args) => sdk.run('git', [...gitArgs, ...args], { cwd: project });
const optionalGit = (...args) => { try { return git(...args).trim(); } catch (_) { return ''; } };
const confirm = (title, message) => sdk.request('confirm', { title, message });

function readProject(file) {
  try {
    // 旧版项目记录可能有 UTF-8 BOM 或一行末尾的 CRLF。
    return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r?\n$/, '');
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}
function packageJson() {
  const f = path.join(project, 'package.json');
  if (!fs.existsSync(f)) throw new Error('项目里没有 package.json，请选择 Node.js 项目的根目录');
  return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
}
function packageManager() {
  for (const [file, pm] of [['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['package-lock.json', 'npm']]) {
    if (fs.existsSync(path.join(project, file))) return pm;
  }
  return 'npm';
}
function assertRepo() {
  if (git('rev-parse', '--is-inside-work-tree').trim() !== 'true') throw new Error('当前项目不是 Git 仓库');
}
async function overview() {
  console.log('项目：' + project);
  if (optionalGit('rev-parse', '--is-inside-work-tree') === 'true') {
    console.log('分支：' + (optionalGit('branch', '--show-current') || '（分离头指针）'));
    console.log('上游：' + (optionalGit('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}') || '（未设置）'));
    console.log(git('remote', '-v'));
    console.log('最近提交：' + (optionalGit('log', '-1', '--format=%h %an %ad %s', '--date=short') || '（尚无提交）'));
    const changes = git('status', '--porcelain');
    console.log('未提交改动：' + (changes ? changes.split('\n').length : 0) + ' 项');
    console.log(git('status', '-sb'));
  } else console.log('（没有安装 Git 或当前目录不是 Git 仓库）');
  if (fs.existsSync(path.join(project, 'package.json'))) {
    const pkg = packageJson();
    console.log('包管理器：' + packageManager());
    for (const [name, command] of Object.entries(pkg.scripts || {})) console.log(name + ' → ' + command);
  }
}
async function main() {
  const saved = sdk.dataFile('project.txt');
  project = readProject(saved);
  if (action === 'pick-project') {
    const picked = await sdk.request('folder', { title: '选择项目文件夹', defaultPath: project || undefined });
    if (!picked) return sdk.cancelled();
    fs.writeFileSync(saved, picked, 'utf8'); project = picked;
    return overview();
  }
  if (!project) throw new Error('还没有选择项目，请先点「选择项目文件夹」');
  if (!path.isAbsolute(project) || !fs.statSync(project, { throwIfNoEntry: false })?.isDirectory()) throw new Error('项目文件夹不存在，请重新选择：' + project);
  if (action === 'overview') return overview();
  if (action === 'open-explorer') return sdk.request('openPath', { path: project });
  if (action === 'open-terminal') return sdk.request('terminal', { cwd: project });
  if (action === 'open-vscode') return sdk.request('editor', { cwd: project });
  console.log('项目：' + project);
  if (['install-deps', 'run-tests', 'dev-server'].includes(action)) {
    const pkg = packageJson(), pm = packageManager();
    sdk.capture('node', ['--version']);
    if (action === 'install-deps') return sdk.run(pm, ['install'], { cwd: project });
    const script = action === 'run-tests' ? 'test' : ['dev', 'start', 'serve'].find(s => pkg.scripts?.[s]);
    if (!script || !pkg.scripts?.[script]) throw new Error('package.json 没有对应的 test 或 dev/start/serve 脚本');
    return sdk.run(pm, ['run', script], { cwd: project });
  }
  assertRepo();
  if (action === 'git-status') return gitRun('status', '-sb');
  if (action === 'git-log') return gitRun('log', '-15', '--graph', '--oneline', '--decorate');
  if (action === 'git-commit') {
    if (!optionalGit('config', 'user.name') || !optionalGit('config', 'user.email')) throw new Error('请先设置 Git user.name 和 user.email');
    const changes = git('status', '--porcelain');
    if (!changes) return console.log('[OK] 没有需要提交的改动');
    if (git('diff', '--name-only', '--diff-filter=U')) throw new Error('请先解决合并冲突');
    console.log(changes);
    let message;
    do {
      message = await sdk.request('input', { title: '提交所有改动', message: '请输入提交说明：' });
      if (message == null) return sdk.cancelled();
    } while (!message.trim());
    if (!await confirm('确认提交', changes.slice(0, 6000) + '\n\n提交说明：' + message)) return sdk.cancelled();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-commit-'));
    try {
      fs.writeFileSync(path.join(tmp, 'message.txt'), message.trim() + '\n', 'utf8');
      await gitRun('add', '-A');
      await gitRun('commit', '-F', path.join(tmp, 'message.txt'));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    return;
  }
  const branch = optionalGit('branch', '--show-current');
  if (!branch) throw new Error('当前处于分离头指针状态，请先切换分支');
  const upstream = optionalGit('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}');
  if (action === 'git-pull') {
    if (!upstream) throw new Error('当前分支没有设置上游分支');
    const changes = git('status', '--porcelain');
    if (changes && !await confirm('存在未提交改动', changes.slice(0, 6000) + '\n\n仍要拉取吗？')) return sdk.cancelled();
    await gitRun('fetch', '--prune');
    const [ahead, behind] = git('rev-list', '--left-right', '--count', 'HEAD...@{u}').trim().split(/\s+/).map(Number);
    if (!behind) return console.log('[OK] 已经是最新的');
    if (ahead) throw new Error(`分支发生分叉（领先 ${ahead}，落后 ${behind}），请在终端手动合并`);
    return gitRun('pull', '--ff-only');
  }
  if (action === 'git-push') {
    if (!upstream) {
      const remotes = git('remote').trim().split('\n').filter(Boolean);
      if (!remotes.length) throw new Error('还没有配置远端仓库');
      const remote = remotes.includes('origin') ? 'origin' : remotes[0];
      if (!await confirm('第一次推送', `推送到 ${remote}/${branch} 并设置上游分支？`)) return sdk.cancelled();
      return gitRun('push', '-u', '--', remote, branch);
    }
    const commits = git('log', '@{u}..', '--oneline');
    if (!commits) return console.log('[OK] 没有需要推送的提交');
    console.log(commits);
    if (!await confirm('确认推送到 ' + upstream, commits.slice(0, 6000))) return sdk.cancelled();
    return gitRun('push');
  }
  throw new Error('未知动作：' + action);
}
sdk.main(main);
