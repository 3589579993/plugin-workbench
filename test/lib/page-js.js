'use strict';
/**
 * 真实 Electron 测试里往页面里跑一段脚本。
 * 偶发失败的根源：测试这一步要点的按钮、菜单项此刻恰好还没画出来（或刚被重画掉），
 * 脚本里 null.click() 一抛错，Electron 只报一句“Script failed to execute”，看不出是哪一步。
 * 这里遇到这种抛错就等一会儿重试（最多约 2 秒）；还不行就把出错的那段脚本一起报出来。
 * 抛错发生在点击之前，所以重试不会点两次。
 */
const sleep = ms => new Promise(r => setTimeout(r, ms));
function pageJs(webContents, { tries = 25, gap = 80 } = {}) {
  const raw = code => webContents.executeJavaScript(code);
  async function js(code) {
    for (let i = 0; ; i++) {
      try { return await raw(code); } catch (e) {
        if (i < tries && /Script failed to execute/.test(e.message)) { await sleep(gap); continue; }
        throw new Error('页面脚本出错（试了 ' + (i + 1) + ' 次）：' + String(code).slice(0, 240) + '\n  ' + e.message);
      }
    }
  }
  js.raw = raw;          // 轮询等待时用：自己会反复试，不需要再重试
  return js;
}
module.exports = { pageJs };
