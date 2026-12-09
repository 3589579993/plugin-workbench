// 当工作台浮层：任务成功时放一次礼花
addEventListener('wb-decor', ev => { if (ev.detail.event === 'task-success') fireRealistic(); });
