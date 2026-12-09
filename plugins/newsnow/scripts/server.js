'use strict';
const http = require('node:http');
const https = require('node:https');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18400;
const URL = `http://127.0.0.1:${PORT}`;

function fetchText(url, timeout = 8000) {
  return new Promise((resolve) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, { headers: { 'User-Agent': 'NewsNow-Workbench/1.0' }, timeout }, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve(res.statusCode === 200 ? d : ''));
    });
    req.on('error', () => resolve(''));
    req.on('timeout', () => { req.destroy(); resolve(''); });
  });
}

async function fetchHN() {
  try {
    const ids = JSON.parse(await fetchText('https://hacker-news.firebaseio.com/v0/topstories.json') || '[]').slice(0, 12);
    const items = await Promise.all(ids.map(async id => {
      const j = JSON.parse(await fetchText(`https://hacker-news.firebaseio.com/v0/item/${id}.json`) || '{}');
      return j.title ? { title: j.title, url: j.url || `https://news.ycombinator.com/item?id=${id}`, extra: `${j.score || 0} pts` } : null;
    }));
    return items.filter(Boolean);
  } catch (_) { return []; }
}

async function fetchV2EX() {
  try {
    const arr = JSON.parse(await fetchText('https://www.v2ex.com/api/topics/hot.json') || '[]');
    return arr.slice(0, 12).map(x => ({ title: x.title, url: x.url, extra: `${x.replies || 0} Response` }));
  } catch (_) { return []; }
}

async function fetchRss(url) {
  const xml = await fetchText(url);
  if (!xml) return [];
  const items = [];
  for (const m of xml.matchAll(/<(?:item|entry)[\s\S]*?<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>[\s\S]*?(?:<link[^>]*href="([^"]+)"|<link[^>]*>([^<]+)<\/link>)[\s\S]*?<\/(?:item|entry)>/gi)) {
    items.push({ title: m[1].replace(/<[^>]+>/g, '').trim(), url: (m[2] || m[3] || '').trim(), extra: '' });
    if (items.length >= 12) break;
  }
  return items;
}

const HTML = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>Newsnow Local Real-time HotList</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;background:#f7f7f9;color:#18181b;padding:18px}
  header{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}
  h1{font-size:18px} button{border:1px solid #d4d4d8;background:#fff;border-radius:999px;padding:6px 14px;cursor:pointer;font-size:12.5px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px}
  .card{background:#fff;border:1px solid #e4e4e7;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:8px}
  .card h2{font-size:14.5px;border-bottom:1px solid #f1f1f4;padding-bottom:8px;display:flex;justify-content:space-between}
  .item{display:flex;gap:8px;font-size:13px;line-height:1.45;text-decoration:none;color:#27272a}
  .item:hover{color:#2563eb} .idx{color:#a1a1aa;font-family:monospace;min-width:18px} .ex{margin-left:auto;color:#71717a;font-size:11px;white-space:nowrap}
</style></head><body>
<header><h1>NewsNow Local Real-time HotList</h1><button onclick="load()">Xing, refresh the hot list.</button></header>
<div class="grid" id="grid">Loading...</div>
<script>
Async action load() {document.getElementById('grid').innerHTML= 'Reading the latest heat list...'; const r=await feed('/api/feeds'); const data=await r.json(); document.getElementById('grid').innerHTML=data.sources.map(s><div class="card"><h2><span>'+s.name+'</span><span style="font-size:11px;color:#71717a">'+s.items. Length+'</span></h2>' +
    (s.items.length ? s.items.map((it,i)=>'<a class="item" href="'+it.url+'" target="_blank"><span class="idx">'+(i+1)+'</span><span>'+it.title+'</span><span class="ex">'+(it.extra||'')+'</span></a>').join('') : '<div style="color:#a1a1aa;font-size:12px">Can not get message: %s %s</div>') +
    '</div>'
  ).join('');
}
load();
</script></body></html>`;

function ping() {
  return new Promise((resolve) => {
    const req = http.get(URL, { timeout: 1500 }, (res) => { res.resume(); resolve(res.statusCode >= 200 && res.statusCode < 500); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'start';
  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('Opened in browser:' + URL);
    return;
  }
  if (await ping()) {
    console.log('[OK] Newsnow local hot list is running:' + URL);
    return;
  }

  let cache = null;
  let cacheAt = 0;

  const server = http.createServer(async (req, res) => {
    if (req.url === '/api/feeds') {
      if (!cache || Date.now() - cacheAt > 60000) {
        const [v2ex, hn, sspai, ryf] = await Promise.all([
          fetchV2EX(),
          fetchHN(),
          fetchRss('https://sspai.com/feed'),
          fetchRss('https://www.ruanyifeng.com/blog/atom.xml')
        ]);
        cache = {
          sources: [
            { name: 'V2EX Hot', items: v2ex },
            { name: '🧡 Hacker News', items: hn },
            { name: 'A minority.', items: sspai },
            { name: 'The web log of Nguyen Io.', items: ryf }
          ]
        };
        cacheAt = Date.now();
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(cache));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(HTML);
  });

  await new Promise((resolve, reject) => { server.on('error', reject); server.listen(PORT, '127.0.0.1', resolve); });
  console.log('[OK] Newsnow local hot list service ready:' + URL);
  console.log('Hint: Use click on the \"  e inline to open the local polymer panel\" or \"  e inline to open the Newsnow full hot list\".');

  const quit = () => { server.close(); process.exit(process.exitCode || 0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();
  await new Promise(() => {});
});
