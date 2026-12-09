'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const sdk = require(process.env.WB_SDK_PATH);

const VERSION = '2.0.15';
const RELEASE = 'https://github.com/paradevai/paradev/releases/download/desktop-v2.0.15/Paradev-2.0.15-arm64-mac.zip';
const SHA256 = '430ffab0796811eda698815335c6b78513c6ed9da68a0f335e07e7e8adc9fc47';

async function installApp(bundle) {
  const staging = await fs.promises.mkdtemp(path.join(path.dirname(bundle), '.download-'));
  try {
    const archive = path.join(staging, 'Paradev.zip');
    console.log('Downloading Paradev official application package...');
    await sdk.run('/usr/bin/curl', ['--fail', '--location', '--retry', '2', '--retry-all-errors',
      '--connect-timeout', '20', '--max-time', '300', '--output', archive, RELEASE]);
    const hash = createHash('sha256');
    for await (const chunk of fs.createReadStream(archive)) hash.update(chunk);
    if (hash.digest('hex') !== SHA256) throw new Error('Paradev downloading SHA-256 failed to verify');

    await sdk.run('/usr/bin/ditto', ['-x', '-k', archive, staging]);
    const extracted = path.join(staging, 'Paradev.app');
    await sdk.run('/usr/bin/codesign', ['--verify', '--deep', '--strict', extracted]);
    if (!fs.existsSync(bundle)) await fs.promises.rename(extracted, bundle);
  } finally {
    await fs.promises.rm(staging, { recursive: true, force: true });
  }
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'launch';
  const bundle = sdk.dataFile('Paradev-' + VERSION + '.app');
  const installed = fs.existsSync(bundle);
  if (cmd === 'info') {
    console.log('Paradev v' + VERSION + '（macOS Apple Silicon）');
    console.log(installed ? 'Local application package:' + bundle : 'Download and authenticate official application packages on first startup');
    return;
  }
  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    throw new Error('This plugin needs Apple Silicon macos');
  }
  if (cmd === 'reveal') {
    if (!installed) throw new Error('Please click on \"Start Paradev\" to download the official application package.');
    await sdk.run('/usr/bin/open', ['-R', bundle]);
    return;
  }
  if (cmd !== 'launch') throw new Error('Unknown operation:' + cmd);
  if (!installed) await installApp(bundle);
  await sdk.run('/usr/bin/open', [bundle]);
  console.log('Sending Paradev startup request to macos');
});
