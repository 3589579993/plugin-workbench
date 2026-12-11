const { app, BrowserWindow, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { capture } = require('../lib/plugin-command');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-tools-ui-中文 '));
app.setPath('userData', tmp);
process.env.WB_DESK_PET = '0';                   // 这个测试要数窗口个数，不出桌面桌宠
for (const name of ['dev-panel','port-process']) fs.cpSync(path.join(__dirname,'..','plugins',name),path.join(tmp,'workspaces',name),{recursive:true});
fs.writeFileSync(path.join(tmp,'workspaces-initialized'),'');
const repo = path.join(tmp,'project'); fs.mkdirSync(repo);
for (const args of [['init'],['config','user.name','Test'],['config','user.email','test@example.invalid']]) capture('git',args,{cwd:repo});
fs.writeFileSync(path.join(repo,'file.txt'),'test');
capture('git',['add','.'],{cwd:repo}); capture('git',['commit','-m','initial'],{cwd:repo});
dialog.showOpenDialog = async () => ({canceled:false,filePaths:[repo]});
dialog.showMessageBox = async () => ({response:1});
const inputs = [];
let inputCount = 0;
app.on('browser-window-created',(_event,win)=>{
  win.webContents.on('did-finish-load',()=>{
    if (!win.webContents.getURL().endsWith('/lib/input.html')) return;
    inputCount++;
    const next = inputs.shift();
    setTimeout(async ()=>{
      try {
        if (win.isDestroyed()) return;
        if (next === 'close') win.close();
        else await win.webContents.executeJavaScript(next === null ? "document.getElementById('cancel').click()" : `document.getElementById('value').value=${JSON.stringify(next)}; document.querySelector('form').requestSubmit()`);
      } catch (error) { console.error(error); }
    },100);
  });
});
require('../main');
const wait = async check => {
  for(let n=0;n<100;n++){ if(await check()) return; await new Promise(r=>setTimeout(r,100)); }
  throw Error('UI timeout');
};
let host;
async function action(workspaceId,id) {
  const uid=workspaceId+':'+id;
  const result=await host.webContents.executeJavaScript(`(async()=>{
    window.toolResults ||= {};
    const uid=${JSON.stringify(uid)};
    const result={output:''}; window.toolResults[uid]=result;
    if(!window.toolListener){ window.toolListener=true; window.wb.onEvent(msg=>{
      const result=window.toolResults[msg.actionId]; if(!result)return;
      if(msg.type==='output')result.output+=msg.text;
      if(msg.type==='exit'){result.code=msg.code;result.done=true;}
    });}
    const started=await window.wb.run({workspaceId:${JSON.stringify(workspaceId)},actionId:uid});
    if(!started.ok)throw Error(started.error);
    return started;
  })()`);
  await wait(()=>host.webContents.executeJavaScript(`!!window.toolResults[${JSON.stringify(uid)}].done`));
  const final=await host.webContents.executeJavaScript(`window.toolResults[${JSON.stringify(uid)}]`);
  assert.equal(final.code,0,final.output);return {...result,...final};
}
const timeout=setTimeout(()=>{console.error('FAIL timeout'); app.exit(1);},45000);
app.whenReady().then(async()=>{
  try{
    host=BrowserWindow.getAllWindows()[0];
    await wait(()=>host.webContents.executeJavaScript("!!window.wb && document.querySelectorAll('.ws-item').length>=2"));
    await action('dev-panel','pick-project');
    const status=await action('dev-panel','git-status');assert.match(status.output,/##/);
    fs.writeFileSync(path.join(repo,'change.txt'),'test');
    inputs.push(null);await action('dev-panel','git-commit');assert.match(capture('git',['status','--porcelain'],{cwd:repo}),/change/);
    inputs.push(''); inputs.push('UI commit');await action('dev-panel','git-commit');
    assert.equal(capture('git',['log','-1','--format=%s'],{cwd:repo}).trim(),'UI commit');
    inputs.push('bad');inputs.push('0');inputs.push('65535');await action('port-process','query-port');
    inputs.push('close');await action('port-process','query-port');
    for(const id of ['common-ports','dev-processes','local-ip'])await action('port-process',id);
    // Closing a plugin process while it waits for input must also close its modal.
    const uid='port-process:query-port';
    const started=await host.webContents.executeJavaScript(`window.wb.run({workspaceId:'port-process',actionId:'${uid}'})`);
    await wait(()=>BrowserWindow.getAllWindows().some(w=>w.webContents.getURL().endsWith('/lib/input.html')));
    await host.webContents.executeJavaScript(`window.wb.stop(${JSON.stringify(started.runId)})`);
    await wait(()=>BrowserWindow.getAllWindows().length===1);
    console.log('PASS real host IPC, project selection, Git, input submit/retry/cancel/close, port/process/IP, stop closes pending modal; dialogs='+inputCount);
    app.exit(0);
  }catch(error){console.error(error);app.exit(1);}
  finally{clearTimeout(timeout);fs.rmSync(tmp,{recursive:true,force:true});}
});
