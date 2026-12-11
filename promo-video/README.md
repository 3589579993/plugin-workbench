# Workbench 产品宣传片（Remotion）

1920×1080 · 30fps · 约 55 秒，无配音，音轨只有背景音乐；画面上有英文标题和英文说明字幕。

风格：明快活泼。标题逐字弹跳入场并带渐变流光和下划线，背景光斑与漂浮粒子随节拍呼吸，点击和完成时有粒子迸发、冲击波、彩带、扫光，镜头全程缓慢推近。

背景音乐是脚本合成的 120 BPM 轻快流行电子（底鼓、拍手、踩镲、律动贝斯、和弦、琶音、钟琴旋律），音量偏低（整体约 −26 dB）。每一幕的时长都让转场中点落在强拍上，转场前有上升音、转场时有冲击音。

## 运行

```bash
npm install          # 首次
npm run studio       # 在浏览器里预览、逐帧调整
npm run render       # 输出 out/workbench-promo.mp4
npm run audio        # 重新合成背景音乐（改了场景时长后要重跑）
```

改场景时长时，保持 `src/theme.ts` 里 `SCENES` 每项「时长 − 16」是 30 的倍数（转场才会卡在节拍上），然后重跑 `npm run audio`。背景音乐音量在 `src/Promo.tsx` 的 `MUSIC`。

## 分镜

| # | 时长 | 画面 | 字幕 | 转场 |
|---|---|---|---|---|
| 1 | 4.5s | 黑场，图标伴随冲击波与粒子迸发弹出，彩色光晕旋转；Workbench 字标逐字弹入、扫光，标语字距收拢 | This is Workbench. The pluggable desktop workbench. | 圆形展开 + 发光圆环（暗→亮） |
| 2 | 6.5s | 命令碎片旋转弹入后汇聚，冲击波中生成 manifest.json；按钮卡片逐个迸发弹出，彩色光点沿连线流动 | One manifest turns scattered scripts and commands into buttons you can click. | 甩镜 |
| 3 | 5.5s | 应用窗口，点击「Run tests」，卡片随节拍发光、进度条推进，完成时迸发 ✨🎉 并扫光 | Click once, and it really runs on your machine, with live output. | 镜头穿越 |
| 4 | 6.5s | 首页卡片从 3D 视角飞入并依次扫光，桌宠和快捷动作随节拍跳动，音乐卡片有跳动的音柱；点击开关，发光圆环扩散切到深色 | Your home screen. To-dos, trending news, music, and quick actions, all at a glance. | 彩色斜条擦除 |
| 5 | 6.5s | 数字 0→75 计数后弹跳迸发，倾斜的插件墙滚动；卡片飞出，点击安装 → 进度 → 已安装，彩带雨 | The plugin store has seventy-five plugins. One click to install, and they're ready to go. | 甩镜（反向） |
| 6 | 7.5s | ⌘ K 键帽按下带冲击波，命令面板打字并扫光；流水线节点依次打勾迸发，文件胶囊拖着光尾流动，最后彩带雨 | Press Command K, say what you need, and a pipeline builds itself, step by step. | 镜头穿越 |
| 7 | 4.5s | 时钟旋转入场、指针快转到 09:00 时冲击波迸发；三个开关依次打开带火花；通知弹出扫光 | Scheduled tasks run right on time, so you don't have to think about it. | 彩色斜条擦除（反向） |
| 8 | 6.5s | 桌面上随节拍蹦跳的毛线小熊，拖入录音文件后冒出 💖✨，弹出菜单，完成时 🎉⭐ | A desk pet keeps you company. Drop a file on it, and a plugin takes care of the rest. | 圆形展开 + 发光圆环（亮→暗） |
| 9 | 6.5s | 等距三层结构展开、扫描光线掠过，光点拖尾逐层穿过，每层通过校验时迸发 | The interface runs in a sandbox, and every command can be audited. Secure by design. | 闪白 |
| 10 | 5.5s | 图标冲击波弹出，插件图标环绕，烟花与彩带，字标扫光，标语「Your tools, one click away.」，淡出黑场 | Workbench. Your tools, one click away. | — |

## 目录

- `src/theme.ts`：尺寸、配色、字体、每幕时长
- `src/components/ui.tsx`：标题、字幕、鼠标、窗口外框、玻璃卡片等
- `src/components/transitions.tsx`：自定义转场（镜头穿越、圆形展开、甩镜、彩色斜条、闪白）
- `src/components/fx.tsx`：动效组件（粒子迸发、彩带、扫光、冲击波、漂浮粒子、节拍同步）
- `src/scenes/`：十个场景
- `scripts/make-audio.mjs`：合成背景音乐（读取 `src/theme.ts` 的场景时长，转场的上升音和冲击音与画面同步）
- `public/pets/`：取自 `renderer/pets` 的桌宠素材
