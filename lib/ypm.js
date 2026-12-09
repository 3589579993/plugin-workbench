'use strict';
/**
 * 连接本机的 YesPlayMusic（3.1 起自带的本地 MCP 服务，要用户在它的 设置 → MCP 里打开）。
 * 只访问 127.0.0.1，只做固定的几种操作：看在放什么、看播放列表、播放控制。
 */
const ACTIONS = new Set(['play', 'pause', 'toggle', 'next', 'prev', 'seek']);
const num = v => Number.isFinite(v) && v > 0 ? v : 0;
const str = v => typeof v === 'string' ? v.slice(0, 300) : '';

function createYpm({ port = 18888, fetch = globalThis.fetch, timeout = 2500 } = {}) {
  let seq = 0, art = { key: '', url: '' }, artBusy = '';

  async function rpc(method, params, ms = timeout) {
    const r = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++seq, method, params }), signal: AbortSignal.timeout(ms)
    });
    if (r.status === 401) throw Object.assign(new Error('YesPlayMusic has token verification on'), { auth: true });
    if (!r.ok) throw new Error('YesPlayMusic is not responding (' + r.status + '）');
    const j = await r.json();
    if (j.error) throw new Error(str(j.error.message) || 'YesPlayMusic returned an error');
    return j.result || {};
  }
  async function tool(name, args, ms) {
    const r = await rpc('tools/call', { name, arguments: args }, ms);
    const content = Array.isArray(r.content) ? r.content : [];
    let data = {};
    try { data = JSON.parse(content.find(c => c.type === 'text').text); } catch (_) { /* 不是 JSON 就当没有 */ }
    if (r.isError) throw new Error(str(data.error) || 'YesPlayMusic could not complete this');
    return { data, image: content.find(c => c.type === 'image') };
  }
  const keyOf = t => t ? [t.source, t.id, t.title, t.artist].join('|') : '';

  /** 封面另外慢慢取，不耽误显示歌名；每首歌只取一次 */
  function loadArt(key) {
    if (art.key === key || artBusy === key) return;
    artBusy = key;
    tool('get_now_playing', { includeArtwork: true }, 5000).then(({ data, image }) => {
      if (keyOf(data.track) !== key) return;                 // 取的时候已经换歌了
      const ok = image && /^image\/(jpeg|png|webp)$/.test(image.mimeType) && /^[A-Za-z0-9+/=]+$/.test(image.data || '');
      art = { key, url: ok ? `data:${image.mimeType};base64,${image.data}` : '' };
    }).catch(() => {}).finally(() => { if (artBusy === key) artBusy = ''; });
  }
  /** have：界面已经有封面的那首歌，免得每次都传一遍图 */
  function pack(d, have) {
    const t = d.track || {}, key = keyOf(d.track), has = !!d.hasQueue && !!str(t.title);
    if (has) loadArt(key);
    return {
      on: true, has, key, playing: !!d.playing, position: num(d.position), duration: num(d.duration), title: str(t.title), artist: str(t.artist),
      ...(art.key === key && have !== key ? { cover: art.url } : {})
    };
  }
  const read = async uri => JSON.parse((await rpc('resources/read', { uri })).contents[0].text);

  return {
    /** 没开、没连上都不算出错，返回 on:false */
    async state(have) {
      try { return pack(await read('ypm://now-playing'), have); } catch (e) { return { on: false, auth: !!e.auth }; }
    },
    async control({ action, value } = {}) {
      if (!ACTIONS.has(action)) throw new Error('Unsupported operation');
      if (action === 'seek' && !(Number.isFinite(value) && value >= 0)) throw new Error('Invalid play position');
      try { await tool('control_playback', action === 'seek' ? { action, value } : { action }); } catch (e) { throw friendly(e); }
    },
    async queue() {
      try {
        const d = await read('ypm://queue');
        return (Array.isArray(d.tracks) ? d.tracks : []).slice(0, 300).map((t, i) => ({ index: Number.isInteger(t.index) ? t.index : i, title: str(t.title), artist: str(t.artist), current: !!t.current }));
      } catch (e) { throw friendly(e); }
    },
    async playAt(index) {
      if (!Number.isInteger(index) || index < 0) throw new Error('No such song');
      try { await tool('manage_queue', { action: 'play_at', index }); } catch (e) { throw friendly(e); }
    }
  };
  function friendly(e) { return e.name === 'TimeoutError' || /fetch failed|ERR_|ECONN/.test(e.message) ? new Error('Cannot reach YesPlayMusic; make sure it is running') : e; }
}
module.exports = { createYpm };
