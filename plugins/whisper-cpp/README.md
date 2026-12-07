# 🎙️ Whisper.cpp 离线转写（内置开箱即用包）

基于开源项目 [ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp) v1.7.2 本地编译（已启用 Apple Silicon Metal GPU 与 Accelerate 加速），内置 `ggml-tiny-q5_1.bin` 多语言离线模型。

## 使用方法
1. 首次使用可直接点「🧪 试跑内置示例音频」验证离线转写速度与效果；
2. 点击「🎙️ 音频转中文逐字稿」或「📝 生成时间轴字幕 (.srt)」选择本机音频（支持 wav / m4a / mp3 / aac 等）；
3. 输出文件自动保存在工作台数据目录，点「📂 打开转写结果目录」即可查看。

## 换成更准确的模型
1. 从 [whisper.cpp 官方模型页](https://huggingface.co/ggerganov/whisper.cpp/tree/main) 下载一个 `ggml-….bin`（不要选文件名带 `.en` 的，那些只支持英文）；
2. 点「🧠 更换语音模型」，选中下载好的文件，检查通过后自动生效；
3. 想换回来点「↩️ 恢复内置模型」。模型存在工作台数据目录，重装插件不会丢。
