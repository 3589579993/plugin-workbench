# Splugin · Workbench 内置 AI

Splugin 使用阿里 Qwen 的 [Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B) 作为基座，基座许可证为 Apache-2.0。模型把中文插件需求转成检索词和必选条件。Workbench 用这些词查商城和 GitHub。Windows 安装包尚未包含模型。

## 插件发现、安装与改写

在已准备模型权重和训练环境的开发机上运行 Workbench 后，从侧栏「插件商店」下方打开 **Splugin**。首次发送会加载本地 Qwen3-4B 和已训练的 LoRA。商城候选可直接打开详情。GitHub 候选会显示许可证，点击「检查适配」查看固定提交、适配方式和文件数量，确认后点击「下载安装」。

- 输入「找一个 Word 转 PDF 插件」时，可以从 GitHub 找到 MIT 许可的 AlJohri/docx2pdf。在 Windows 上安装后，点击工作区里的转换动作，依次选择 DOCX 和 PDF 保存位置，由本机 Microsoft Word 导出 PDF。在 Splugin 里说「Word 转 PDF 默认保存到桌面」可以改变保存窗口的初始位置。安装包保留上游转换源码和许可证，转换调用 Workbench 自带的 Word 适配脚本。此前安装的原版适配器也可直接使用保存窗口。
- 对具有相应许可和可直接打开的静态入口的项目，Workbench 保留源文件与许可，并添加工作区清单。需要构建、后端服务或系统依赖的项目要有相应适配方式才会提供安装。
- 打开已安装插件，输入「把这个插件的主题改成粉色」等指令。插件已开放主题或其他设置时，Splugin 生成字段改动，Workbench 保存插件专属配置，用户可预览和恢复默认值。
- 输入「给图片工坊加一个按日期命名导出文件的选项」等需求时，Splugin 先识别目标插件和所需行为。代码编辑在插件的本地副本上进行，生成变更后由 Workbench 展示差异和测试结果，用户确认后启用自定义版本，并可恢复原版本。

当前 LoRA 题库和测试覆盖 `search` 与 `clarify`。主题配置和源码改写可以直接复用现有 Qwen3-4B 的能力，无需先加训练题或重训。Workbench 为改写提供独立入口，向模型提供选中的插件文件和改动目标，再负责预览、校验、应用和撤销。搜索继续使用现有 LoRA，改写可以直接调用同一基座。

## 题库

| 文件 | 数量 | 用途 |
| --- | ---: | --- |
| [train.jsonl](data/train.jsonl) | 80 | 更新 LoRA 参数 |
| [validation.jsonl](data/validation.jsonl) | 20 | 训练期间查看验证集损失 |
| [test.jsonl](data/test.jsonl) | 20 | 训练完成后评估 |

题目覆盖图片、文件、开发工具、文档、音视频、表格数据和桌面工具。每条都有一段模拟的中文需求、场景标识及标准答案。三组按不同任务划分，共有 108 条可直接检索、12 条需要澄清。“最好”“更好”等可选偏好不写入必选条件。检索词和条件可有同义表达。

输入示例是「帮我找个工具批量把一堆 PNG 转成 JPG，原图别动。」

```json
{
  "action": "search",
  "keywords": ["batch PNG to JPG converter", "bulk image converter"],
  "must_have": ["PNG 转 JPG", "批量处理", "保留原图"],
  "question": null
}
```

## 下载和校验

以下命令从仓库根目录运行，使用已安装的 `uv` 和 Python 3.12。先建独立环境，再安装 Windows x64 的 CUDA 12.8 PyTorch 和训练依赖。

```powershell
Set-Location ai/plugin-intent
uv venv --allow-existing --python 3.12 .venv
$workbenchPython = '.\.venv\Scripts\python.exe'
uv pip install --python $workbenchPython torch==2.7.1 --index-url https://download.pytorch.org/whl/cu128
uv pip install --python $workbenchPython -r requirements.txt
& $workbenchPython -c "import torch; assert torch.cuda.is_available(); print(torch.__version__, torch.cuda.get_device_name(0))"
& $workbenchPython workbench_ai.py download --tokenizer-only
& $workbenchPython workbench_ai.py validate --tokenize
& $workbenchPython workbench_ai.py download
```

训练基座权重约 8 GB，保存在 `models/qwen3-4b/`。下载会复用已有文件。脚本固定了基座提交。虚拟环境、权重和运行产物均由 Git 忽略。每次重新打开 PowerShell 后，需要进入此目录并重新设置 `$workbenchPython`。

## 微调和推理

为 8 GB 显存配置了 NF4 量化、LoRA、梯度检查点和单样本批次。完成一个优化步的冒烟训练后，先确认有适配器产物，再运行完整训练。若显存不足，可退出其他占用显卡的程序后重试。

```powershell
& $workbenchPython workbench_ai.py train --smoke
& $workbenchPython workbench_ai.py train
& $workbenchPython workbench_ai.py infer '找个能离线生成网址二维码并导出 SVG 的插件。'
& $workbenchPython workbench_ai.py infer '找个能离线生成网址二维码并导出 SVG 的插件。' --adapter runs/qwen3-4b-lora
& $workbenchPython workbench_ai.py evaluate --adapter runs/qwen3-4b-lora
```

两次 `infer` 分别使用相同的 4 位基座和加载 LoRA 的版本。`evaluate` 用 `test.jsonl` 对比两者，将逐题答案、符合输出约定的 JSON 数量和动作正确数写入 `runs/qwen3-4b-test.json`。可通过 `--output` 指定另一个报告文件。核对必选条件时，语义相同的表述可计为正确。兼容插件命中率需要另备固定候选目录和正确插件标注。

已有 [Ollama](https://ollama.com/download/windows) 时，也可以用下面的命令单独试运行约 2.5 GB 的推理模型。Ollama 需要在本机启动。

```powershell
ollama pull qwen3:4b
python workbench_ai.py ollama '帮我找个工具批量把 PNG 转成 JPG，原图别动。'
```
