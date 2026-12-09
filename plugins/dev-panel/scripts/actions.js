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
  if (!fs.existsSync(f)) throw new Error('There\'s no package.json in the project. Please choose the root directory for Node.js.');
  return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
}
function packageManager() {
  for (const [file, pm] of [['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['package-lock.json', 'npm']]) {
    if (fs.existsSync(path.join(project, file))) return pm;
  }
  return 'npm';
}
function assertRepo() {
  if (git('rev-parse', '--is-inside-work-tree').trim() !== 'true') throw new Error('The current item is not a Git repository');
}
async function overview() {
  console.log('Projects:' + project);
  if (optionalGit('rev-parse', '--is-inside-work-tree') === 'true') {
    console.log('Branch:' + (optionalGit('branch', '--show-current') || '(separate head finger)'));
    console.log('Upstream:' + (optionalGit('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}') || '(unset)'));
    console.log(git('remote', '-v'));
    console.log('Latest submission:' + (optionalGit('log', '-1', '--format=%h %an %ad %s', '--date=short') || '(not yet submitted)'));
    const changes = git('status', '--porcelain');
    console.log('No change submitted:' + (changes ? changes.split('\n').length : 0) + ' Item');
    console.log(git('status', '-sb'));
  } else console.log('(Git not installed or current directory is not Git repository)');
  if (fs.existsSync(path.join(project, 'package.json'))) {
    const pkg = packageJson();
    console.log('Package Manager:' + packageManager());
    for (const [name, command] of Object.entries(pkg.scripts || {})) console.log(name + ' → ' + command);
  }
}
async function main() {
  const saved = sdk.dataFile('project.txt');
  project = readProject(saved);
  if (action === 'pick-project') {
    const picked = await sdk.request('folder', { title: 'Select Item Folder', defaultPath: project || undefined });
    if (!picked) return sdk.cancelled();
    fs.writeFileSync(saved, picked, 'utf8'); project = picked;
    return overview();
  }
  if (!project) throw new Error('Select a project folder first.');
  if (!path.isAbsolute(project) || !fs.statSync(project, { throwIfNoEntry: false })?.isDirectory()) throw new Error('Project folder does not exist: ' + project);
  if (action === 'overview') return overview();
  if (action === 'open-explorer') return sdk.request('openPath', { path: project });
  if (action === 'open-terminal') return sdk.request('terminal', { cwd: project });
  if (action === 'open-vscode') return sdk.request('editor', { cwd: project });
  console.log('Projects:' + project);
  if (['install-deps', 'run-tests', 'dev-server'].includes(action)) {
    const pkg = packageJson(), pm = packageManager();
    sdk.capture('node', ['--version']);
    if (action === 'install-deps') return sdk.run(pm, ['install'], { cwd: project });
    const script = action === 'run-tests' ? 'test' : ['dev', 'start', 'serve'].find(s => pkg.scripts?.[s]);
    if (!script || !pkg.scripts?.[script]) throw new Error('No test or dev/start/serve scripts');
    return sdk.run(pm, ['run', script], { cwd: project });
  }
  assertRepo();
  if (action === 'git-status') return gitRun('status', '-sb');
  if (action === 'git-log') return gitRun('log', '-15', '--graph', '--oneline', '--decorate');
  if (action === 'git-commit') {
    if (!optionalGit('config', 'user.name') || !optionalGit('config', 'user.email')) throw new Error('Set Git user.name and user. email');
    const changes = git('status', '--porcelain');
    if (!changes) return console.log('[OK] No changes required');
    if (git('diff', '--name-only', '--diff-filter=U')) throw new Error('Please resolve the merger conflict first.');
    console.log(changes);
    let message;
    do {
      message = await sdk.request('input', { title: 'Submit all changes', message: 'Please enter the submission instructions:' });
      if (message == null) return sdk.cancelled();
    } while (!message.trim());
    if (!await confirm('Confirmation of submission', changes.slice(0, 6000) + '\n\nSubmission of notes:' + message)) return sdk.cancelled();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-commit-'));
    try {
      fs.writeFileSync(path.join(tmp, 'message.txt'), message.trim() + '\n', 'utf8');
      await gitRun('add', '-A');
      await gitRun('commit', '-F', path.join(tmp, 'message.txt'));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    return;
  }
  const branch = optionalGit('branch', '--show-current');
  if (!branch) throw new Error('Currently in separated pointer status, please switch branches first');
  const upstream = optionalGit('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}');
  if (action === 'git-pull') {
    if (!upstream) throw new Error('The current branch does not have an upstream branch');
    const changes = git('status', '--porcelain');
    if (changes && !await confirm('Unsubmitted changes', changes.slice(0, 6000) + '\n\nStill want to pull?')) return sdk.cancelled();
    await gitRun('fetch', '--prune');
    const [ahead, behind] = git('rev-list', '--left-right', '--count', 'HEAD...@{u}').trim().split(/\s+/).map(Number);
    if (!behind) return console.log('[OK] It\'s the latest.');
    if (ahead) throw new Error(`Branch fork. ${ahead}♪ Backward ♪ ${behind}) , please merge manually at the terminal`);
    return gitRun('pull', '--ff-only');
  }
  if (action === 'git-push') {
    if (!upstream) {
      const remotes = git('remote').trim().split('\n').filter(Boolean);
      if (!remotes.length) throw new Error('No remote repository configured yet');
      const remote = remotes.includes('origin') ? 'origin' : remotes[0];
      if (!await confirm('First push.', `Push it. ${remote}/${branch} And set up the upstream branch?`)) return sdk.cancelled();
      return gitRun('push', '-u', '--', remote, branch);
    }
    const commits = git('log', '@{u}..', '--oneline');
    if (!commits) return console.log('[OK] No submissions to be sent');
    console.log(commits);
    if (!await confirm('Confirm delivery. ' + upstream, commits.slice(0, 6000))) return sdk.cancelled();
    return gitRun('push');
  }
  throw new Error('Unknown action:' + action);
}
sdk.main(main);
