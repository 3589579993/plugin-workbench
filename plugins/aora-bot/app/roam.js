// 让一个元素能在窗口底部待着、被拖走、甩出去再落回来（工作台接入用）
function petBody(el, hit, box, on) {
  const b = { x: innerWidth * 0.55, y: 0, vx: 0, vy: 0, held: false };
  const floor = () => innerHeight - box.h + box.foot;
  const minX = () => -box.side, maxX = () => innerWidth - box.w + box.side;
  let grab = null, trail = [], last = performance.now();
  b.y = floor(); b.minX = minX; b.maxX = maxX;
  b.grounded = () => !b.held && b.y >= floor() - 1;
  hit.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); hit.setPointerCapture(e.pointerId);
    grab = { dx: e.clientX - b.x, dy: e.clientY - b.y, sx: e.clientX, sy: e.clientY, moved: false }; trail = [];
  });
  hit.addEventListener('pointermove', e => {
    if (!grab) return;
    if (!grab.moved && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 5) { grab.moved = b.held = true; on.grab(); }
    if (!grab.moved) return;
    b.x = e.clientX - grab.dx; b.y = e.clientY - grab.dy;
    trail.push({ t: performance.now(), x: b.x, y: b.y }); if (trail.length > 6) trail.shift();
  });
  const up = e => {
    if (!grab) return;
    const g = grab; grab = null;
    if (!g.moved) { if (e.type === 'pointerup') on.click(); return; }
    b.held = false;
    const a = trail[0], z = trail[trail.length - 1], now = performance.now();
    if (z && now - z.t < 90 && z.t > a.t) { b.vx = (z.x - a.x) / (z.t - a.t) * 1000; b.vy = (z.y - a.y) / (z.t - a.t) * 1000; }
    on.drop();
  };
  hit.addEventListener('pointerup', up); hit.addEventListener('pointercancel', up);
  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    if (!b.held) {
      const f = floor();
      if (b.y < f || b.vy < 0) {
        b.vy += 2600 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < minX() || b.x > maxX()) { on.hit(Math.abs(b.vx)); b.vx *= -0.5; }
        if (b.y >= f) { const s = b.vy; b.y = f; b.vy = s > 500 ? -s * 0.35 : 0; b.vx *= 0.6; if (!b.vy) b.vx = 0; on.hit(s); }
      } else { b.y = f; b.vx = b.vy = 0; }
      b.x = Math.max(minX(), Math.min(maxX(), b.x));
    }
    el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;
    requestAnimationFrame(frame);
  });
  return b;
}
