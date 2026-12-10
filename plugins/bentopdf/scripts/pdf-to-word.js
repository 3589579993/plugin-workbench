const fs = require('node:fs/promises');
const { COPYFILE_EXCL } = require('node:fs').constants;
const path = require('node:path');
const sdk = require(process.env.WB_SDK_PATH);

sdk.main(async () => {
  const file = await sdk.request('file', { title: 'Select a PDF to convert to Word', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (!file) return sdk.cancelled();
  const source = path.parse(file);
  if (source.ext.toLowerCase() !== '.pdf') throw new Error('Please select a PDF file.');
  const temp = await fs.mkdtemp(path.join(source.dir, '.workbench-word-'));
  const converted = path.join(temp, 'converted.docx');
  try {
    const python = path.join(process.env.LOCALAPPDATA, 'Plugin Workbench', 'runtimes', 'pdf-to-word', 'Scripts', 'python.exe');
    try { await fs.access(python); }
    catch { throw new Error('Set up the offline pdf2docx runtime first. See scripts/pdf-to-word-setup.txt.'); }
    await sdk.run(python, [path.join(__dirname, 'pdf-to-word.py'), file, converted]);
    for (let index = 1; ; index++) {
      const name = index === 1 ? source.name : source.name + ' (' + index + ')';
      const output = path.join(source.dir, name + '.docx');
      try { await fs.copyFile(converted, output, COPYFILE_EXCL); }
      catch (error) { if (error.code === 'EEXIST') continue; throw error; }
      console.log('Saved: ' + output);
      return;
    }
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
});
