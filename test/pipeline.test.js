'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const P = require('../lib/pipeline');
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pipe-'));
const all = P.catalog([], () => true);
const labels = r => r.ok ? r.steps.map(s => s.ref) : r.why;

test('一句话组装：常见说法（中英文）拼出对的步骤', () => {
  const cases = [
    ['把这节网课整理成 Word 笔记', ['yt-dlp:download-audio', 'whisper-cpp:transcribe-zh', 'host:tidy', 'pandoc:md-to-docx']],
    ['turn this video link into Word notes', ['yt-dlp:download-audio', 'whisper-cpp:transcribe-zh', 'host:tidy', 'pandoc:md-to-docx']],
    ['把会议录音做成纪要', ['whisper-cpp:transcribe-zh', 'host:tidy', 'pandoc:md-to-docx']],
    ['给这个外语视频链接加字幕', ['yt-dlp:download-video', 'whisper-cpp:transcribe-srt']],
    ['把英文播客转成 Word', ['whisper-cpp:transcribe-auto', 'host:tidy', 'pandoc:md-to-docx']],
    ['把录音转成文字', ['whisper-cpp:transcribe-zh']],
    ['把这个网页离线保存', ['singlefile:clip-url']],
    ['提交前自检', ['dev-panel:git-pull', 'dev-panel:install-deps', 'dev-panel:run-tests', 'dev-panel:git-commit', 'dev-panel:git-push']],
    ['跑一下测试然后提交推送', ['dev-panel:run-tests', 'dev-panel:git-commit', 'dev-panel:git-push']]
  ];
  for (const [s, want] of cases) assert.deepEqual(labels(P.plan(s, all)), want, s);
  const r = P.plan('https://www.bilibili.com/video/BV1x 转成逐字稿', all);
  assert.equal(r.url, 'https://www.bilibili.com/video/BV1x');
  assert.deepEqual(labels(P.plan('做成 Word', all, 'audio')), ['whisper-cpp:transcribe-zh', 'host:tidy', 'pandoc:md-to-docx'], '从存储箱里的录音出发');
});

test('一句话组装：说不清或装不了时给出能看懂的原因', () => {
  assert.match(P.plan('', all).why, /what you have/);
  assert.match(P.plan('整理成笔记', all).why, /start with/);
  assert.match(P.plan('把录音', all).why, /turn into/);
  const noWhisper = all.filter(s => !s.ref.startsWith('whisper-cpp:'));
  assert.match(P.plan('把会议录音做成纪要', noWhisper).why, /whisper-cpp/);
  assert.match(P.plan('提交前自检', all.filter(s => !s.dev)).why, /Developer Panel/);
});

test('步骤约定：只装了的插件才算；第三方插件靠 accepts/produces 接进来', () => {
  const some = P.catalog([], (w) => w === 'pandoc');
  assert.ok(some.every(s => s.ref.startsWith('pandoc:') || s.host));
  const third = P.catalog([{ id: 'ocr', name: 'OCR', actions: [{ id: 'pdf-text', title: 'PDF to text', accepts: ['.mp4'], produces: 'txt' }, { id: 'x', title: 'No type' }] }], () => false);
  const s = third.find(x => x.ref === 'ocr:pdf-text');
  assert.deepEqual([s.in, s.out], [['video'], 'text']);
  assert.ok(!third.some(x => x.ref === 'ocr:x'));
  assert.throws(() => P.check(['whisper-cpp:transcribe-zh', 'yt-dlp:download-audio'], all), /can't take transcript/);
});

test('整理：去掉时间戳和口头禅，分段，写在逐字稿旁边', () => {
  const d = dir(), f = path.join(d, 'talk-1733800000000.txt');
  fs.writeFileSync(f, '[00:00:00.000 --> 00:00:05.000] 嗯，大家好，今天讲软件工程。\n那个，第一部分是需求分析。');
  const out = P.tidy(f);
  assert.equal(path.basename(out), 'talk notes.md');
  const md = fs.readFileSync(out, 'utf8');
  assert.match(md, /^# talk/);
  assert.match(md, /大家好，今天讲软件工程。第一部分是需求分析。/);
  assert.doesNotMatch(md, /00:00|嗯|那个/);
});

test('找产物：认输出里的路径，按类型挑；没写文件名就看提到的文件夹里新出现的', () => {
  const d = dir(), since = Date.now();
  const mp3 = path.join(d, 'a b.mp3'), txt = path.join(d, 'x.txt');
  fs.writeFileSync(mp3, '1'); fs.writeFileSync(txt, '2');
  assert.equal(P.productOf(`源文件：${txt}\n[ExtractAudio] Destination: ${mp3}\n`, since, 'audio'), mp3);
  assert.equal(P.productOf(`✓ 音频下载完成，保存至：${d}\n`, since, 'audio'), mp3);
  assert.equal(P.productOf(`Enter a file:${txt}\n`, since + 60e3, 'text'), '', '运行前就有的文件不算');
});

test('运行：上一步的产物交给下一步；失败停下，从那一步接着跑', async () => {
  const d = dir(), src = path.join(d, 'meeting.mp3');
  fs.writeFileSync(src, 'x');
  let failOnce = true;
  const seen = [], notes = [];
  const runStep = async (step, value) => {
    seen.push([step.ref, path.basename(value)]);
    if (step.ref === 'host:ai-notes' && failOnce) { failOnce = false; return { ok: false, error: 'disk full' }; }
    const out = path.join(d, step.ref.split(':')[1] + '.' + { text: 'txt', markdown: 'md', docx: 'docx' }[step.out]);
    fs.writeFileSync(out, 'y');
    return { ok: true, product: out };
  };
  const pipes = P.createPipelines({ file: path.join(d, 'p.json'), steps: () => all, runStep, notify: n => notes.push(n.title) });
  const meeting = pipes.list().items.find(p => p.template === 'tpl-meeting');
  assert.equal(pipes.list().items.length, 4, '第一次打开放进 4 条模板');
  assert.deepEqual(meeting.input, ['audio', 'video']);
  assert.throws(() => pipes.start({ id: meeting.id, input: path.join(d, 'nope.mp3') }), /Choose a file/);
  const id = pipes.start({ id: meeting.id, input: src });
  await new Promise(r => setTimeout(r, 30));
  let run = pipes.list().runs.find(r => r.id === id);
  assert.equal(run.status, 'fail');
  assert.deepEqual(run.steps.map(s => s.status), ['ok', 'fail', 'wait']);
  assert.match(notes[0], /stopped/);
  pipes.resume(id);
  await new Promise(r => setTimeout(r, 30));
  run = pipes.list().runs.find(r => r.id === id);
  assert.equal(run.status, 'ok');
  assert.deepEqual(seen.map(x => x.join(' ')), ['whisper-cpp:transcribe-zh meeting.mp3', 'host:ai-notes transcribe-zh.txt', 'host:ai-notes transcribe-zh.txt', 'pandoc:md-to-docx ai-notes.md'], '接着跑时直接用上一步做好的文件');
  assert.equal(pipes.product(run.steps[2].product), run.steps[2].product);
  assert.throws(() => pipes.product('/etc/passwd'), /Unknown/);
  // 存下来，重新打开还在；模板不会再塞一次
  const again = P.createPipelines({ file: path.join(d, 'p.json'), steps: () => all, runStep });
  assert.equal(again.list().items.length, 4);
  assert.equal(again.list().runs[0].status, 'ok');
});

test('运行：链接要像链接；停止；不能接上的步骤存不进去；存储箱只列能吃这个文件的', async () => {
  const d = dir();
  let stopped = false;
  const runStep = (step, value, ctx) => new Promise(resolve => ctx.onStop(() => { stopped = true; resolve({ ok: false, stopped: true }); }));
  const pipes = P.createPipelines({ file: path.join(d, 'p.json'), steps: () => all, runStep });
  const lecture = pipes.list().items.find(p => p.template === 'tpl-lecture');
  assert.throws(() => pipes.start({ id: lecture.id, input: 'not a link' }), /http/);
  const id = pipes.start({ id: lecture.id, input: '看这个 https://b23.tv/abc 不错' });
  assert.equal(pipes.list().runs[0].input.value, 'https://b23.tv/abc');
  assert.throws(() => pipes.start({ id: lecture.id, input: 'https://b23.tv/abc' }), /already running/);
  pipes.stop(id);
  await new Promise(r => setTimeout(r, 10));
  assert.ok(stopped);
  assert.equal(pipes.list().runs[0].status, 'stopped');
  assert.throws(() => pipes.save({ name: 'bad', steps: ['host:tidy', 'yt-dlp:download-audio'] }), /can't take/);
  const saved = pipes.save({ name: 'Notes to book', steps: ['host:tidy', 'pandoc:md-to-epub'] });
  assert.equal(pipes.list().items.at(-1).id, saved.id);
  const f = path.join(d, 'a.txt'); fs.writeFileSync(f, 'x');
  assert.deepEqual(pipes.forFile(f).map(p => p.name), ['Notes to book']);
  assert.deepEqual(pipes.forFile(path.join(d, 'b.m4a')).map(p => p.name), ['Recording → meeting minutes']);
  pipes.remove(saved.id);
  assert.equal(pipes.list().items.length, 4);
});
