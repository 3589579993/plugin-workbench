const fs = require('node:fs');
const path = require('node:path');
const { capture } = require('./plugin-command');
function windowsRows(script) {
  const encoded = Buffer.from("$ErrorActionPreference='Stop'; " + script + ' | ConvertTo-Json -Compress -Depth 4', 'utf16le').toString('base64');
  const value = JSON.parse(capture('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded]).trim() || '[]');
  return value == null ? [] : Array.isArray(value) ? value : [value];
}
function parsePs(text) {
  return text.trim().split('\n').filter(Boolean).map(line => {
    const match = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\S+\s+\d+)\s+(.+)$/);
    if (!match) throw new Error('Could not resolve system process list');
    const [, pid, ppid, rss, started, executable] = match;
    return { pid: Number(pid), ppid: Number(ppid), memoryMB: Math.round(Number(rss) / 1024), started, executable: executable.trim(), name: path.basename(executable.trim()), command: executable.trim() };
  });
}
function processList() {
  if (process.platform === 'win32') return windowsRows('Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine,CreationDate,WorkingSetSize').map(p => ({
    pid: p.ProcessId, ppid: p.ParentProcessId, name: p.Name, executable: p.ExecutablePath || '', command: p.CommandLine || '', started: String(p.CreationDate || ''), memoryMB: Math.round(Number(p.WorkingSetSize) / 1048576)
  }));
  const rows = parsePs(capture('ps', ['-axo', 'pid=,ppid=,rss=,lstart=,comm='], { env: { ...process.env, LC_ALL: 'C' } }));
  const commands = new Map(capture('ps', ['-axo', 'pid=,args=']).trim().split('\n').map(line => {
    const match = line.trim().match(/^(\d+)\s+(.*)$/);
    return match ? [Number(match[1]), match[2]] : [];
  }));
  for (const row of rows) row.command = commands.get(row.pid) || row.command;
  if (process.platform === 'linux') {
    for (const p of rows) {
      try {
        p.executable = fs.readlinkSync(`/proc/${p.pid}/exe`);
        p.name = path.basename(p.executable);
        p.command = fs.readFileSync(`/proc/${p.pid}/cmdline`, 'utf8').replace(/\0/g, ' ').trim();
        p.started = fs.readFileSync(`/proc/${p.pid}/stat`, 'utf8').split(') ').pop().split(' ')[19];
      } catch (error) { if (!['ENOENT', 'ESRCH', 'EACCES', 'EPERM'].includes(error.code)) throw error; }
    }
  }
  return rows;
}
function parseLsof(text) {
  const rows = [];
  let pid, name, current;
  for (const line of text.split('\n')) {
    const value = line.slice(1);
    if (line[0] === 'p') pid = Number(value);
    if (line[0] === 'c') name = value;
    if (line[0] === 'f') current = null;
    if (line[0] === 'n') {
      const [local, remote = ''] = value.split('->');
      const port = Number(local.match(/:(\d+)$/)?.[1]);
      if (port) { current = { pid, name, port, local, remote, state: '' }; rows.push(current); }
    }
    if (line.startsWith('TST=') && current) current.state = value.slice(3);
  }
  return rows;
}
function parseProcTcp(text) {
  const states = { '0A': 'LISTEN', '01': 'ESTABLISHED', '06': 'TIME_WAIT' };
  return text.trim().split('\n').slice(1).map(line => {
    const fields = line.trim().split(/\s+/);
    const [address, port] = fields[1].split(':');
    return { port: parseInt(port, 16), state: states[fields[3]] || fields[3], local: `${address}:${parseInt(port, 16)}`, remote: fields[2], inode: fields[9], pid: null };
  });
}
function linuxConnections() {
  const rows = [];
  for (const file of ['/proc/net/tcp', '/proc/net/tcp6']) {
    try { rows.push(...parseProcTcp(fs.readFileSync(file, 'utf8'))); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const byInode = new Map();
  for (const row of rows) {
    if (!byInode.has(row.inode)) byInode.set(row.inode, []);
    byInode.get(row.inode).push(row);
  }
  const found = [];
  for (const pid of fs.readdirSync('/proc').filter(name => /^\d+$/.test(name))) {
    let fds;
    try { fds = fs.readdirSync(`/proc/${pid}/fd`); } catch { continue; }
    const seen = new Set();
    for (const fd of fds) {
      try {
        const inode = fs.readlinkSync(`/proc/${pid}/fd/${fd}`).match(/^socket:\[(\d+)\]$/)?.[1];
        if (seen.has(inode)) continue;
        seen.add(inode);
        for (const row of byInode.get(inode) || []) { row.identified = true; found.push({ ...row, pid: Number(pid) }); }
      } catch (error) { if (!['ENOENT', 'ESRCH', 'EACCES', 'EPERM', 'EINVAL'].includes(error.code)) throw error; }
    }
  }
  return [...found, ...rows.filter(row => !row.identified)];
}
function connections() {
  if (process.platform === 'linux') return linuxConnections();
  if (process.platform === 'win32') return windowsRows('Get-NetTCPConnection | Select-Object LocalAddress,LocalPort,RemoteAddress,RemotePort,@{Name="State";Expression={$_.State.ToString()}},OwningProcess').map(r => ({ pid: r.OwningProcess || null, port: r.LocalPort, local: `${r.LocalAddress}:${r.LocalPort}`, remote: `${r.RemoteAddress}:${r.RemotePort}`, state: String(r.State).toUpperCase() === 'LISTEN' || r.State === 2 ? 'LISTEN' : String(r.State).toUpperCase() }));
  // lsof exits 1 when no visible TCP sockets are present.
  const { spawnSync } = require('node:child_process');
  const result = spawnSync('/usr/sbin/lsof', ['-nP', '-iTCP', '-FpcfnT'], { encoding: 'utf8' });
  if (result.error || result.status > 1 || result.signal || result.stderr?.trim()) throw new Error('Could not find the requested executable: ' + (result.error?.message || result.stderr || result.signal));
  const rows = parseLsof(result.stdout || '');
  // netstat includes sockets whose owning process is hidden from lsof.
  const netstat = capture('/usr/sbin/netstat', ['-an', '-p', 'tcp']);
  for (const line of netstat.split('\n')) {
    const fields = line.trim().split(/\s+/);
    if (!/^tcp/.test(fields[0]) || fields.at(-1) !== 'LISTEN') continue;
    const port = Number(fields[3]?.match(/[.:](\d+)$/)?.[1]);
    if (port && !rows.some(row => row.port === port && row.state === 'LISTEN')) rows.push({ port, pid: null, local: fields[3], remote: fields[4], state: 'LISTEN' });
  }
  return rows;
}
function protectReason(target, table) {
  if (!target || target.pid <= 1) return 'System-critical processes';
  if (/^(system|registry|smss|csrss|wininit|services|lsass|svchost|winlogon|explorer|launchd|kernel_task|systemd|init)(\.exe)?$/i.test(target.name)) return 'System-critical processes';
  const protectedIds = new Set();
  for (const root of [process.pid, Number(process.env.WB_HOST_PID)]) {
    let pid = root;
    while (pid && !protectedIds.has(pid)) {
      protectedIds.add(pid);
      pid = table.find(p => p.pid === pid)?.ppid;
    }
  }
  if (protectedIds.has(target.pid)) return 'Workbench and its associated processes';
  const roots = new Set([process.pid]);
  let pid = target.pid;
  const visited = new Set();
  while (pid && !visited.has(pid)) {
    if (roots.has(pid) && pid > 1) return 'Workbench and its associated processes';
    visited.add(pid);
    pid = table.find(p => p.pid === pid)?.ppid;
    if (pid === 1) break;
  }
  if (/^electron( helper.*)?(\.exe)?$/i.test(target.name)) return 'Workbench run-time process';
  if (!target.started || !target.executable) return 'Could not verify process identity';
  return '';
}
module.exports = { processList, connections, protectReason, parsePs, parseLsof, parseProcTcp };
