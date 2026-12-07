const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const DOCX_WORKSPACE_ID = 'github-79f66e9e09b3bc19';
const DOCX_REPO = 'https://github.com/AlJohri/docx2pdf';
const ORIGINAL_ADAPTER = {
  'convert.js': '2a7ebead3ca24ad49d0fc34ad320fe7e849fe7616c5ac95cd9ffeb33747d89c0',
  'convert.ps1': '26e50c81a84cb441df6ad59a4fc1fffd8ed0fa36e912d6c1d5e4c7f25497e2b2'
};

function isWordAdapter(workspace) {
  return workspace.id === DOCX_WORKSPACE_ID && workspace.source?.repository === DOCX_REPO;
}

function updatedWordScript(workspace, action) {
  if (!isWordAdapter(workspace) || action.id !== 'convert' || action.script !== 'convert.js') return null;
  try {
    for (const [file, digest] of Object.entries(ORIGINAL_ADAPTER)) {
      const original = fs.readFileSync(path.join(workspace.dir, file));
      if (createHash('sha256').update(original).digest('hex') !== digest) return null;
    }
    return path.join(__dirname, 'github-adapters', 'docx2pdf.js');
  } catch (_) { return null; }
}

function supportRequest(text, context, hasWordWorkspace) {
  if (/(?:下载|安装)/.test(text) && /(?:哪里|在哪|哪儿|到哪|什么位置|哪个文件夹|电脑上.*还是|还是.*左侧)/.test(text)) {
    return { intent: 'install-location' };
  }

  const word = /(?:word|docx|转\s*pdf)/i;
  const save = /(?:保存|另存|存到|导出|输出|路径|位置|桌面)/;
  const history = Array.isArray(context) ? context.slice(-4).filter(text => typeof text === 'string').join('\n') : '';
  const shortReply = /^(?:桌面|原文件夹|原目录|原文件目录)[。！.!]?$/.test(text);
  if (!save.test(text) && !shortReply) return null;
  const followup = shortReply || /^(?:这个|刚才|它|那|保存|另存|导出|输出)/.test(text);
  if (!word.test(text) && !(hasWordWorkspace && followup && word.test(history))) return null;
  const explicitDesktop = /桌面/.test(text) && !/(?:不要|不想|不用|不是|别|还是)/.test(text);
  const explicitSource = /原文件夹|原目录|原文件目录/.test(text) && !/(?:不要|不想|不用|不是|别|还是)/.test(text);
  return { intent: 'word-output', preference: explicitDesktop ? 'desktop' : explicitSource ? 'source' : null };
}

function repeatsQuestion(question, context) {
  const normalize = text => text.replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
  if (typeof question !== 'string' || !Array.isArray(context)) return false;
  const next = normalize(question);
  return next.length > 0 && context.some(line =>
    typeof line === 'string' && line.startsWith('Splugin：') && normalize(line.slice('Splugin：'.length)) === next);
}

module.exports = { DOCX_WORKSPACE_ID, isWordAdapter, updatedWordScript, supportRequest, repeatsQuestion };
