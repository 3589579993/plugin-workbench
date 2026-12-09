'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const APP_BUNDLE = path.join(__dirname, '..', 'app', 'YesPlayMusic.app');

sdk.main(async () => {
  const cmd = process.argv[2] || 'launch';

  if (cmd === 'info') {
    console.log('AniPlayMusic v3.1.1 (macos anrm64 original)');
    console.log('GitHub：https://github.com/qier222/YesPlayMusic');
    console.log('Local application package:' + APP_BUNDLE);
    console.log('Status:' + (fs.existsSync(APP_BUNDLE) ? '* Ready, click on \"Initiating the YesPlayMusic Player\" to listen to songs' : 'Missing application packages'));
    return;
  }

  if (cmd === 'reveal') {
    await sdk.request('openPath', { path: path.dirname(APP_BUNDLE) });
    console.log('_Other Organiser:' + path.dirname(APP_BUNDLE));
    return;
  }

  if (!fs.existsSync(APP_BUNDLE)) {
    throw new Error('No internal YesPlayMusic.app:' + APP_BUNDLE);
  }
  if (process.platform !== 'darwin') {
    throw new Error('The current built-in application package is a MacOS arm64 version, and the non-macos system is available to download the corresponding version to GitHub');
  }

  console.log('Starting YesPlayMusic v3.1.1...');
  spawnSync('xattr', ['-cr', APP_BUNDLE], { stdio: 'ignore' });
  const r = spawnSync('open', ['-a', APP_BUNDLE], { encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error('_Other Organiser:' + (r.stderr || r.stdout || 'Unknown error'));
  }
  console.log('[OK] YesPlayMusic activated!');
});
