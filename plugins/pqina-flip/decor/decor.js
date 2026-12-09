// 当工作台挂件：双击在 时钟 → 番茄钟 → 跨年倒计时 之间切换
addEventListener('wb-decor', ev => {
  document.body.classList.toggle('light', ev.detail.theme === 'light');
  if (ev.detail.event !== 'cycle') return;
  const modes = ['clock', 'pomodoro', 'newyear'];
  setMode(modes[(modes.indexOf(mode) + 1) % modes.length]);
});
