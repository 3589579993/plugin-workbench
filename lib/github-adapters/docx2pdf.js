const fs = require('node:fs/promises');
const { COPYFILE_EXCL } = require('node:fs').constants;
const path = require('node:path');
const sdk = require(process.env.WB_SDK_PATH);

sdk.main(async () => {
  const file = await sdk.request('docxFile');
  if (!file) return sdk.cancelled();
  const source = path.parse(file);
  if (source.ext.toLowerCase() !== '.docx') throw new Error('Please select the DOCX file.');
  const output = await sdk.request('docxSaveFile', { defaultPath: path.join(source.dir, source.name + '.pdf') });
  if (!output) return sdk.cancelled();
  if (path.extname(output).toLowerCase() !== '.pdf') throw new Error('Please select the PDF filename.');
  const staging = await fs.mkdtemp(path.join(path.dirname(output), '.workbench-pdf-'));
  try {
    const temporary = path.join(staging, 'converted.pdf');
    await sdk.run('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned',
      '-File', __filename.replace(/\.js$/, '.ps1'),
      '-InputFile', file, '-OutputFile', temporary
    ]);
    await fs.copyFile(temporary, output, COPYFILE_EXCL);
    console.log('Generated:' + output);
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('The same name as PDF exists. Please retry after changing the name and the original file has been retained.');
    throw error;
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
});
