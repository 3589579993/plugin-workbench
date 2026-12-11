'use strict';
/**
 * 插件流水线：把几个插件动作串起来，上一步做出的文件自动交给下一步。
 *
 *  - 步骤约定：每个步骤说清“吃什么、产出什么”（链接、音频、视频、文字……）。
 *    内置插件写在 STEPS 里；第三方插件在清单动作里写 accepts（扩展名）和 produces（扩展名）。
 *  - 一句话组装（plan）：认出“手上有什么”和“想要什么”，在类型之间找代价最小的一串步骤。纯规则，不联网。
 *  - 运行：按顺序执行，失败就停在那一步；修好后可以从这一步接着跑。
 *
 * 本文件不依赖 Electron，可直接单测；真正执行某一步由调用方传入 runStep。
 */
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { cleanLines } = require('../renderer/simple-panel');

/* ── 类型 ── */
const TYPES = {
  url: 'Link', audio: 'Audio', video: 'Video', text: 'Transcript', markdown: 'Markdown', docx: 'Word',
  srt: 'Subtitles', html: 'Web page', epub: 'E-book', project: 'Code project'
};
const EXT = {
  audio: ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac', 'opus', 'aiff', 'aif', 'caf'],
  video: ['mp4', 'mov', 'mkv', 'webm', 'm4v', 'avi', 'flv'],
  text: ['txt'], markdown: ['md', 'markdown'], docx: ['docx'], srt: ['srt', 'vtt'], html: ['html', 'htm'], epub: ['epub']
};
const FILE_TYPES = Object.keys(EXT);
function typeOfFile(file) {
  const ext = path.extname(String(file)).slice(1).toLowerCase();
  return FILE_TYPES.find(t => EXT[t].includes(ext)) || '';
}
const typeOfExt = ext => FILE_TYPES.find(t => EXT[t].includes(String(ext).toLowerCase().replace(/^\./, ''))) || '';

/* ── 步骤约定：内置插件 ── cost 是一句话组装时的偏好，越小越优先 */
const STEPS = [
  { ref: 'yt-dlp:download-audio', label: 'Download audio', in: ['url'], out: 'audio', cost: 1 },
  { ref: 'yt-dlp:download-video', label: 'Download video', in: ['url'], out: 'video', cost: 1.2 },
  { ref: 'yt-dlp:download-subs', label: 'Download subtitles', in: ['url'], out: 'srt', cost: 3 },
  { ref: 'singlefile:clip-url', label: 'Save page offline', in: ['url'], out: 'html', cost: 1.5 },
  { ref: 'whisper-cpp:transcribe-zh', label: 'Transcribe (Chinese)', in: ['audio', 'video'], out: 'text', cost: 1 },
  { ref: 'whisper-cpp:transcribe-auto', label: 'Transcribe (any language)', in: ['audio', 'video'], out: 'text', cost: 1.1 },
  { ref: 'whisper-cpp:transcribe-srt', label: 'Make subtitles', in: ['audio', 'video'], out: 'srt', cost: 1 },
  { ref: 'host:tidy', label: 'Tidy into notes', in: ['text'], out: 'markdown', cost: 1, host: true },
  { ref: 'host:ai-notes', label: 'AI notes', in: ['text'], out: 'markdown', cost: 1.2, host: true, ai: true },
  { ref: 'pandoc:md-to-docx', label: 'Convert to Word', in: ['markdown', 'text'], out: 'docx', cost: 1, extra: { text: 2 } },
  { ref: 'pandoc:md-to-html', label: 'Convert to web page', in: ['markdown', 'text'], out: 'html', cost: 1, extra: { text: 2 } },
  { ref: 'pandoc:md-to-epub', label: 'Convert to e-book', in: ['markdown', 'text'], out: 'epub', cost: 1, extra: { text: 2 } },
  { ref: 'pandoc:docx-to-md', label: 'Convert to Markdown', in: ['docx'], out: 'markdown', cost: 1 },
  { ref: 'dev-panel:git-pull', label: 'Pull latest', in: ['project'], out: 'project', cost: 1, dev: 'pull' },
  { ref: 'dev-panel:install-deps', label: 'Install dependencies', in: ['project'], out: 'project', cost: 1, dev: 'install' },
  { ref: 'dev-panel:run-tests', label: 'Run tests', in: ['project'], out: 'project', cost: 1, dev: 'test' },
  { ref: 'dev-panel:git-commit', label: 'Commit changes', in: ['project'], out: 'project', cost: 1, dev: 'commit' },
  { ref: 'dev-panel:git-push', label: 'Push', in: ['project'], out: 'project', cost: 1, dev: 'push' }
];
const DEV_ORDER = ['pull', 'install', 'test', 'commit', 'push'];

/** 现在能用的全部步骤：内置的（插件装了才算）+ 第三方插件清单里声明了 accepts/produces 的动作 */
function catalog(workspaces, find) {
  const out = STEPS.filter(s => s.host || find(s.ref.split(':')[0], s.ref)).map(s => ({ ...s }));
  const known = new Set(out.map(s => s.ref));
  for (const w of workspaces || []) (w.actions || []).forEach((a, i) => {
    const ref = w.id + ':' + (a.id || i + '-' + (a.title || 'action'));
    if (known.has(ref) || a.available === false || a.web || !Array.isArray(a.accepts) || !a.produces) return;
    const ins = [...new Set(a.accepts.map(typeOfExt).filter(Boolean))], outType = typeOfExt(a.produces);
    if (!ins.length || !outType) return;
    out.push({ ref, label: String(a.title || 'Action').slice(0, 40), in: ins, out: outType, cost: 1.5, plugin: w.name });
  });
  return out;
}

/* ── 模板 ── 演示用的 4 条，第一次打开时放进“我的流水线” */
const TEMPLATES = [
  { id: 'tpl-lecture', icon: '🎓', name: 'Online lecture → Word notes', desc: 'Paste a video link; get tidy Word notes',
    steps: ['yt-dlp:download-audio', 'whisper-cpp:transcribe-zh', 'host:ai-notes', 'pandoc:md-to-docx'] },
  { id: 'tpl-meeting', icon: '🎙', name: 'Recording → meeting minutes', desc: 'Feed a recording; get minutes in Word',
    steps: ['whisper-cpp:transcribe-zh', 'host:ai-notes', 'pandoc:md-to-docx'] },
  { id: 'tpl-subs', icon: '💬', name: 'Foreign video → subtitles', desc: 'Download a video and make subtitles in its own language',
    steps: ['yt-dlp:download-video', 'whisper-cpp:transcribe-srt'] },
  { id: 'tpl-ship', icon: '🚀', name: 'Pre-commit check', desc: 'Pull, install, test; commit and push only if tests pass',
    steps: ['dev-panel:git-pull', 'dev-panel:install-deps', 'dev-panel:run-tests', 'dev-panel:git-commit', 'dev-panel:git-push'] }
];

/** 检查一串步骤能不能接上；能接上就返回每一步实际吃进去的类型 */
function check(refs, steps) {
  const byRef = new Map(steps.map(s => [s.ref, s]));
  let cur = null;
  const flow = [];
  refs.forEach((ref, i) => {
    const s = byRef.get(ref);
    if (!s) { flow.push({ ref, missing: true }); cur = null; return; }
    if (cur && !s.in.includes(cur)) throw new Error(`Step ${i + 1} (${s.label}) can't take ${TYPES[cur].toLowerCase()}; it needs ${s.in.map(t => TYPES[t].toLowerCase()).join(' or ')}`);
    flow.push({ ref, takes: cur || s.in[0] });
    cur = s.out;
  });
  return flow;
}

/* ── 一句话组装 ── */
const WORDS = {
  url: /https?:\/\/|www\.|bilibili|b站|哔哩|youtube|youtu\.be|抖音|douyin|tiktok|链接|网址|网课|\blinks?\b|\burl\b|online (course|lecture|class)|lecture video/,
  audio: /录音|音频|播客|语音|podcast|recording|\baudio\b|mp3|voice memo|m4a|\bwav\b/,
  video: /视频|录像|影片|电影|\bvideos?\b|movie|mp4|\bclip\b/,
  text: /逐字稿|文字稿|文字|转写|文本|\btxt\b|transcripts?\b|transcribe|plain text/,
  markdown: /markdown|\bmd\b/,
  docx: /word|docx|文档|笔记|纪要|讲义|\bnotes?\b|minutes|\bdoc\b/,
  srt: /字幕|subtitles?|captions?|\bsrt\b/,
  epub: /epub|电子书|e-?book/,
  html: /网页|html|离线|剪藏|web ?page|offline|\barticle\b|文章/
};
// 左边是“手上有什么”，右边是“想要什么”
const SPLIT = /(转成|转为|转换成|转换为|整理成|整理为|变成|做成|弄成|生成|提取出?|导出为?|输出为?|加上|添加|加个|加|保存成|保存为|存成|翻译成|\binto\b|\bto\b|\bas\b|→|->|=>|\bmake\b|\badd\b|\bgenerate\b|\bget\b)/;
const FOREIGN = /外语|外文|英文|英语|日语|韩语|法语|德语|foreign|english|japanese|korean|french|german|any language|auto(matic)? language/;
const DEV = { pull: /拉取|pull|更新代码|最新/, install: /依赖|install|deps|dependencies/, test: /测试|tests?\b|跑一?下?测/, commit: /提交|commit/, push: /推送|push|上传代码/ };
const DEV_ALL = /自检|提交前|pre-?commit|before (i )?commit|ship|发版|发布前/;

function mentioned(text) {
  const found = [];
  for (const [type, re] of Object.entries(WORDS)) { const m = re.exec(text); if (m) found.push({ type, at: m.index }); }
  return found.sort((a, b) => a.at - b.at).map(x => x.type);
}

/** 在类型图上找代价最小的路（Dijkstra，类型不多，直接扫） */
function route(from, to, steps, bias) {
  const best = new Map([[from, { cost: 0, path: [] }]]), done = new Set();
  for (;;) {
    let cur = null;
    for (const [t, v] of best) if (!done.has(t) && (!cur || v.cost < best.get(cur).cost)) cur = t;
    if (!cur) return null;
    if (cur === to && best.get(cur).path.length) return best.get(cur).path;
    done.add(cur);
    for (const s of steps) {
      if (!s.in.includes(cur) || s.out === 'project' || (s.out === cur)) continue;
      const c = best.get(cur).cost + (bias[s.ref] ?? s.cost) + (s.extra?.[cur] || 0);
      if (!best.has(s.out) || c < best.get(s.out).cost) best.set(s.out, { cost: c, path: [...best.get(cur).path, s.ref] });
    }
  }
}

/**
 * 一句话 → 一串步骤。source：已经有的文件类型（从存储箱里发起时）。
 * 返回 { ok, steps, source, target, name, url, note } 或 { ok:false, why }。
 */
function plan(sentence, steps, source = '', opts = {}) {
  const raw = String(sentence || '').trim().slice(0, 300), text = raw.toLowerCase();
  if (!text) return { ok: false, why: 'Say what you have and what you want, e.g. “turn this video link into Word notes”' };
  const url = (raw.match(/https?:\/\/[^\s"'<>，。】）]+/i) || [''])[0];
  const has = new Set(steps.map(s => s.ref));
  const pick = refs => refs.map(ref => steps.find(s => s.ref === ref));

  // 写代码那一套：拉取 → 装依赖 → 测试 → 提交 → 推送，按固定先后挑出提到的几步
  const media = mentioned(text.replace(url.toLowerCase(), ''));
  const devHits = DEV_ALL.test(text) ? DEV_ORDER : DEV_ORDER.filter(k => DEV[k].test(text));
  if (devHits.length && (!media.length || /代码|项目|仓库|git|code|repo|project/.test(text))) {
    const refs = steps.filter(s => s.dev && devHits.includes(s.dev)).sort((a, b) => DEV_ORDER.indexOf(a.dev) - DEV_ORDER.indexOf(b.dev)).map(s => s.ref);
    if (!refs.length) return { ok: false, why: 'Install the Developer Panel plugin to build code pipelines' };
    return { ok: true, steps: pick(refs), source: 'project', target: 'project', name: refs.length === 5 ? 'Pre-commit check' : pick(refs).map(s => s.label).join(' → '), note: 'Uses the project picked in Developer Panel. Stops if any step fails.' };
  }

  // 存网页：说了网页又说了离线/保存/剪藏，就是链接 → 离线网页
  if (/网页|web ?page|article|文章|页面/.test(text) && /离线|保存|剪藏|存档|offline|clip|archive|save/.test(text) && !/转成|转为|into|to word|markdown/.test(text)) {
    const s = steps.find(x => x.ref === 'singlefile:clip-url');
    if (s) return { ok: true, steps: [s], source: 'url', target: 'html', url, name: 'Link → Web page', note: 'Saves the whole page as one offline HTML file.' };
  }
  // 拆成“有什么 / 要什么”两半；拆不开就按先后：先出现的是有的，最后出现的是要的
  const cut = SPLIT.exec(text);
  const left = cut ? mentioned(text.slice(0, cut.index)) : [], right = cut ? mentioned(text.slice(cut.index + cut[0].length)) : [];
  const all = mentioned(text);
  let from = source || (url || WORDS.url.test(text) ? 'url' : left[0] || (right.length ? '' : all[0]) || '');
  let to = right.filter(t => t !== from).pop() || all.filter(t => t !== from && !left.includes(t)).pop() || '';
  if (from === 'url' && !to && all.includes('video')) to = 'video';
  if (!from && to && all.length > 1) from = all.find(t => t !== to) || '';
  if (!from && to) return { ok: false, why: `What do you start with? Add a link, or say “recording”, “video”, “document”… (want: ${TYPES[to]})` };
  if (!to) return { ok: false, why: `What should it turn into? e.g. Word notes, transcript, subtitles${from ? ' (have: ' + TYPES[from] + ')' : ''}` };
  if (from === to) return { ok: false, why: 'You already have ' + TYPES[to].toLowerCase() };

  // 偏好：说了外语就用自动识别；要字幕时下载视频（字幕要配着视频看）；要“笔记/纪要”就先整理
  const bias = {};
  // 设置了 AI：要“笔记/纪要/要点”时用 AI 整理；没设置就只用离线整理
  if (!opts.ai) bias['host:ai-notes'] = 9;
  else if (/笔记|纪要|要点|总结|摘要|待办|notes?|minutes|summary|summari[sz]e|key points|to-?dos?/.test(text)) bias['host:ai-notes'] = 0.8;
  const foreign = FOREIGN.test(text);
  if (foreign) bias['whisper-cpp:transcribe-zh'] = 3;
  if (to === 'srt') bias['yt-dlp:download-video'] = 0.9;
  if (/逐字稿|transcript|原文|原样|raw/.test(text) && to !== 'text') { bias['host:tidy'] = 2.5; bias['host:ai-notes'] = 3; }
  const path_ = route(from, to, steps, bias);
  if (!path_) {
    const ideal = route(from, to, STEPS, bias) || [];
    const need = ideal.filter(r => !has.has(r)).map(r => r.split(':')[0]);
    return { ok: false, why: `No installed plugins can turn ${TYPES[from].toLowerCase()} into ${TYPES[to].toLowerCase()}` + (need.length ? ` (try installing ${[...new Set(need)].join(' / ')})` : '') };
  }
  const notes = [];
  if (path_.includes('whisper-cpp:transcribe-zh')) notes.push('Transcribes as Chinese; say “foreign” or “English” to detect the language.');
  if (path_.includes('host:tidy')) notes.push('“Tidy into notes” splits the transcript into paragraphs offline.');
  if (path_.includes('host:ai-notes')) notes.push('“AI notes” sends the transcript to your AI service for a summary, key points and to-dos' + (opts.ai ? '.' : '; without AI set up it tidies offline instead.'));
  return { ok: true, steps: pick(path_), source: from, target: to, url, name: `${TYPES[from]} → ${TYPES[to]}`, note: notes.join(' ') };
}

/* ── 内置步骤：把逐字稿整理成分段的 Markdown 笔记（离线，不改原文） ── */
const FILLER = /(嗯+|呃+|啊+(?=[，,。])|那个(?=[，,])|就是说(?=[，,])|然后呢(?=[，,])|\buh+\b|\bum+\b|\byou know,?)/gi;
function tidyText(raw, title) {
  const lines = String(raw).replace(/\r/g, '').split('\n')
    .map(l => l.replace(/^\s*\[[\d:.,\s>-]+\]\s*/, '').replace(FILLER, '').replace(/\s{2,}/g, ' ').replace(/^[，,\s]+/, '').trim())
    .filter(Boolean);
  const sentences = lines.join(/[一-鿿]/.test(lines.join('')) ? '' : ' ')
    .split(/(?<=[。！？!?；;]|\.(?=\s|$))\s*/).map(s => s.trim()).filter(Boolean);
  const paras = [];
  let cur = '';
  for (const s of sentences) {
    cur += (cur && !/[一-鿿]/.test(s[0]) ? ' ' : '') + s;
    if (cur.length >= 160) { paras.push(cur); cur = ''; }
  }
  if (cur) paras.push(cur);
  const words = sentences.join('').length;
  return `# ${title}\n\n> Tidied from a transcript · ${new Date().toLocaleString()} · about ${words} characters\n\n` +
    (paras.length ? paras.map((p, i) => (paras.length > 3 && i % 3 === 0 ? `## Part ${i / 3 + 1}\n\n` : '') + p).join('\n\n') : '_The transcript was empty._') + '\n';
}
function tidy(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const base = path.basename(file, path.extname(file)).replace(/-\d{12,}$/, '');
  const out = path.join(path.dirname(file), base + ' notes.md');
  fs.writeFileSync(out, tidyText(raw, base), 'utf8');
  return out;
}

/* ── AI 整理：摘要、要点、待办、按主题整理的正文 ── ask(prompt) 由调用方提供（会把逐字稿发给用户自己设置的 AI） */
const MAX_TRANSCRIPT = 600000;
const NOTES_SYSTEM = 'You turn raw speech transcripts into clear notes in Markdown. Write everything, headings included, in the language of the transcript. ' +
  'Use only what the transcript says; never invent facts, names or dates. Fix an obvious transcription error only when the meaning is clear.';
function notesPrompt(raw, title) {
  return `File: ${title}\n\n<transcript>\n${raw}\n</transcript>\n\n` +
    'Write Markdown with these parts, in this order:\n' +
    '# A short, specific title\n> One sentence saying what this is about\n' +
    '## Summary — 3 to 5 sentences\n## Key points — bullet list\n' +
    '## To-dos — checkbox list ("- [ ] ..."), with who and when if the transcript says; write one line saying none were mentioned if there are none\n' +
    '## Notes — the content reorganized by topic under ### headings, in full sentences\n' +
    'Return only the Markdown.';
}
async function aiNotes(file, ask) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^\s*\[[\d:.,\s>-]+\]\s*/gm, '').trim();
  if (!raw) throw new Error('The transcript is empty');
  if (raw.length > MAX_TRANSCRIPT) throw new Error(`The transcript is too long for one AI pass (${raw.length} characters)`);
  const base = path.basename(file, path.extname(file)).replace(/-\d{12,}$/, '');
  let md = String(await ask({ system: NOTES_SYSTEM, text: notesPrompt(raw, base) })).trim().replace(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/, '$1');
  if (!/^#\s/m.test(md)) md = '# ' + base + '\n\n' + md;
  const out = path.join(path.dirname(file), base + ' notes.md');
  fs.writeFileSync(out, md + '\n', 'utf8');
  return out;
}

/* ── AI 组装：规则拼不出来时让 AI 从已装的步骤里挑；只是提议，接不上就不用 ── */
const PLAN_SYSTEM = 'You assemble a pipeline for a desktop workbench from a fixed list of steps. Use only refs from the list, in order. ' +
  "Each step's input type must be the previous step's output type. If nothing in the list can do the job, set ok to false and say why in one short sentence.";
const PLAN_SCHEMA = { type: 'object', additionalProperties: false, required: ['ok', 'steps', 'name', 'why'],
  properties: { ok: { type: 'boolean' }, steps: { type: 'array', items: { type: 'string' } }, name: { type: 'string' }, why: { type: 'string' } } };
async function planWithAi(sentence, steps, source, ask) {
  const usable = steps.filter(s => !s.ai || source !== 'project');
  const list = usable.map(s => `${s.ref} | ${s.label} | takes: ${s.in.join(', ')} | makes: ${s.out}`).join('\n');
  const text = `Steps (ref | label | takes | makes):\n${list}\n\n` + (source ? `The user starts with: ${source}\n` : '') +
    `Request: ${String(sentence).slice(0, 300)}\n\nAnswer as JSON: { "ok": true/false, "steps": [refs], "name": "short name, max 40 chars", "why": "one sentence" }`;
  const { parseJson } = require('./ai');
  const r = parseJson(await ask({ system: PLAN_SYSTEM, text, schema: PLAN_SCHEMA, effort: 'low', maxTokens: 2000 }));
  if (!r.ok) return { ok: false, why: 'AI: ' + String(r.why || 'nothing installed can do this').slice(0, 200), by: 'ai' };
  const refs = (Array.isArray(r.steps) ? r.steps : []).map(String);
  const byRef = new Map(usable.map(s => [s.ref, s]));
  if (!refs.length || refs.length > 8 || refs.some(x => !byRef.has(x))) return { ok: false, why: 'The AI suggested steps that are not installed', by: 'ai' };
  try { check(refs, usable); } catch (e) { return { ok: false, why: 'The AI suggestion does not connect: ' + e.message, by: 'ai' }; }
  const first = byRef.get(refs[0]);
  if (source && !first.in.includes(source)) return { ok: false, why: `The AI suggestion can't start from ${TYPES[source].toLowerCase()}`, by: 'ai' };
  const url = (String(sentence).match(/https?:\/\/[^\s"'<>，。】）]+/i) || [''])[0];
  return { ok: true, by: 'ai', steps: refs.map(x => byRef.get(x)), source: source || first.in[0], target: byRef.get(refs.at(-1)).out, url,
    name: String(r.name || '').trim().slice(0, 40) || 'AI pipeline', note: 'Built by AI: ' + String(r.why || '').slice(0, 200) };
}

/* ── 从一步的输出里找它新做出的文件 ── 先认输出里写出的路径，再看提到的文件夹里新出现的文件 */
function productOf(output, since, type) {
  const files = [], dirs = [];
  for (const line of cleanLines(output)) {
    const m = /(?:^|[\s："'“:「])((?:\/|[A-Za-z]:\\).+)$/.exec(line);
    if (!m) continue;
    let p = m[1];
    for (let i = 0; i < 12 && p.length > 3; i++) {
      p = p.replace(/[\s"'”」。，,;；)）]+$/, '');
      let s = null;
      try { s = fs.statSync(p); } catch { /* 后面可能还跟着别的字，去掉一截再试 */ }
      if (s?.isFile()) { if (s.mtimeMs >= since - 1500 || s.ctimeMs >= since - 1500) files.push(p); break; }
      if (s?.isDirectory()) { dirs.push(p); break; }
      const cut = p.search(/\s+\S*$/);
      if (cut < 1) break;
      p = p.slice(0, cut);
    }
  }
  const fit = f => !type || typeOfFile(f) === type;
  const named = files.filter(fit).pop();
  if (named) return named;
  let newest = null;
  for (const d of [...new Set(dirs)]) {
    let names = [];
    try { names = fs.readdirSync(d); } catch { continue; }
    for (const n of names) {
      const f = path.join(d, n);
      if (!fit(f) || /^\.|\.(part|ytdl|tmp)$/i.test(n)) continue;
      try { const s = fs.statSync(f); if (s.isFile() && s.mtimeMs >= since - 1500 && (!newest || s.mtimeMs > newest.t)) newest = { f, t: s.mtimeMs }; } catch { /* 刚被删掉 */ }
    }
  }
  return newest ? newest.f : '';
}

/* ── 存储与运行 ── */
const MAX_ITEMS = 40, MAX_STEPS = 8, MAX_RUNS = 30;
function fail(message) { throw new Error(message); }
const clip = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);

/**
 * file：存放位置；steps()：现在能用的步骤；runStep(step, value, ctx) → Promise<{ ok, product?, error?, stopped? }>，
 * ctx.onStop(fn) 登记“停止”要做的事；changed()：数据变了；notify({ title, body })；ended(run)：一次运行结束（成功、失败或停下）。
 */
function createPipelines({ file, steps, runStep, changed = () => {}, notify = () => {}, ended = () => {} }) {
  let data = { items: [], runs: [], seeded: false };
  try { data = { ...data, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { /* 第一次用 */ }
  const stops = new Map();
  // 上次没跑完就退出了：标成已停止，可以接着跑
  for (const r of data.runs) if (r.status === 'running') { r.status = 'stopped'; for (const s of r.steps) if (s.status === 'run') s.status = 'stopped'; }
  if (!data.seeded) {
    data.items = TEMPLATES.map(t => ({ id: randomUUID(), name: t.name, icon: t.icon, desc: t.desc, steps: [...t.steps], template: t.id })).concat(data.items);
    data.seeded = true;
  }
  function save() {
    try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2)); } catch (e) { console.warn('Failed to save pipelines', e.message); }
    changed();
  }
  save();

  function info(refs) {
    const all = steps(), byRef = new Map(all.map(s => [s.ref, s]));
    let flowError = '';
    try { check(refs, all); } catch (e) { flowError = e.message; }
    const list = refs.map(ref => { const s = byRef.get(ref); return s ? { ref, label: s.label, in: s.in, out: s.out } : { ref, label: ref.split(':')[0] + ' (not installed)', missing: true }; });
    const first = list[0];
    return { steps: list, input: first && !first.missing ? first.in : [], output: list.length && !list.at(-1).missing ? list.at(-1).out : '',
      ready: !flowError && list.length > 0 && !list.some(s => s.missing), why: flowError || (list.find(s => s.missing) ? 'Install the missing plugin first' : '') };
  }
  function normalize(raw) {
    const p = raw && typeof raw === 'object' ? raw : fail('Invalid pipeline');
    const name = clip(p.name, 40) || fail('Give the pipeline a name');
    const refs = (Array.isArray(p.steps) ? p.steps : []).map(r => clip(r, 120)).filter(Boolean);
    if (!refs.length) fail('Add at least one step');
    if (refs.length > MAX_STEPS) fail(`At most ${MAX_STEPS} steps`);
    check(refs, steps());
    return { id: typeof p.id === 'string' && p.id ? p.id : randomUUID(), name, icon: clip(p.icon, 4) || '⛓', desc: clip(p.desc, 80), steps: refs, template: p.template || undefined };
  }
  const byId = id => data.items.find(p => p.id === id) || fail('This pipeline no longer exists');
  const runById = id => data.runs.find(r => r.id === id) || fail('This run no longer exists');

  const copy = r => ({ ...r, input: { ...r.input }, steps: r.steps.map(x => ({ ...x })) });
  const over = run => { try { ended(copy(run)); } catch (e) { console.warn('Pipeline end hook failed', e.message); } };
  async function go(run, from) {
    run.status = 'running';
    run.steps.forEach((s, i) => { if (i >= from) { s.status = 'wait'; s.note = ''; s.product = ''; } });
    save();
    let value = from === 0 ? run.input.value : run.steps[from - 1].product || run.steps[from - 1].value;
    const all = steps();
    for (let i = from; i < run.steps.length; i++) {
      const st = run.steps[i], step = all.find(s => s.ref === st.ref);
      st.status = 'run'; st.at = Date.now(); st.value = value; run.current = i; save();
      let r;
      if (!step) r = { ok: false, error: 'This plugin is not installed' };
      else {
        try { r = await runStep(step, value, { onStop: fn => stops.set(run.id, fn), run }); }
        catch (e) { r = { ok: false, error: e.message }; }
      }
      stops.delete(run.id);
      if (run.status === 'stopped' || r.stopped) { st.status = 'stopped'; run.status = 'stopped'; save(); over(run); return; }
      const product = r.ok && step.out !== 'project' ? r.product || '' : '';
      if (r.ok && step.out !== 'project' && !product) r = { ok: false, error: 'Finished, but the file it made could not be found' };
      if (!r.ok) {
        st.status = 'fail'; st.note = clip(r.error || 'Failed', 200); run.status = 'fail'; run.end = Date.now(); save();
        if (!run.quiet) notify({ title: 'Pipeline stopped: ' + run.name, body: `Step ${i + 1} (${step ? step.label : st.ref}) failed. Fix it, then continue from this step.` });
        over(run);
        return;
      }
      st.status = 'ok'; st.product = product; st.note = clip(r.note || '', 200); value = product || value; save();
    }
    run.status = 'ok'; run.end = Date.now(); run.current = run.steps.length; save();
    const last = run.steps.at(-1).product;
    if (!run.quiet) notify({ title: 'Pipeline finished: ' + run.name, body: last ? path.basename(last) : 'All steps done' });
    over(run);
  }

  return {
    templates: TEMPLATES,
    list() {
      return { items: data.items.map(p => ({ ...p, ...info(p.steps), running: data.runs.some(r => r.pipelineId === p.id && r.status === 'running') })),
        runs: data.runs.map(r => ({ ...r, steps: r.steps.map(s => ({ ...s })) })), steps: steps(), types: TYPES };
    },
    save(raw) {
      const p = normalize(raw), i = data.items.findIndex(x => x.id === p.id);
      if (i >= 0) data.items[i] = p; else { if (data.items.length >= MAX_ITEMS) fail(`At most ${MAX_ITEMS} pipelines`); data.items.push(p); }
      save();
      return p;
    },
    remove(id) { byId(id); data.items = data.items.filter(p => p.id !== id); save(); },
    /** 运行：id 是已存的流水线；或直接给 { name, steps }（一句话组装后先试跑） */
    /** quiet：不发系统通知（自动任务自己会按设置通知） */
    start({ id, name, steps: refs, input, quiet }) {
      const p = id ? byId(id) : { id: '', name: clip(name, 40) || 'Quick pipeline', steps: (refs || []).map(r => clip(r, 120)) };
      const i = info(p.steps);
      if (!i.ready) fail(i.why || 'This pipeline cannot run yet');
      if (p.id && data.runs.some(r => r.pipelineId === p.id && r.status === 'running')) fail('This pipeline is already running');
      const need = i.input;
      const v = input && typeof input === 'object' ? input : { value: input };
      let value = clip(v.value, 2000);
      if (need.includes('url')) { value = (value.match(/https?:\/\/[^\s"'<>，。】）]+/i) || [''])[0]; if (!value) fail('Paste a link that starts with http or https'); }
      else if (need.includes('project')) value = '';
      else {
        if (!value || !path.isAbsolute(value) || !fs.existsSync(value)) fail('Choose a file to start with');
        if (!need.includes(typeOfFile(value))) fail(`This pipeline starts from ${need.map(t => TYPES[t].toLowerCase()).join(' or ')}; ${path.basename(value)} doesn't fit`);
      }
      const run = { id: randomUUID(), pipelineId: p.id, name: p.name, at: Date.now(), status: 'running', quiet: !!quiet, input: { type: need[0], value }, current: 0,
        steps: i.steps.map(s => ({ ref: s.ref, label: s.label, out: s.out, status: 'wait', product: '', note: '' })) };
      data.runs.unshift(run);
      data.runs = data.runs.slice(0, MAX_RUNS);
      go(run, 0);
      return run.id;
    },
    /** 从失败（或停下）的那一步接着跑，前面做好的文件直接用 */
    resume(runId) {
      const run = runById(runId);
      if (run.status === 'running') fail('It is still running');
      const from = run.steps.findIndex(s => s.status !== 'ok');
      if (from < 0) fail('Every step already finished');
      if (from > 0 && !run.steps[from - 1].product && run.steps[from - 1].out !== 'project') fail('The file from the previous step is gone');
      if (from > 0 && run.steps[from - 1].product && !fs.existsSync(run.steps[from - 1].product)) fail('The file from the previous step was moved or deleted');
      go(run, from);
      return run.id;
    },
    stop(runId) {
      const run = runById(runId);
      if (run.status !== 'running') return;
      run.status = 'stopped';
      const s = run.steps[run.current];
      if (s && s.status === 'run') s.status = 'stopped';
      stops.get(runId)?.();
      save();
    },
    /** 某次运行的当前状态（副本） */
    run: id => { const r = data.runs.find(x => x.id === id); return r ? copy(r) : null; },
    clearRuns() { data.runs = data.runs.filter(r => r.status === 'running'); save(); },
    /** 界面要打开/定位的文件必须是某次运行真的做出来的 */
    product(p) {
      if (!data.runs.some(r => r.input.value === p || r.steps.some(s => s.product === p))) fail('Unknown file');
      if (!fs.existsSync(p)) fail('The file was moved or deleted');
      return p;
    },
    /** 能从这个文件开始跑的流水线（存储箱用） */
    forFile(f) {
      const t = typeOfFile(f);
      return t ? data.items.map(p => ({ p, i: info(p.steps) })).filter(x => x.i.ready && x.i.input.includes(t)).map(x => ({ id: x.p.id, name: x.p.name, icon: x.p.icon })) : [];
    },
    plan: (text, source, opts) => plan(text, steps(), source, opts),
    planWithAi: (text, source, ask) => planWithAi(text, steps(), source, ask)
  };
}

module.exports = { createPipelines, plan, planWithAi, aiNotes, notesPrompt, catalog, check, route, tidy, tidyText, productOf, typeOfFile, STEPS, TEMPLATES, TYPES };
