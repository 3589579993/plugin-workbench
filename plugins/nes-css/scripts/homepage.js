'use strict';
const sdk = require(process.env.WB_SDK_PATH);

sdk.main(async () => {
  await sdk.request('openUrl', { url: 'https://github.com/nostalgic-css/NES.css' });
  console.log('Opened the project homepage in the system browser');
});
