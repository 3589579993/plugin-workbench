'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sdk = require(process.env.WB_SDK_PATH);

const ARCHIVE = path.join(__dirname, '..', 'bin', 'pandoc-3a102366e4eef754.gz');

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
    console.log('已打开转换输出目录：' + dir);
    return;
  }

  const map = {
    'md-to-docx': { title: '选择要转为 Word 的 Markdown 文件', exts: ['md', 'markdown', 'txt'], outExt: '.docx', extra: [] },
    'docx-to-md': { title: '选择要转为 Markdown 的 Word 文件', exts: ['docx'], outExt: '.md', extra: ['-t', 'gfm', '--wrap=none'] },
    'md-to-html': { title: '选择要转为 HTML 的 Markdown 文件', exts: ['md', 'markdown'], outExt: '.html', extra: ['--standalone', '--embed-resources'] },
    'md-to-epub': { title: '选择要转为 EPUB 电子书的 Markdown 文件', exts: ['md', 'markdown'], outExt: '.epub', extra: [] }
  };
  const spec = map[cmd];
  if (!spec) throw new Error('未知转换模式：' + cmd);

  const src = await sdk.request('file', {
    title: spec.title,
    filters: [{ name: '文档文件', extensions: spec.exts }]
  });
  if (!src) return sdk.cancelled();

  const dir = outDir();
  const base = path.basename(src, path.extname(src));
  const dest = path.join(dir, base + spec.outExt);

  console.log('源文件：' + src);
  console.log('目标文件：' + dest);
  const executable = await sdk.unpackMacArm64Executable(ARCHIVE);
  await sdk.run(executable, [src, ...spec.extra, '-o', dest]);
  console.log('✓ 转换完成：' + dest);
});
