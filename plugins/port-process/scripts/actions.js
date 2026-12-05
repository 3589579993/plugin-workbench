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
    console.log([r.port, r.state, `PID ${r.pid ?? '?'}`, info?.name || r.name || '（无法读取进程）', r.local, r.remote, info?.executable].filter(Boolean).join('\t'));
  }
}
async function stop(infos, table, title, port) {
  if (!infos.length) throw new Error('没有可结束的进程，或没有权限识别该进程');
  for (const p of infos) {
    const reason = protectReason(p, table);
    if (reason) throw new Error(`不能结束 ${p.name}（PID ${p.pid}）：${reason}`);
  }
  const details = infos.map(p => [`${p.name}（PID ${p.pid}）`, p.executable, p.command?.slice(0, 300)].filter(Boolean).join('\n'));
  if (!await sdk.request('confirm', { title, message: details.join('\n\n') + '\n\n未保存的数据可能丢失，确定结束？' })) return false;
  if (port !== undefined) {
    const confirmed = new Set(infos.map(p => p.pid));
    const listeners = connections().filter(r => r.port === port && r.state === 'LISTEN');
    if (listeners.some(r => !confirmed.has(r.pid))) throw new Error('端口的监听进程已经变化，请重新查询后再试');
    const stillListening = new Set(listeners.map(r => r.pid));
    infos = infos.filter(p => stillListening.has(p.pid));
  }
  // 确认框打开期间进程可能变化，重新校验，不盲目结束已被复用的 PID。
  const current = processList();
  const targets = [];
  for (const p of infos) {
    const now = current.find(x => x.pid === p.pid);
    if (!now) continue;
    if (protectReason(now, current) || now.name !== p.name || now.executable !== p.executable || now.started !== p.started) throw new Error('目标进程已经变化，请重新查询后再试');
    targets.push(p);
  }
  for (const p of targets) {
    try { process.kill(p.pid, 'SIGKILL'); console.log(`[OK] 已结束 ${p.name}（PID ${p.pid}）`); }
    catch (e) { if (e.code !== 'ESRCH') throw new Error('没有权限结束该进程：' + e.message); }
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
        console.log(`${name}\t${a.address}\t局域网访问：http://${a.address}:端口号`);
      }
    }
    if (!found) console.log('当前没有可用的局域网 IPv4 地址');
    return;
  }
  if (action === 'dev-processes') {
    const found = processList().filter(p => /^(node|python[\d.]*|pythonw|java|javaw|dotnet|php|ruby|go|deno|bun)(\.exe)?$/i.test(p.name));
    found.forEach(p => console.log(`${p.pid}\t${p.name}\t${p.memoryMB} MB\t${p.started || ''}\t${p.command.slice(0, 120)}`));
    if (!found.length) console.log('[OK] 没有发现开发相关进程');
    return;
  }
  if (action === 'kill-by-pid') {
    const pid = await sdk.integer('要结束哪个进程？请输入 PID：', 2, 2147483647);
    if (pid == null) return sdk.cancelled();
    const table = processList(), info = table.find(p => p.pid === pid);
    if (!info) throw new Error('该进程不存在或已退出');
    if (!await stop([info], table, '确认结束进程')) sdk.cancelled();
    return;
  }
  if (action === 'common-ports') {
    const rows = connections(), table = processList();
    for (const port of ports) {
      const found = rows.filter(r => r.port === port && r.state === 'LISTEN');
      if (found.length) show(found, table); else console.log(`${port}\t空闲`);
    }
    return;
  }
  if (!['query-port', 'kill-by-port'].includes(action)) throw new Error('未知动作：' + action);
  const port = await sdk.integer('请输入端口号（1–65535）：', 1, 65535);
  if (port == null) return sdk.cancelled();
  const rows = connections().filter(r => r.port === port), table = processList();
  show(rows, table);
  if (action === 'query-port') { if (!rows.length) console.log('[OK] 没有找到连接'); return; }
  const listening = rows.filter(r => r.state === 'LISTEN');
  if (!listening.length) return console.log('[OK] 端口当前没有进程监听');
  if (listening.some(r => !r.pid)) throw new Error('无法读取监听进程的 PID，请使用有权限的账号查询');
  const ids = [...new Set(listening.map(r => r.pid))];
  const infos = ids.map(id => table.find(p => p.pid === id)).filter(Boolean);
  if (infos.length !== ids.length) throw new Error('目标进程已变化，请重新查询');
  if (!await stop(infos, table, '确认释放端口 ' + port, port)) return sdk.cancelled();
  for (let attempt = 0; attempt < 4; attempt++) {
    if (!connections().some(r => r.port === port && r.state === 'LISTEN')) {
      console.log('[OK] 端口 ' + port + ' 已释放');
      return;
    }
    if (attempt < 3) await delay(200);
  }
  throw new Error('端口仍被占用，进程可能已经自动重启');
});
