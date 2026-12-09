const os = require('os');
const sdk = require(process.env.WB_SDK_PATH);
const { connections, processList, protectReason } = sdk.system;
const action = process.argv[2];
const ports = [3000, 3001, 4200, 5000, 5173, 8000, 8080, 8888, 3306, 5432, 6379, 27017];
const delay = ms => new Promise(r => setTimeout(r, ms));
function show(rows, table) {
  const byPid = new Map(table.map(p => [p.pid, p]));
  for (const r of rows) {
    const info = byPid.get(r.pid);
    console.log([r.port, r.state, `PID ${r.pid ?? '?'}`, info?.name || r.name || '(Process cannot be read)', r.local, r.remote, info?.executable].filter(Boolean).join('\t'));
  }
}
async function stop(infos, table, title, port) {
  if (!infos.length) throw new Error('There is no process that can be concluded or no authority to identify it');
  for (const p of infos) {
    const reason = protectReason(p, table);
    if (reason) throw new Error(`It can't end. ${p.name}（PID ${p.pid}）：${reason}`);
  }
  const details = infos.map(p => [`${p.name}（PID ${p.pid}）`, p.executable, p.command?.slice(0, 300)].filter(Boolean).join('\n'));
  if (!await sdk.request('confirm', { title, message: details.join('\n\n') + '\n\nUnsaved data may be lost. Are you sure it\'s over?' })) return false;
  if (port !== undefined) {
    const confirmed = new Set(infos.map(p => p.pid));
    const listeners = connections().filter(r => r.port === port && r.state === 'LISTEN');
    if (listeners.some(r => !confirmed.has(r.pid))) throw new Error('The port\'s listening process has changed. Please re-check and try again.');
    const stillListening = new Set(listeners.map(r => r.pid));
    infos = infos.filter(p => stillListening.has(p.pid));
  }
  // 确认框打开期间进程可能变化，重新校验，不盲目结束已被复用的 PID。
  const current = processList();
  const targets = [];
  for (const p of infos) {
    const now = current.find(x => x.pid === p.pid);
    if (!now) continue;
    if (protectReason(now, current) || now.name !== p.name || now.executable !== p.executable || now.started !== p.started) throw new Error('Target process has changed. Please re-check it and try again.');
    targets.push(p);
  }
  for (const p of targets) {
    try { process.kill(p.pid, 'SIGKILL'); console.log(`[OK] Closed ${p.name}（PID ${p.pid}）`); }
    catch (e) { if (e.code !== 'ESRCH') throw new Error('No authority to conclude the process:' + e.message); }
  }
  return true;
}
sdk.main(async () => {
  if (action === 'local-ip') {
    let found = false;
    for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
      for (const a of addresses || []) {
        if (a.family !== 'IPv4' || a.internal) continue;
        found = true;
        console.log(`${name}\t${a.address}\t局域网访问：http://${a.address}: Port number`);
      }
    }
    if (!found) console.log('There is currently no available local area network IPv4 address');
    return;
  }
  if (action === 'dev-processes') {
    const found = processList().filter(p => /^(node|python[\d.]*|pythonw|java|javaw|dotnet|php|ruby|go|deno|bun)(\.exe)?$/i.test(p.name));
    found.forEach(p => console.log(`${p.pid}\t${p.name}\t${p.memoryMB} MB\t${p.started || ''}\t${p.command.slice(0, 120)}`));
    if (!found.length) console.log('[OK] No development related processes found');
    return;
  }
  if (action === 'kill-by-pid') {
    const pid = await sdk.integer('Which process do you want to finish? Please enter PID:', 2, 2147483647);
    if (pid == null) return sdk.cancelled();
    const table = processList(), info = table.find(p => p.pid === pid);
    if (!info) throw new Error('The process does not exist or has withdrawn');
    if (!await stop([info], table, 'Confirmation of the completion process')) sdk.cancelled();
    return;
  }
  if (action === 'common-ports') {
    const rows = connections(), table = processList();
    for (const port of ports) {
      const found = rows.filter(r => r.port === port && r.state === 'LISTEN');
      if (found.length) show(found, table); else console.log(`${port}\tAvailable`);
    }
    return;
  }
  if (!['query-port', 'kill-by-port'].includes(action)) throw new Error('Unknown action:' + action);
  const port = await sdk.integer('Please enter the port number (1–65535):', 1, 65535);
  if (port == null) return sdk.cancelled();
  const rows = connections().filter(r => r.port === port), table = processList();
  show(rows, table);
  if (action === 'query-port') { if (!rows.length) console.log('[OK] No connection found'); return; }
  const listening = rows.filter(r => r.state === 'LISTEN');
  if (!listening.length) return console.log('[OK] Port currently has no process listening');
  if (listening.some(r => !r.pid)) throw new Error('Could not close temporary folder: %s');
  const ids = [...new Set(listening.map(r => r.pid))];
  const infos = ids.map(id => table.find(p => p.pid === id)).filter(Boolean);
  if (infos.length !== ids.length) throw new Error('Target process has changed. Please re-examine.');
  if (!await stop(infos, table, 'Confirm release port ' + port, port)) return sdk.cancelled();
  for (let attempt = 0; attempt < 4; attempt++) {
    if (!connections().some(r => r.port === port && r.state === 'LISTEN')) {
      console.log('[OK] Port ' + port + ' Released');
      return;
    }
    if (attempt < 3) await delay(200);
  }
  throw new Error('The port is still occupied and the process may have been restarted automatically');
});
