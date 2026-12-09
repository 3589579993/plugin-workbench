const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const packages = require('./bundled-english.json');

function digest(text) {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  return createHash('sha256').update(normalized).digest('hex');
}

function refreshBundledEnglish(appDirectory, managedDirectory, workspaces) {
  for (const workspace of workspaces) {
    const { id, dir } = workspace;
    if (!Object.hasOwn(packages, id) || path.dirname(path.resolve(dir)) !== path.resolve(managedDirectory)) continue;
    const entry = packages[id];
    const source = path.join(appDirectory, entry.source);

    for (const [file, originalHash] of Object.entries(entry.files)) {
      const installed = path.join(dir, file);
      let temporary;
      try {
        const parent = fs.realpathSync(path.dirname(installed));
        if (parent !== path.resolve(path.dirname(installed)) || !fs.lstatSync(installed).isFile()) continue;
        if (digest(fs.readFileSync(installed, 'utf8')) !== originalHash) continue;

        // Refresh only exact matches for shipped files. Custom packages and local edits stay intact.
        const content = fs.readFileSync(path.join(source, file));
        temporary = path.join(parent, '.workbench-localization-' + randomUUID());
        fs.writeFileSync(temporary, content, { flag: 'wx' });
        fs.renameSync(temporary, installed);
      } catch (error) {
        if (error.code !== 'ENOENT') console.warn('[Workbench] Could not update the language for', id, file, error.message);
      } finally {
        if (temporary) {
          try { fs.rmSync(temporary, { force: true }); } catch (_) {}
        }
      }
    }
  }
}

module.exports = { refreshBundledEnglish };
