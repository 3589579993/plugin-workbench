// 当工作台浮层：雪花颜色跟随深浅色，浅色界面上白雪看不见
addEventListener('wb-decor', ev => {
  const color = ev.detail.theme === 'dark' ? '#e0f2fe' : '#4a8fd0';
  if (color === flakeColor && sf) return;
  flakeColor = color;
  document.getElementById('rCount').value = 60;
  rebuild();
});
