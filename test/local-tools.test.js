const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fork, spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { capture, run } = require('../lib/plugin-command');
const system = require('../lib/plugin-system');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-tools-中文 空格-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const repo = path.join(root, 'project');
fs.mkdirSync(repo);
const git = (...args) => capture('git', args, { cwd: repo });
git('init'); git('config', 'user.name', 'Test'); git('config', 'user.email', 'test@example.invalid');
fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ scripts: { test: 'node -e "console.log(123)"', dev: 'node server.js' } }));
fs.writeFileSync(path.join(repo, 'server.js'), "require('net').createServer().listen(0, '127.0.0.1', function () { console.log('PORT=' + this.address().port); });");
git('add', '.'); git('commit', '-m', 'initial');
const data = path.join(root, 'data'); fs.mkdirSync(data); fs.writeFileSync(path.join(data, 'project.txt'), repo);
function start(plugin, action, replies = []) {
  const child = fork(path.join(__dirname, '..', 'plugins', plugin, 'scripts', 'actions.js'), [action], {
    detached: process.platform !== 'win32', silent: true,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', WB_SDK_PATH: path.join(__dirname, '..', 'lib', 'plugin-sdk.js'), WB_DATA_DIR: data, WB_HOST_PID: String(process.pid) }
  });
  let output = '', errors = '';
  const requests = [];
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { errors += chunk; });
  child.on('message', msg => {
    requests.push(msg);
    const value = replies.shift();
    child.send({ type: 'wb:reply', id: msg.id, value });
  });
  const done = once(child, 'close').then(([code]) => ({ code, output, errors, requests }));
  return { child, done, output: () => output };
}
async function action(plugin, id, replies) { return start(plugin, id, replies).done; }
async function waitFor(check) {
  for (let n = 0; n < 100; n++) { if (check()) return; await new Promise(r => setTimeout(r, 100)); }
  throw new Error('等待超时');
}
test('SDK captures output, streams commands, propagates missing commands and nonzero exits', async () => {
  assert.equal(capture(process.execPath, ['-e', 'process.stdout.write("ok")']), 'ok');
  await run(process.execPath, ['-e', 'process.exit(0)']);
  assert.throws(() => capture('wb-no-such-command', []), /Could not run/i);
  assert.throws(() => capture(process.execPath, ['-e', 'process.exit(7)']), /7/);
  await assert.rejects(run(process.execPath, ['-e', 'process.exit(9)']), /9/);
});
test('cross-platform parsers preserve PID, listener state and port', () => {
  assert.equal(system.parseLsof('p42\ncnode\nf4\nn*:3000\nTST=LISTEN\n')[0].state, 'LISTEN');
  assert.equal(system.parseProcTcp('header\n 0: 0100007F:0BB8 00000000:0000 0A 0:0 0:0 0 0 0 123')[0].port, 3000);
  const row = system.parsePs('42 1 2048 Sun Dec  6 02:04:33 2026 /usr/bin/node')[0];
  assert.equal(row.name, 'node'); assert.equal(row.memoryMB, 2);
});
test('process protection blocks system, host, self and unknown identities', () => {
  const table = [{pid:process.pid,ppid:1}];
  for (const target of [{pid:1}, {pid:42,name:'lsass.exe'}, {pid:process.pid}, {pid:44,name:'node'}]) assert.ok(system.protectReason(target, table));
  assert.equal(system.protectReason({pid:999999,name:'node',executable:'/usr/bin/node',started:'1'}, table), '');
});
test('developer panel selection, overview, status, log and npm scripts use real SDK', async () => {
  for (const id of ['pick-project', 'overview', 'git-status', 'git-log', 'run-tests', 'install-deps']) {
    const result = await action('dev-panel', id, id === 'pick-project' ? [repo] : []);
    assert.equal(result.code, 0, result.errors);
    if (id === 'git-status') assert.match(result.output, /##/);
  }
  assert.equal((await action('dev-panel', 'pick-project', [null])).code, 0);
});
test('commit cancellation, confirmation, push and fast-forward pull in temporary repositories', async () => {
  fs.writeFileSync(path.join(repo, 'change.txt'), 'test');
  let result = await action('dev-panel', 'git-commit', [null]);
  assert.equal(result.code, 0); assert.match(git('status', '--porcelain'), /change.txt/);
  result = await action('dev-panel', 'git-commit', ['message', false]);
  assert.equal(result.code, 0); assert.match(git('status', '--porcelain'), /change.txt/);
  result = await action('dev-panel', 'git-commit', ['', 'verified commit', true]);
  assert.equal(result.code, 0, result.errors); assert.equal(git('log', '-1', '--format=%s').trim(), 'verified commit');
  const remote = path.join(root, 'remote.git'); capture('git', ['init', '--bare', remote]); git('remote', 'add', 'origin', remote);
  assert.equal((await action('dev-panel', 'git-push', [false])).code, 0);
  result = await action('dev-panel', 'git-push', [true]); assert.equal(result.code, 0, result.errors);
  result = await action('dev-panel', 'git-pull'); assert.equal(result.code, 0, result.errors);
  const other = path.join(root, 'other'); capture('git', ['clone', remote, other]);
  capture('git', ['config','user.name','Test'], {cwd:other}); capture('git', ['config','user.email','test@example.invalid'], {cwd:other});
  fs.writeFileSync(path.join(other,'remote.txt'), 'remote');
  for (const args of [['add','.'],['commit','-m','remote update'],['push']]) capture('git',args,{cwd:other});
  result = await action('dev-panel', 'git-pull'); assert.equal(result.code,0,result.errors); assert.ok(fs.existsSync(path.join(repo,'remote.txt')));
});
test('editor, terminal and file manager send project path through host requests', async () => {
  for (const [id, method] of [['open-vscode','editor'], ['open-terminal','terminal'], ['open-explorer','openPath']]) {
    const result = await action('dev-panel', id, [true]);
    assert.equal(result.code,0,result.errors); assert.equal(result.requests[0].method,method);
  }
});
test('port lookup validates input, cancellation preserves target and confirmed release stops only fixture', async () => {
  const server = spawn(process.execPath, ['-e', "require('net').createServer().listen(0,'127.0.0.1',function(){console.log(this.address().port)})"], {stdio:['ignore','pipe','pipe']});
  try {
    const [chunk] = await once(server.stdout,'data'); const port = Number(chunk.toString().trim());
    let result = await action('port-process','query-port',['bad','0',String(port)]);
    assert.equal(result.code,0,result.errors); assert.match(result.output,new RegExp(String(port))); assert.equal(result.requests.length,3);
    result = await action('port-process','query-port',[null]); assert.equal(result.code,0);
    result = await action('port-process','kill-by-port',[String(port),false]); assert.equal(result.code,0,result.errors); process.kill(server.pid,0);
    result = await action('port-process','kill-by-port',[String(port),true]); assert.equal(result.code,0,result.errors); assert.match(result.output,/released/i);
    await waitFor(()=>server.exitCode !== null || server.signalCode !== null);
  } finally { server.kill(); }
});
test('PID termination only targets fixture; read-only port, process and IP actions succeed', async () => {
  for (const id of ['common-ports','dev-processes','local-ip']) {
    const result = await action('port-process',id); assert.equal(result.code,0,result.errors);
  }
  const child = spawn(process.execPath,['-e','setInterval(()=>{},1000)']);
  try {
    let result = await action('port-process','kill-by-pid',[String(child.pid),false]); assert.equal(result.code,0,result.errors); process.kill(child.pid,0);
    result = await action('port-process','kill-by-pid',[String(child.pid),true]); assert.equal(result.code,0,result.errors);
  } finally { child.kill(); }
});
test('service stop kills npm and the descendant server, releasing its port', {skip:process.platform==='win32'}, async () => {
  const service = start('dev-panel','dev-server');
  try {
    await waitFor(()=>/PORT=\d+/.test(service.output()));
    const port = Number(service.output().match(/PORT=(\d+)/)[1]);
    process.kill(-service.child.pid,'SIGKILL'); await service.done;
    await waitFor(()=>!system.connections().some(r=>r.port===port && r.state==='LISTEN'));
  } finally { try { process.kill(-service.child.pid,'SIGKILL'); } catch {} }
});

// Exercise the OS adapters using recorded command output without requiring another OS.
function loadAdapter(platform, files = {}, execute = () => '') {
  const vm = require('node:vm');
  const module = { exports: {} };
  const fakeFs = {
    readFileSync(file) { if (!(file in files)) throw Object.assign(new Error(file), {code:'ENOENT'}); return files[file]; },
    readdirSync(file) { return files[file] || []; },
    readlinkSync(file) { if (!(file in files)) throw Object.assign(new Error(file), {code:'ENOENT'}); return files[file]; }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','lib','plugin-system.js'),'utf8'), {
    module, Buffer, process:{platform,pid:999,env:{}}, require(name) {
      if(name==='node:fs')return fakeFs;
      if(name==='node:path')return path;
      if(name==='./plugin-command')return {capture:execute};
      throw Error(name);
    }
  });
  return module.exports;
}
test('Windows adapter decodes PowerShell rows and preserves process identity and listener owners', () => {
  const adapter=loadAdapter('win32',{},(_command,args)=>{
    const query=Buffer.from(args.at(-1),'base64').toString('utf16le');
    return query.includes('Get-CimInstance') ? JSON.stringify({ProcessId:42,ParentProcessId:1,Name:'node.exe',ExecutablePath:'C:\\node.exe',CommandLine:'node server.js',CreationDate:'start',WorkingSetSize:2097152}) : JSON.stringify([{LocalAddress:'::',LocalPort:3000,RemoteAddress:'::',RemotePort:0,State:'Listen',OwningProcess:42}]);
  });
  assert.equal(adapter.processList()[0].memoryMB,2);
  assert.equal(adapter.connections()[0].state,'LISTEN');assert.equal(adapter.connections()[0].pid,42);
});
test('Linux adapter maps socket inodes to owners and keeps unidentified listeners occupied', () => {
  const files={
    '/proc/net/tcp':'header\n 0: 0100007F:0BB8 00000000:0000 0A 0:0 0:0 0 0 0 123\n 1: 00000000:0BB9 00000000:0000 0A 0:0 0:0 0 0 0 456',
    '/proc':['42'], '/proc/42/fd':['3'], '/proc/42/fd/3':'socket:[123]'
  };
  const rows=loadAdapter('linux',files).connections();
  assert.equal(rows.find(r=>r.port===3000).pid,42);
  assert.equal(rows.find(r=>r.port===3001).pid,null);
});
test('desktop bridge dispatches folder, confirm, openPath and rejects unknown requests', async () => {
  const { EventEmitter } = require('node:events');
  const { attachScriptBridge } = require('../lib/script-bridge');
  const child=new EventEmitter(); child.connected=true;
  const replies=[];child.send=msg=>replies.push(msg);
  let folderOptions;
  attachScriptBridge({child,getWindow:()=>null,active:()=>true,publish:()=>{},dialog:{
    showOpenDialog:async(_win,options)=>{if(options.properties.includes('openDirectory'))folderOptions=options;return {canceled:true,filePaths:[]};},
    showMessageBox:async()=>({response:0})
  },shell:{openPath:async()=>''}});
  for(const [id,method] of ['folder','confirm','openPath','unknown','file','trash'].entries()) child.emit('message',{type:'wb:request',id,method,params:{defaultPath:repo}});
  await new Promise(r=>setImmediate(r));
  assert.equal(folderOptions.defaultPath,repo);
  assert.equal(replies.find(r=>r.id===0).value,null);
  assert.equal(replies.find(r=>r.id===1).value,false);
  assert.equal(replies.find(r=>r.id===2).value,true);
  assert.match(replies.find(r=>r.id===3).error,/unsupported/i);
  assert.equal(replies.find(r=>r.id===4).value,null);
  assert.match(replies.find(r=>r.id===5).error,/absolute file path/i);
});
test('plugin command failures and missing project report errors without losing saved selection', async () => {
  const pkg=path.join(repo,'package.json'); const original=fs.readFileSync(pkg);
  try {
    fs.writeFileSync(pkg, JSON.stringify({scripts:{test:'node -e "process.exit(7)"'}}));
    const result=await action('dev-panel','run-tests'); assert.equal(result.code,1);assert.match(result.errors,/7/);
    fs.writeFileSync(path.join(data,'project.txt'),path.join(root,'missing'));
    const missing=await action('dev-panel','git-status');assert.equal(missing.code,1);assert.match(missing.errors,/does not exist/i);
  } finally {fs.writeFileSync(pkg,original);fs.writeFileSync(path.join(data,'project.txt'),repo);}
});
