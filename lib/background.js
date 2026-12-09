'use strict';
/**
 * 插件后台任务：manifest 里写 "background": { script, args, everyMinutes }，
 * 工作台开着时按间隔悄悄运行（不占任务列表）。只对用户用过的插件生效
 * （它的数据目录已存在），只能请求“通知”，跑太久会被结束。
 */
const fs = require('node:fs');
const path = require('node:path');

const MIN_MINUTES = 15, LIMIT_MS = 5 * 60e3;

function specOf(ws) {
  const b = ws && ws.background;
  if (!b || typeof b.script !== 'string' || !b.script) return null;
  const every = Math.max(MIN_MINUTES, Number(b.everyMinutes) || 60);
  return { script: b.script, args: (Array.isArray(b.args) ? b.args : []).map(String), everyMs: every * 60e3 };
}

function createBackground({ list, dataDir, launch, kill, now = Date.now }) {
  const last = new Map(), running = new Map();
  function tick() {
    let all = [];
    try { all = list(); } catch (_) { return; }
    for (const ws of all) {
      const spec = specOf(ws);
      if (!spec || running.has(ws.id) || !fs.existsSync(dataDir(ws))) continue;
      if (last.has(ws.id) && now() - last.get(ws.id) < spec.everyMs) continue;
      last.set(ws.id, now());
      let child;
      try { child = launch(ws, spec); } catch (e) { console.warn('Backstage start failed', ws.id, e.message); continue; }
      const timer = setTimeout(() => kill(child.pid), LIMIT_MS);
      let err = '';
      running.set(ws.id, child);
      child.stdout?.resume();
      child.stderr?.on('data', d => { err = (err + d).slice(-500); });
      const end = code => {
        clearTimeout(timer); running.delete(ws.id);
        if (code) console.warn('There was an error backstage task', ws.id, err.trim());
      };
      child.on('error', () => end(1));
      child.on('close', end);
    }
  }
  return { tick, stop: () => { for (const c of running.values()) kill(c.pid); } };
}
module.exports = { createBackground, specOf };
