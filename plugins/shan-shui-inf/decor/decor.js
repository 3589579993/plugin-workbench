// 当工作台背景：画卷铺满高度，并缓缓向右展开；走到头就续画下一段
addEventListener('load', () => {
  const BG = document.getElementById('BG');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fit = () => { document.body.style.zoom = Math.max(1, innerHeight / MEM.windy); };
  fit();
  addEventListener('resize', fit);
  (async () => {
    for (;;) {
      const zoom = Number(document.body.style.zoom) || 1;
      const travel = Math.max(200, MEM.windx - innerWidth / zoom);
      const pan = BG.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-travel}px)` }],
        { duration: travel / 12 * 1000, fill: 'forwards', easing: 'linear' });   // 每秒 12 像素
      await pan.finished;
      BG.style.opacity = 0;
      await wait(1300);
      xcroll(travel / 1.142);
      pan.cancel();
      BG.style.opacity = 1;
    }
  })();
});
