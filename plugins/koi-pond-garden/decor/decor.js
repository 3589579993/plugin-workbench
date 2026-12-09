// 当工作台背景：去掉电影黑边，画面铺满
addEventListener('load', () => { try { P.letterbox = false; } catch (_) { /* 上游改名时保持原样 */ } });
