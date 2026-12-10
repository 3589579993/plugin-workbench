'use strict';

const fs = require('node:fs');
const path = require('node:path');

const backupPrefix = '.workbench-backup-';
const skip = new Set(['node_modules', '.git', '.DS_Store', '__MACOSX', '.vscode']);
const managedRuntime = new Set([
  'bilinote', 'changedetection', 'cowagent', 'memos', 'pandoc', 'vibe-kanban',
  'glance', 'yt-dlp', 'paradev-superset'
]);

function copyWorkspace(source, destination, id) {
  fs.cpSync(source, destination, {
    recursive: true, verbatimSymlinks: true, preserveTimestamps: true,
    filter(file) {
      const parts = path.relative(source, file).split(path.sep);
      const name = parts.at(-1);
      if (managedRuntime.has(id) && ['venv', 'runtime', 'bin'].includes(parts[0])) return false;
      if (id === 'paradev-superset' && parts[0] === 'app') return false;
      if (parts.slice(0, -1).some(part => part.endsWith('.app'))) return true;
      if (name === 'node_modules') return parts.length > 1;
      return !skip.has(name);
    }
  });
}

function manifestAt(folder) {
  const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8').replace(/^\uFEFF/, ''));
  if (!manifest || typeof manifest.name !== 'string' || !Array.isArray(manifest.actions)) {
    throw new Error('Invalid workspace manifest');
  }
  return manifest;
}

function restoreWorkspaceBackups(root) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith(backupPrefix)) continue;
    const target = path.join(root, entry.name.slice(backupPrefix.length));
    const backup = path.join(root, entry.name);
    if (!fs.existsSync(target)) fs.renameSync(backup, target);
  }
}

function preserveBarehandsFiles(previous, pending) {
  if (manifestAt(pending).id !== 'barehands-holo' || !fs.existsSync(previous)) return;
  const app = path.join(pending, 'app');
  const oldApp = path.join(previous, 'app');
  const config = path.join(oldApp, 'barehands.json');
  const media = path.join(oldApp, 'media');
  if (fs.existsSync(config) && !fs.existsSync(path.join(app, 'barehands.json'))) {
    fs.copyFileSync(config, path.join(app, 'barehands.json'), fs.constants.COPYFILE_EXCL);
  }
  if (fs.lstatSync(media, { throwIfNoEntry: false })?.isDirectory()) {
    fs.cpSync(media, path.join(app, 'media'), { recursive: true, force: false, verbatimSymlinks: true });
  }
}

function installWorkspace(target, populate, validate = manifestAt) {
  const root = path.dirname(target);
  fs.mkdirSync(root, { recursive: true });
  const backup = path.join(root, backupPrefix + path.basename(target));
  const previous = fs.lstatSync(target, { throwIfNoEntry: false });
  if (previous && !previous.isDirectory()) throw new Error('The workspace destination is not a directory');
  if (fs.existsSync(backup)) {
    if (!previous) fs.renameSync(backup, target);
    else {
      validate(target);
      fs.rmSync(backup, { recursive: true });
    }
  }

  const staging = fs.mkdtempSync(path.join(root, '.workbench-stage-'));
  const pending = path.join(staging, path.basename(target));
  try {
    fs.mkdirSync(pending);
    populate(pending);
    validate(pending);
    preserveBarehandsFiles(target, pending);
    if (fs.existsSync(target)) fs.renameSync(target, backup);
    try {
      fs.renameSync(pending, target);
    } catch (error) {
      if (fs.existsSync(backup) && !fs.existsSync(target)) {
        try { fs.renameSync(backup, target); }
        catch (rollback) { throw new AggregateError([error, rollback], 'Workspace replacement failed. Previous version: ' + backup); }
      }
      throw error;
    }
    try { fs.rmSync(backup, { recursive: true, force: true }); }
    catch (error) { console.warn('Could not remove completed workspace backup:', error.message); }
    return target;
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

const portablePluginIds = new Set([...managedRuntime, 'barehands-holo']);

module.exports = { copyWorkspace, installWorkspace, portablePluginIds, restoreWorkspaceBackups };
