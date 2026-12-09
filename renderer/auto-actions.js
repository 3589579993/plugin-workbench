/**
 * 哪些动作适合做成自动任务：自己能跑完、不用人守着点的才算。
 * 插件也可以在清单的动作里写 "automation": true / false 自己说明，以它为准。
 * 主进程和界面共用。
 */
(function (global) {
  'use strict';
  /** 自带插件逐个挑过；列在这里的插件只认这些动作，空的就是一个都不适合 */
  const PICKED = {
    'yt-dlp': ['download-video', 'download-audio', 'download-subs'],
    'whisper-cpp': ['transcribe-zh', 'transcribe-srt', 'transcribe-auto'],
    pandoc: ['md-to-docx', 'docx-to-md', 'md-to-html', 'md-to-epub'],
    czkawka: ['dup', 'big', 'similar-img', 'empty-dirs', 'empty-files', 'broken'],
    singlefile: ['clip-url'],
    'dev-panel': ['git-status', 'git-pull', 'run-tests'],
    'port-process': [], 'moments-agent': [], 'paradev-superset': [], yesplaymusic: [], cowagent: [], 'custom-portal': [], '霓虹看板': []
  };
  const OPENS = /^(打开|内嵌打开|在.*(打开|查看)|启动|选择|设置|更换|恢复)|^(open|embedded open|embed|launch|start|choose|select|set|change|restore|view|show)\b/i;
  const OPEN_IDS = /^(open|pick|launch|reveal|start|homepage|info|version|settings|preferences)(-|$)/;

  function canAuto(ws, action) {
    if (ws.decor || action.web || action.available === false || action.mode === 'service') return false;
    if (typeof action.automation === 'boolean') return action.automation;
    if (Object.hasOwn(PICKED, ws.id)) return PICKED[ws.id].includes(action.id);
    return !OPENS.test(action.title || '') && !OPEN_IDS.test(action.id || '');
  }

  const api = { canAuto };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.AutoActions = api;
})(typeof window !== 'undefined' ? window : globalThis);
