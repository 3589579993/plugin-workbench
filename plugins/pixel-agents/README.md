# 👾 Pixel Agents 像素工位（内置开箱即用包）

基于开源项目 [pixel-agents-hq/pixel-agents](https://github.com/pixel-agents-hq/pixel-agents) v1.6.0 打包，已内置完整像素风前端与本地 Fastify 服务，直接复用工作台内置 Node 运行。

## 使用方法
1. 点击「▶ 启动 Pixel Agents 服务」；
2. 看到 `[OK] Pixel Agents 像素办公室已就绪` 后，点击「🌐 内嵌打开像素办公室」即可在工作台内观看像素小人实时工位状态。

## 连接哪些 AI 工具

启动后自动连接 **Codex、Antigravity、DeepSeek Harness、Grok Bot**，不连 Claude Code。

- 由 `scripts/bridge.js` 只读各工具写在本机的记录，不改它们的设置，也不需要登录或 API Key。
- 发给办公室的只有工具名、项目文件夹名、动作类别，不含对话内容。
- 办公室服务使用插件自己的主目录（`WB_DATA_DIR/home`），看不到 `~/.claude`，也不会往里装钩子。
- Codex、Antigravity 能看到具体动作；DeepSeek 的记录是压缩的，Grok Bot 在云端干活，这两个只能看出忙或闲。
- 30 分钟没动静的小人会离开；工具开着但没对话时留一个空闲小人。
