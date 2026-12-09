'use strict';
// 把 Codex、Antigravity、DeepSeek、Grok Bot 的本机活动翻译成像素办公室认识的事件。
// 只读各工具自己写在本机的记录，不改它们的任何设置；发给办公室的只有
// “哪个工具 / 哪个项目 / 正在做哪类事”，不含对话内容、命令或文件名。
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

const KEEP_MS = 30 * 60e3;      // 多久没动静就让小人下班
const STUCK_MS = 10 * 60e3;     // 说在忙、但这么久没新记录，就当停了
const TAIL = 512 * 1024;

const THINK = { name: 'EnterPlanMode', input: {} };   // 办公室里显示为 Planning
const tool = (name, input) => ({ name, input: input || {} });
const TOOLS = [
  [/apply_patch|edit|replace|write|create_file/i, tool('Edit')],
  [/search_web|web_search|webview|browser|fetch/i, tool('WebSearch')],
  [/grep|search|find|list_dir|glob/i, tool('Grep')],
  [/read|view/i, tool('Read')],
  [/exec|shell|command|terminal|bash/i, tool('Bash', { command: 'Command' })]
];
function mapTool(name) {
  for (const [re, t] of TOOLS) if (re.test(name || '')) return t;
  return tool('Tools');
}

// 每个 reduce：读一行记录，返回新的活动状态（null = 空闲；undefined = 这行不影响状态）
function reduceCodex(o) {
  const p = o.payload || {};
  if (o.type === 'event_msg') {
    if (p.type === 'task_started') return THINK;
    if (p.type === 'task_complete' || p.type === 'turn_aborted') return null;
  }
  if (o.type === 'response_item') {
    if (p.type === 'custom_tool_call' || p.type === 'function_call') return mapTool(p.name);
    if (p.type === 'local_shell_call') return mapTool('shell');
    if (p.type === 'web_search_call') return mapTool('web_search');
    if (p.type === 'custom_tool_call_output' || p.type === 'function_call_output') return THINK;
  }
  return undefined;
}

function reduceAntigravity(o) {
  if (o.type === 'USER_INPUT') return THINK;
  if (o.type === 'PLANNER_RESPONSE') {
    if (o.status === 'ERROR') return null;
    const calls = o.tool_calls || [];
    return calls.length ? mapTool(calls[0].name) : null;
  }
  if (o.type === 'ERROR_MESSAGE') return null;
  if (o.type === 'GENERIC' && o.status !== 'RUNNING') return THINK;
  return undefined;
}

// Grok Bot 的对话记录：message 是用户发的，send-message 是它回的
function grokActivity(entries) {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (e.kind === 'message' || e.kind === 'user-attachment') return { act: THINK, at: e.timestampMs || 0 };
    if (e.kind === 'send-message') return { act: null, at: e.timestampMs || 0 };
  }
  return null;
}

function stat(f) { try { return fs.statSync(f); } catch (_) { return null; } }
function ls(d) { try { return fs.readdirSync(d); } catch (_) { return []; } }

function readPart(file, from, to) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(Math.max(0, to - from));
    const n = fs.readSync(fd, buf, 0, buf.length, from);
    return buf.subarray(0, n);
  } finally { fs.closeSync(fd); }
}

// 读文件新增的整行；首次只看末尾，得到当前状态而不重放历史
function tail(rec, file, st, reduce) {
  if (rec.offset === undefined) rec.offset = Math.max(0, st.size - TAIL);
  if (st.size < rec.offset) rec.offset = 0;
  if (st.size === rec.offset) return;
  const buf = readPart(file, rec.offset, st.size);
  const end = buf.lastIndexOf(10) + 1;
  rec.offset += end;
  for (const line of buf.subarray(0, end).toString('utf8').split('\n')) {
    let o; try { o = JSON.parse(line); } catch (_) { continue; }
    const s = o && typeof o === 'object' ? reduce(o) : undefined;
    if (s !== undefined) rec.act = s;
  }
}

function makeSources(home) {
  const codexRoot = path.join(home, '.codex', 'sessions');
  const agRoot = path.join(home, '.gemini', 'antigravity', 'brain');
  const dsRoot = path.join(home, '.dsh', 'sessions');
  const support = process.platform === 'darwin' ? path.join(home, 'Library', 'Application Support')
    : (process.env.APPDATA || path.join(home, 'AppData', 'Roaming'));
  const grokRoot = path.join(support, 'Grok Bot', 'sand-client-persistence');
  const memo = new Map();
  const rec = k => { if (!memo.has(k)) memo.set(k, {}); return memo.get(k); };
  const fresh = (st, now) => st && now - st.mtimeMs < KEEP_MS;

  return [
    { name: 'Codex', proc: /\/ChatGPT\.app\/Contents\/MacOS\/ChatGPT$|\/Codex\.app\/Contents\/MacOS\/|(^|[\\/])codex(\.exe)?$/i,
      scan(now) {
        const out = [];
        // 续聊会写回旧日期的目录，所以各天都要看一眼
        for (const y of ls(codexRoot)) for (const m of ls(path.join(codexRoot, y))) for (const d of ls(path.join(codexRoot, y, m))) {
          const dir = path.join(codexRoot, y, m, d);
          for (const f of ls(dir)) {
            if (!f.endsWith('.jsonl')) continue;
            const file = path.join(dir, f), st = stat(file);
            if (!fresh(st, now)) continue;
            const r = rec(file);
            if (!r.head) {
              r.head = readPart(file, 0, Math.min(st.size, TAIL)).toString('utf8');
              r.sub = /"source":\s*\{\s*"subagent"/.test(r.head);
              const c = /"cwd":\s*"((?:[^"\\]|\\.)*)"/.exec(r.head);
              r.project = c ? path.basename(c[1]) : '';
              r.head = ' ';
            }
            if (r.sub) continue;
            tail(r, file, st, reduceCodex);
            out.push({ id: f, project: r.project, act: r.act || null, at: st.mtimeMs });
          }
        }
        return out;
      } },
    { name: 'Antigravity', proc: /Antigravity\.app\/Contents\/MacOS\/Antigravity$|(^|[\\/])(antigravity(\.exe)?|agy)$/i,
      scan(now) {
        const out = [];
        for (const id of ls(agRoot)) {
          const file = path.join(agRoot, id, '.system_generated', 'logs', 'transcript.jsonl'), st = stat(file);
          if (!fresh(st, now)) continue;
          const r = rec(file);
          tail(r, file, st, reduceAntigravity);
          out.push({ id, project: '', act: r.act || null, at: st.mtimeMs });
        }
        return out;
      } },
    { name: 'DeepSeek', proc: /DeepSeek Harness/i,
      // 记录是压缩的，只能看出“在写 / 没在写”
      scan(now) {
        const out = [];
        for (const w of ls(dsRoot)) for (const id of ls(path.join(dsRoot, w))) {
          const dir = path.join(dsRoot, w, id);
          const times = ls(dir).filter(f => /\.jsonl/.test(f)).map(f => stat(path.join(dir, f))).filter(Boolean).map(s => s.mtimeMs);
          const at = Math.max(0, ...times);
          if (now - at >= KEEP_MS) continue;
          out.push({ id, project: '', act: now - at < 20e3 ? THINK : null, at });
        }
        return out;
      } },
    { name: 'Grok Bot', proc: /Grok Bot\.app\/Contents\/MacOS\/Grok Bot$|(^|[\\/])grok ?bot(\.exe)?$/i,
      scan(now) {
        const out = [];
        for (const f of ls(grokRoot)) {
          const st = stat(path.join(grokRoot, f));
          if (!fresh(st, now)) continue;
          const key = b32(f.replace(/\.blob$/, ''));
          const id = key.split('.transcript.replicas.')[1];
          if (!id) continue;
          const r = rec(f);
          if (r.seen !== st.mtimeMs) {
            try {
              r.last = grokActivity(JSON.parse(fs.readFileSync(path.join(grokRoot, f), 'utf8')).value.entries);
              r.seen = st.mtimeMs;
            } catch (_) { /* 正在写，下一轮再读 */ }
          }
          // 打开应用时会把所有对话同步一遍，所以按消息时间而不是文件时间算
          if (!r.last || now - r.last.at >= KEEP_MS) continue;
          out.push({ id, project: '', act: r.last.act, at: r.last.at });
        }
        return out;
      } }
  ];
}

function b32(s) {
  let bits = 0, n = 0; const out = [];
  for (const ch of s.toUpperCase()) {
    const v = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch);
    if (v < 0) break;
    bits = ((bits << 5) | v) & 0xfff; n += 5;
    if (n >= 8) { n -= 8; out.push((bits >> n) & 255); }
  }
  return Buffer.from(out).toString('utf8');
}

// 这一刻办公室里该有哪些人：{ key → { label, act } }
function desired(sources, now, running) {
  const want = new Map();
  for (const s of sources) {
    let list = [];
    try { list = s.scan(now); } catch (_) { /* 某个工具读不了，不影响其他工具 */ }
    for (const a of list) {
      const busy = a.act && now - a.at < STUCK_MS ? a.act : null;
      want.set(s.name + ':' + a.id, { label: s.name + (a.project ? ' · ' + a.project : ''), act: busy });
    }
    // 工具开着但最近没对话：也放一个空闲的小人，让人知道它已连上
    if (!list.length && running.has(s.name)) want.set(s.name + ':idle', { label: s.name, act: null });
  }
  return want;
}

// 现有小人 → 目标状态，需要补发哪些事件
function diff(have, want) {
  const ev = [];
  const push = (id, hook_event_name, more) => ev.push({ session_id: id, hook_event_name, ...more });
  for (const id of [...have.keys()]) if (!want.has(id)) {
    push(id, 'Stop'); push(id, 'SessionEnd', { reason: 'exit' }); have.delete(id);
  }
  for (const [id, w] of want) {
    let h = have.get(id);
    if (!h) {
      push(id, 'SessionStart', { source: 'startup', cwd: '/' + w.label.replace(/\//g, ' ') });
      push(id, 'Stop');            // 第二条事件才会让小人真正入座
      have.set(id, h = { act: null });
    }
    if (h.act === w.act) continue;
    if (h.act) push(id, 'PostToolUse');
    if (w.act) push(id, 'PreToolUse', { tool_name: w.act.name, tool_input: w.act.input });
    else push(id, 'Stop');
    h.act = w.act;
  }
  return ev;
}

function listRunning(sources) {
  return new Promise(resolve => {
    const win = process.platform === 'win32';
    execFile(win ? 'tasklist' : 'ps', win ? ['/fo', 'csv', '/nh'] : ['-axo', 'comm='], { maxBuffer: 8e6, windowsHide: true }, (err, out) => {
      const set = new Set();
      const names = err ? [] : out.split(/\r?\n/).map(l => win ? (l.split('"')[1] || '') : l.trim());
      for (const s of sources) if (names.some(n => s.proc.test(n))) set.add(s.name);
      resolve(set);
    });
  });
}

function start({ home, url, tokenFile, log }) {
  const sources = makeSources(home), have = new Map();
  let running = new Set(), tick = 0, shown = '', stopped = false, timer = null;

  async function step() {
    if (tick++ % 8 === 0) running = await listRunning(sources);
    const want = desired(sources, Date.now(), running);
    const next = new Map([...have].map(([k, v]) => [k, { ...v }]));
    const events = diff(next, want);
    // 后打开的页面收不到之前的事件，所以忙着的小人隔一会儿补报一次
    if (tick % 6 === 0) for (const [id, h] of next) {
      if (h.act && have.has(id) && !events.some(e => e.session_id === id)) {
        events.push({ session_id: id, hook_event_name: 'PostToolUse' },
          { session_id: id, hook_event_name: 'PreToolUse', tool_name: h.act.name, tool_input: h.act.input });
      }
    }
    if (events.length) {
      const token = JSON.parse(fs.readFileSync(tokenFile, 'utf8')).token;
      for (const e of events) {
        const res = await fetch(url + '/api/hooks/claude', {   // 路径名是办公室软件写死的，和 Claude Code 无关
          method: 'POST', body: JSON.stringify(e),
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
          signal: AbortSignal.timeout(3000)
        });
        if (!res.ok) throw new Error('The Office did not accept the incident:' + res.status);
      }
    }
    have.clear(); for (const [k, v] of next) have.set(k, v);
    const names = [...new Set([...want.keys()].map(k => k.split(':')[0]))].join('、');
    if (names !== shown) { shown = names; log(names ? 'Connected:' + names : 'No AI tool running yet, and when open, the little one will appear automatically.'); }
  }

  let lastErr = '';
  async function loop() {
    try { await step(); lastErr = ''; }
    catch (e) { if (e.message !== lastErr) { lastErr = e.message; log('Error connecting to AI tool, try again later:' + e.message); } }
    if (!stopped) timer = setTimeout(loop, 1500);
  }
  loop();
  return () => { stopped = true; clearTimeout(timer); };
}

module.exports = { start, makeSources, desired, diff, reduceCodex, reduceAntigravity, grokActivity, mapTool, b32, THINK };
