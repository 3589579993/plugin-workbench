'use strict';

const path = require('node:path');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

sdk.main(async () => {
  const command = process.argv[2] || 'launch';
  const output = sdk.runtime.toolOutput('paradev');
  if (command === 'info') {
    console.log(output ? 'Paradev desktop 2.0.16' : 'Paradev provides no desktop build for this system and architecture.');
    return;
  }
  if (!output) throw new Error('Paradev is available for macOS and experimental Linux x64. Windows has no official desktop build.');
  if (!['launch', 'reveal'].includes(command)) throw new Error('Unknown Paradev action: ' + command);
  const application = await sdk.runtime.tool('paradev');
  if (command === 'reveal') {
    await sdk.request('openPath', { path: path.dirname(application) });
  } else if (process.platform === 'darwin') {
    await sdk.run('/usr/bin/open', [application]);
  } else {
    const child = spawn(application, [], {
      detached: true, stdio: 'ignore', env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1' }
    });
    await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('spawn', resolve);
    });
    child.unref();
  }
});
