const fs = require('node:fs');
const path = require('node:path');
const { run } = require('./plugin-command');
function directory(cwd) {
  if (typeof cwd !== 'string' || !path.isAbsolute(cwd) || !fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) throw new Error('项目文件夹不存在');
  return cwd;
}
async function editor(cwd) {
  cwd = directory(cwd);
  if (process.platform === 'darwin') return run('/usr/bin/open', ['-a', 'Visual Studio Code', cwd]);
  if (process.platform === 'win32') {
    const candidates = [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', 'Microsoft VS Code', 'Code.exe'), ...['ProgramFiles', 'ProgramFiles(x86)'].map(key => process.env[key] && path.join(process.env[key], 'Microsoft VS Code', 'Code.exe'))];
    const executable = candidates.find(file => file && fs.existsSync(file));
    if (!executable) throw new Error('未找到 VS Code，请先安装 VS Code');
    return launch(executable, [cwd]);
  }
  return launch('code', [cwd]);
}
function launch(command, args, options = {}) {
  const { spawn } = require('node:child_process');
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, detached: true, stdio: 'ignore', windowsHide: false });
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(true); });
  });
}
async function terminal(cwd) {
  cwd = directory(cwd);
  if (process.platform === 'darwin') {
    const command = "cd -- '" + cwd.replace(/'/g, "'\\''") + "'";
    const script = 'tell application "Terminal"\nactivate\ndo script ' + JSON.stringify(command) + '\nend tell';
    return run('/usr/bin/osascript', ['-e', script], { timeout: 15000 });
  }
  if (process.platform === 'win32') return launch(process.env.ComSpec || 'cmd.exe', [], { cwd });
  for (const [command, args] of [['x-terminal-emulator', []], ['gnome-terminal', ['--working-directory', cwd]], ['konsole', ['--workdir', cwd]], ['xterm', []]]) {
    try { return await launch(command, args, { cwd }); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  throw new Error('未找到终端模拟器，请安装 x-terminal-emulator、gnome-terminal、konsole 或 xterm');
}
module.exports = { editor, terminal, directory };
