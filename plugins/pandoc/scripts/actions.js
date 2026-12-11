'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sdk = require(process.env.WB_SDK_PATH);


function outDir() {
  const dir = path.join(process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data'), 'converted');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'md-to-docx';

  if (cmd === 'open-out') {
    const dir = outDir();
    await sdk.request('openPath', { path: dir });
    console.log('Opened conversion output folder: ' + dir);
    return;
  }

  const map = {
    'md-to-docx': { title: 'Choose a Markdown file to convert to Word', exts: ['md', 'markdown', 'txt'], outExt: '.docx', extra: [] },
    'docx-to-md': { title: 'Choose a Word file to convert to Markdown', exts: ['docx'], outExt: '.md', extra: ['-t', 'gfm', '--wrap=none'] },
    'md-to-html': { title: 'Choose a Markdown file to convert to HTML', exts: ['md', 'markdown'], outExt: '.html', extra: ['--standalone', '--embed-resources'] },
    'md-to-epub': { title: 'Choose a Markdown file to convert to an EPUB e-book', exts: ['md', 'markdown'], outExt: '.epub', extra: [] }
  };
  const spec = map[cmd];
  if (!spec) throw new Error('Unknown conversion mode: ' + cmd);

  const src = await sdk.request('file', {
    title: spec.title,
    filters: [{ name: 'Document files', extensions: spec.exts }]
  });
  if (!src) return sdk.cancelled();

  const dir = outDir();
  const base = path.basename(src, path.extname(src));
  const dest = path.join(dir, base + spec.outExt);

  console.log('Source: ' + src);
  console.log('Output: ' + dest);
  const bin = await sdk.runtime.tool('pandoc');
  await sdk.run(bin, [src, ...spec.extra, '-o', dest]);
  console.log('✓ Converted: ' + dest);
});
