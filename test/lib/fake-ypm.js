'use strict';
// 假的 YesPlayMusic 本地服务，回复格式照 3.1.1 源码
const http = require('node:http');
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
exports.fakeYpm = () => new Promise(ok => {
  const tracks = [{ title: '晴天 <b>', artist: '周杰伦', album: 'a', duration: 240, source: 'netease', id: '1' }, { title: '第二首歌', artist: '另一位歌手', album: 'b', duration: 200, source: 'netease', id: '2' }];
  const s = { i: 0, playing: true, pos: 12, log: [] };
  const snap = () => ({ playing: s.playing && !s.empty, hasQueue: !s.empty, position: s.pos, duration: s.empty ? 0 : tracks[s.i].duration, track: s.empty ? { title: '', artist: '', id: '' } : tracks[s.i] });
  const text = v => ({ content: [{ type: 'text', text: JSON.stringify(v) }] });
  const srv = http.createServer((q, r) => {
    let b = ''; q.on('data', d => b += d); q.on('end', () => {
      const end = (c, v) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(v)); };
      if (s.auth) return end(401, {});
      if (q.headers.origin) return end(403, {});
      const m = JSON.parse(b), p = m.params, a = p.arguments || {};
      let out;
      if (m.method === 'resources/read') out = { contents: [{ uri: p.uri, text: JSON.stringify(p.uri === 'ypm://queue' ? { tracks: tracks.map((t, i) => ({ ...t, index: i, current: i === s.i })) } : snap()) }] };
      else if (p.name === 'get_now_playing') { out = text(snap()); out.content.push({ type: 'image', mimeType: 'image/png', data: PNG }); }
      else {
        s.log.push(a.action);
        if (a.action === 'play') s.playing = true; else if (a.action === 'pause') s.playing = false; else if (a.action === 'seek') s.pos = a.value;
        else { s.i = a.action === 'play_at' ? a.index : 1 - s.i; s.pos = 0; s.playing = true; }
        out = text(snap());
      }
      end(200, { jsonrpc: '2.0', id: m.id, result: out });
    });
  }).listen(0, '127.0.0.1', () => ok({ port: srv.address().port, s, close: () => new Promise(d => { srv.closeAllConnections(); srv.close(d); }) }));
});
