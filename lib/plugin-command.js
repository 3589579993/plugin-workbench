const { spawn, spawnSync } = require('node:child_process');

// cmd.exe needs escaping even with shell:false when launching a .cmd shim.
function commandSpec(command, args, platform = process.platform) {
  if (platform !== 'win32' || !/^(npm|pnpm|yarn)(\.cmd)?$/i.test(command)) return { command, args };
  const escape = value => {
    const quoted = '"' + String(value).replace(/(\\*)"/g, '$1$1\\"').replace(/(\\*)$/, '$1$1') + '"';
    const escaped = quoted.replace(/([()%!^"<>&|;, *?])/g, '^$1');
    return escaped.replace(/([()%!^"<>&|;, *?])/g, '^$1');
  };
  const line = [command.replace(/(?:\.cmd)?$/i, '.cmd'), ...args.map(escape)].join(' ');
  return { command: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', '"' + line + '"'], windowsVerbatimArguments: true };
}
function capture(command, args = [], options = {}) {
  const spec = commandSpec(command, args);
  const result = spawnSync(spec.command, spec.args, { ...options, windowsHide: true, windowsVerbatimArguments: spec.windowsVerbatimArguments, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw new Error(`Could not run ${command}：${result.error.message}`);
  if (result.status !== 0) throw new Error(`${command} Execute Failed (${result.signal || result.status}）：${(result.stderr || result.stdout || '').trim()}`);
  return result.stdout;
}
function run(command, args = [], options = {}) {
  const spec = commandSpec(command, args);
  return new Promise((resolve, reject) => {
    // Inherit the plugin's process group so the host stop button also stops descendants.
    const child = spawn(spec.command, spec.args, { ...options, windowsHide: true, windowsVerbatimArguments: spec.windowsVerbatimArguments, stdio: ['ignore', 'inherit', 'inherit'] });
    child.once('error', error => reject(new Error(`Could not run ${command}：${error.message}`)));
    child.once('close', (code, signal) => {
      if (code === 0) resolve();
      else reject(Object.assign(new Error(`${command} exited with ${signal || code}`), { code, signal }));
    });
  });
}
module.exports = { capture, run, commandSpec };
