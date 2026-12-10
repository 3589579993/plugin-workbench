/**
 * 桌宠的样子和神态规则：首页模块和桌面上的桌宠共用这一份。
 * 每只伙伴 5 张图（renderer/pets/<id>/<神态>.webp），叠在一起，换神态只改 data-mood，不会闪。
 *
 * 什么时候是什么神态：
 *   张嘴 eat    —— 有文件拖到它身上（一直张着）、吃文件、喂小鱼干
 *   开心 happy  —— 被点/被摸、任务完成、勾掉待办、升级、每天第一次见面
 *   难过 sad    —— 任务失败、吃不下（文件夹、拿不到的文件）；饿了（饱食 < 25）平时也是这副样子
 *   睡觉 sleep  —— 夜里 23 点到早上 7 点，或者 10 分钟没人理；一碰就醒，醒后 1 分钟内不会再睡
 *   平常 normal —— 其余时候；平常状态下隔一会儿会自己走两步
 * 开心、难过、张嘴这些一下子的神态，过几秒自己回到上面的“底色”。
 */
(function (global) {
  'use strict';
  const KINDS = [
    ['bear', '纽扣小熊'], ['hedgehog', '针线刺猬'], ['corgi', '袜套柯基'], ['spider', '线轴蜘蛛'], ['sheep', '草莓绵羊'],
    ['seal', '蝴蝶结海豹'], ['koala', '口袋考拉'], ['octopus', '花边章鱼'], ['snake', '卷尺小蛇'], ['dormouse', '茶杯睡鼠']
  ].map(([id, name]) => ({ id, name }));
  const MOODS = ['normal', 'happy', 'sleep', 'sad', 'eat'];
  const LAST = { happy: 2600, sad: 3000, eat: 1400 };
  const IDLE_SLEEP = 10 * 60e3, WAKE = 60e3, HUNGRY = 25;
  const kindOf = k => KINDS.some(x => x.id === k) ? k : 'bear';

  function html(kind) {
    const k = kindOf(kind);
    return `<span class="pa">${MOODS.map(m => `<img class="m-${m}" src="pets/${k}/${m}.webp" alt="" draggable="false">`).join('')}</span>`;
  }

  /**
   * 管一只桌宠的神态和走动。el 是外层元素或返回它的函数（会被设上 data-mood、.walk、.left）。
   * opts.food() 当前饱食；opts.walk(dir) 去走一段，返回走完的 Promise（不给就不走）；opts.idleSleep 是否“久不理就睡”
   */
  function mind(el, opts = {}) {
    let until = 0, hold = '', flash = '', awakeTill = 0, last = Date.now(), walking = false, timer = 0, nextWalk = Date.now() + rand(8e3, 20e3);
    const E = typeof el === 'function' ? el : () => el;
    const hour = () => new Date().getHours();
    function base() {
      const now = Date.now(), night = hour() >= 23 || hour() < 7;
      if (now > awakeTill && (night || (opts.idleSleep && now - last > IDLE_SLEEP))) return 'sleep';
      return (opts.food ? opts.food() : 100) < HUNGRY ? 'sad' : 'normal';
    }
    function now() { return hold || (Date.now() < until ? flash : '') || base(); }
    function paint() { const m = now(), e = E(); if (e && e.dataset.mood !== m) e.dataset.mood = m; return m; }
    function poke() { last = Date.now(); awakeTill = last + WAKE; }
    function tick() {
      const m = paint();
      if (!walking && opts.walk && (!opts.canWalk || opts.canWalk()) && m === 'normal' && Date.now() > nextWalk && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        walking = true;
        const dir = Math.random() < 0.5 ? -1 : 1, e = E();
        if (!e) { walking = false; return; }
        e.classList.toggle('left', dir < 0);
        e.classList.add('walk');
        Promise.resolve(opts.walk(dir)).catch(() => {}).finally(() => { walking = false; E()?.classList.remove('walk'); nextWalk = Date.now() + rand(15e3, 45e3); });
      }
    }
    timer = setInterval(tick, 1000);
    paint();
    return {
      /** 一下子的神态，过几秒回去 */
      show(m, ms = LAST[m] || 2500) { poke(); flash = m; until = Date.now() + ms; paint(); setTimeout(paint, ms + 20); },
      /** 一直保持（比如文件悬在头上时张着嘴），传空字符串放开 */
      hold(m) { poke(); hold = m || ''; paint(); },
      poke() { poke(); paint(); },
      walking: () => walking,
      mood: now,
      stop() { clearInterval(timer); }
    };
  }
  const rand = (a, b) => a + Math.random() * (b - a);

  global.PetArt = { KINDS, MOODS, kindOf, html, mind, nameOf: k => KINDS.find(x => x.id === kindOf(k)).name };
})(window);
