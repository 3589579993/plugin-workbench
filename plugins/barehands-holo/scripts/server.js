'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { setTimeout: wait } = require('node:timers/promises');
const sdk = require(process.env.WB_SDK_PATH);
const { actions } = require('../manifest.json');

const url = new URL(actions.find(action => action.id === 'open-ui').web);
const readyUrl = new URL('/__workbench_barehands_ready', url);
const appDir = path.join(__dirname, '..', 'app');

async function ready() {
  try {
    const response = await fetch(readyUrl, { signal: AbortSignal.timeout(800), redirect: 'error' });
    return response.ok && await response.text() === 'barehands-workbench';
  } catch {
    return false;
  }
}

sdk.main(async () => {
  if (process.argv[2] === 'open-browser') {
    if (!await ready()) throw new Error('Start BareHands Holo before opening the camera view.');
    await sdk.request('openUrl', { url: url.href });
    return;
  }
  if (await ready()) {
    console.log('[OK] BareHands Holo is running at ' + url.href);
    return;
  }

  const config = sdk.dataFile('barehands.json');
  const legacy = path.join(appDir, 'barehands.json');
  if (fs.existsSync(legacy) && !fs.existsSync(config)) {
    try { fs.copyFileSync(legacy, config, fs.constants.COPYFILE_EXCL); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  const python = await sdk.runtime.python(path.join(__dirname, 'python.lock'));
  const child = spawn(python, ['server.py'], {
    cwd: appDir,
    env: { ...process.env, BAREHANDS_PORT: url.port, BAREHANDS_CONFIG: config },
    stdio: ['ignore', 'inherit', 'inherit'],
    windowsHide: true
  });
  const stop = () => child.kill();
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  process.once('disconnect', stop);
  const exited = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0 || signal === 'SIGTERM') resolve();
      else reject(new Error('BareHands Holo stopped before or during service: ' + (signal || code)));
    });
  });
  try {
    for (let attempt = 0; attempt < 50; attempt++) {
      if (await Promise.race([ready(), exited.then(() => false)])) {
        console.log('[OK] BareHands Holo is ready at ' + url.href);
        await exited;
        return;
      }
      await Promise.race([wait(200), exited.then(() => { throw new Error('BareHands Holo stopped before it was ready'); })]);
    }
    throw new Error('BareHands Holo did not become ready on port ' + url.port);
  } finally {
    stop();
    process.off('SIGTERM', stop);
    process.off('SIGINT', stop);
    process.off('disconnect', stop);
  }
});
