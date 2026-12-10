import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parent
MODEL_NAME = "Splugin"
MODEL_ID = "Qwen/Qwen3-4B"
MODEL_REVISION = "1cfa9a7208912126459214e8b04321603b3df60c"
MODEL_PATH = ROOT / "models" / "qwen3-4b"
OLLAMA_MODEL = "qwen3:4b"
SPLIT_SIZES = {"train": 80, "validation": 20, "test": 20}
SYSTEM_PROMPT = (
    "You help users find Workbench plugins. Return a JSON object with action, keywords, must_have, and question. "
    "For a clear request, use search with short keywords and explicit requirements. Set question to null. "
    "Keep formats, numbers, limits, and exclusions. Treat optional preferences as optional. "
    "If information is missing or requirements conflict, use clarify with empty arrays and one specific question. "
    "Write every string value in English. Do not name repositories or perform actions."
)
OUTPUT_SCHEMA = {
    "type": "object",
    "required": ["action", "keywords", "must_have", "question"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ["search", "clarify"]},
        "keywords": {"type": "array", "items": {"type": "string"}},
        "must_have": {"type": "array", "items": {"type": "string"}},
        "question": {"type": ["string", "null"]},
    },
}


def nonempty_string(value):
    return isinstance(value, str) and bool(value.strip())


def validate_output(output):
    if not isinstance(output, dict) or set(output) != set(OUTPUT_SCHEMA["required"]):
        raise ValueError("Expected exactly action, keywords, must_have and question")
    for field in ("keywords", "must_have"):
        values = output[field]
        if not isinstance(values, list) or not all(map(nonempty_string, values)):
            raise ValueError(f"{field} must be an array of nonempty strings")
        if len(set(values)) != len(values):
            raise ValueError(f"{field} contains duplicates")
    if output["action"] == "search" and output["keywords"] and output["question"] is None:
        return output
    if (
        output["action"] == "clarify"
        and not output["keywords"]
        and not output["must_have"]
        and nonempty_string(output["question"])
    ):
        return output
    raise ValueError("Invalid field combination for action")


def load_splits():
    splits = {}
    seen = {field: set() for field in ("id", "scenario", "input")}
    for split, size in SPLIT_SIZES.items():
        path = ROOT / "data" / f"{split}.jsonl"
        rows = []
        for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            try:
                row = json.loads(line)
                if not isinstance(row, dict) or set(row) != {"id", "scenario", "input", "output"}:
                    raise ValueError("Invalid sample fields")
                if row["id"] != f"{split}-{line_number:03d}":
                    raise ValueError("Invalid sample ID")
                for field, previous in seen.items():
                    value = row[field]
                    if not nonempty_string(value) or value.strip() in previous:
                        raise ValueError(f"Empty or duplicate {field}")
                    previous.add(value.strip())
                validate_output(row["output"])
            except ValueError as error:
                raise ValueError(f"{path.name}:{line_number}: {error}") from error
            rows.append(row)
        if len(rows) != size:
            raise ValueError(f"{path.name}: expected {size} rows, found {len(rows)}")
        splits[split] = rows
    return splits


def messages(text):
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": text},
    ]


def prompt_tokens(tokenizer, text):
    return tokenizer.apply_chat_template(
        messages(text), tokenize=True, add_generation_prompt=True, enable_thinking=False
    )


def encode_sample(tokenizer, row, max_length):
    prompt = prompt_tokens(tokenizer, row["input"])
    answer = json.dumps(row["output"], ensure_ascii=False, separators=(",", ":"))
    completion = tokenizer.encode(answer, add_special_tokens=False) + [tokenizer.eos_token_id]
    if len(prompt) + len(completion) > max_length:
        raise ValueError(f"{row['id']} exceeds the {max_length}-token limit")
    return {
        "input_ids": prompt + completion,
        "attention_mask": [1] * (len(prompt) + len(completion)),
        "labels": [-100] * len(prompt) + completion,
    }


def download(tokenizer_only):
    from huggingface_hub import snapshot_download

    patterns = ["*.json", "*.txt", "LICENSE", "README.md"]
    if not tokenizer_only:
        patterns.append("*.safetensors")
    print(snapshot_download(
        MODEL_ID, revision=MODEL_REVISION, local_dir=MODEL_PATH, allow_patterns=patterns
    ))


def ollama_predict(text):
    request = Request(
        "http://127.0.0.1:11434/api/chat",
        data=json.dumps({
            "model": OLLAMA_MODEL,
            "messages": messages(text),
            "format": OUTPUT_SCHEMA,
            "think": False,
            "stream": False,
            "options": {"temperature": 0, "num_ctx": 1024, "num_predict": 256},
        }).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(request, timeout=120) as response:
        return validate_output(json.loads(json.load(response)["message"]["content"]))


def load_tokenizer():
    from transformers import AutoTokenizer

    return AutoTokenizer.from_pretrained(MODEL_PATH, local_files_only=True)


def load_quantized_model():
    import torch
    from transformers import AutoModelForCausalLM, BitsAndBytesConfig

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA PyTorch is required. See the environment setup in README.md.")
    if not any(MODEL_PATH.glob("*.safetensors")):
        raise RuntimeError("Model weights are missing. Run workbench_ai.py download.")
    dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    model = AutoModelForCausalLM.from_pretrained(
        MODEL_PATH,
        local_files_only=True,
        use_safetensors=True,
        device_map={"": 0},
        dtype=dtype,
        quantization_config=BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_use_double_quant=True,
            bnb_4bit_compute_dtype=dtype,
        ),
    )
    return model, dtype


def train(output_dir, smoke, max_length):
    import torch
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
    from transformers import DataCollatorForSeq2Seq, Trainer, TrainingArguments, set_seed

    if output_dir.exists() and any(output_dir.iterdir()):
        raise ValueError(f"Choose a new output directory: {output_dir}")
    splits = load_splits()
    tokenizer = load_tokenizer()
    train_rows = splits["train"][:2] if smoke else splits["train"]
    val_rows = splits["validation"][:2] if smoke else splits["validation"]
    train_data = [encode_sample(tokenizer, row, max_length) for row in train_rows]
    val_data = [encode_sample(tokenizer, row, max_length) for row in val_rows]
    set_seed(42)
    model, dtype = load_quantized_model()
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(
        model, gradient_checkpointing_kwargs={"use_reentrant": False}
    )
    model = get_peft_model(model, LoraConfig(
        r=8, lora_alpha=16, lora_dropout=0.05, task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
    ))
    model.print_trainable_parameters()
    trainer = Trainer(
        model=model,
        train_dataset=train_data,
        eval_dataset=val_data,
        data_collator=DataCollatorForSeq2Seq(tokenizer, pad_to_multiple_of=8),
        processing_class=tokenizer,
        args=TrainingArguments(
            output_dir=str(output_dir),
            max_steps=1 if smoke else -1,
            num_train_epochs=3,
            per_device_train_batch_size=1,
            per_device_eval_batch_size=1,
            gradient_accumulation_steps=1 if smoke else 4,
            learning_rate=2e-4,
            warmup_ratio=0.0 if smoke else 0.05,
            bf16=dtype == torch.bfloat16,
            fp16=dtype == torch.float16,
            logging_steps=1 if smoke else 5,
            eval_strategy="epoch",
            save_strategy="no",
            prediction_loss_only=True,
            report_to="none",
            seed=42,
            label_names=["labels"],
        ),
    )
    trainer.train()
    trainer.save_model(str(output_dir))
    trainer.save_state()
    metadata = {"name": MODEL_NAME, "model_id": MODEL_ID, "revision": MODEL_REVISION}
    (output_dir / "base-model.json").write_text(
        json.dumps(metadata) + "\n", encoding="utf-8"
    )


def load_adapter(model, adapter):
    from peft import PeftModel

    base = json.loads((adapter / "base-model.json").read_text(encoding="utf-8"))
    if (base.get("model_id"), base.get("revision")) != (MODEL_ID, MODEL_REVISION):
        raise ValueError("The adapter targets a different base model")
    return PeftModel.from_pretrained(model, adapter)


def generate_answer(model, tokenizer, text):
    import torch

    inputs = torch.tensor([prompt_tokens(tokenizer, text)], device=model.device)
    with torch.inference_mode():
        tokens = model.generate(
            inputs,
            attention_mask=torch.ones_like(inputs),
            max_new_tokens=256,
            do_sample=False,
            temperature=None,
            top_p=None,
            top_k=None,
        )
    return tokenizer.decode(tokens[0, inputs.shape[-1]:], skip_special_tokens=True).strip()


def hf_predict(text, adapter):
    tokenizer = load_tokenizer()
    model, _ = load_quantized_model()
    if adapter:
        model = load_adapter(model, adapter)
    model.eval()
    return parse_prediction(generate_answer(model, tokenizer, text))


def parse_prediction(raw):
    output = json.loads(raw)
    if isinstance(output, dict):
        for field in ("keywords", "must_have"):
            if nonempty_string(output.get(field)):
                output[field] = [output[field].strip()]
    return validate_output(output)


def serve(adapter):
    tokenizer = load_tokenizer()
    model, _ = load_quantized_model()
    model = load_adapter(model, adapter)
    model.eval()
    for line in sys.stdin:
        try:
            request = json.loads(line)
            text = request["text"]
            if request["context"]:
                previous = "\n".join(request["context"])
                text = (
                    f"先前的对话：\n{previous}\n用户的最新消息：{text}\n"
                    "最新消息是独立需求时只分析新需求，是补充时结合前面的相关内容。"
                )
            output = parse_prediction(generate_answer(model, tokenizer, text))
            result = {"ok": True, "output": output}
        except (ValueError, KeyError, TypeError) as error:
            print(f"Splugin: {error}", file=sys.stderr, flush=True)
            result = {"ok": False, "error": "模型没有返回有效的插件需求，请换一种说法后重试。"}
        print(json.dumps({"type": "reply", "result": result}, ensure_ascii=False), flush=True)


def evaluate(adapter, output_path):
    if output_path.exists():
        raise ValueError(f"Choose a new evaluation output file: {output_path}")
    rows = load_splits()["test"]
    tokenizer = load_tokenizer()
    model, _ = load_quantized_model()
    model.eval()
    results = {row["id"]: {"input": row["input"], "reference": row["output"]} for row in rows}
    metrics = {}
    for name in ("base", "lora"):
        if name == "lora":
            model = load_adapter(model, adapter)
            model.eval()
        counts = {"samples": len(rows), "valid_json_contract": 0, "correct_action": 0}
        print(f"Evaluating {name} on {len(rows)} test samples", flush=True)
        for row in rows:
            answer = generate_answer(model, tokenizer, row["input"])
            try:
                prediction = json.loads(answer)
                if isinstance(prediction, dict) and prediction.get("action") == row["output"]["action"]:
                    counts["correct_action"] += 1
                validate_output(prediction)
            except ValueError as error:
                results[row["id"]][name] = {"raw_answer": answer, "error": str(error)}
            else:
                counts["valid_json_contract"] += 1
                results[row["id"]][name] = prediction
        metrics[name] = counts
        print(f"{name}: {counts}", flush=True)
    report = {
        "model_name": MODEL_NAME,
        "model_id": MODEL_ID,
        "revision": MODEL_REVISION,
        "adapter": adapter.name,
        "split": "test",
        "metrics": metrics,
        "samples": results,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("x", encoding="utf-8") as output:
        json.dump(report, output, ensure_ascii=False, indent=2)
        output.write("\n")


def main():
    parser = argparse.ArgumentParser(description=f"Train and evaluate {MODEL_NAME} for Workbench")
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("validate")
    check.add_argument("--tokenize", action="store_true")
    fetch = commands.add_parser("download")
    fetch.add_argument("--tokenizer-only", action="store_true")
    training = commands.add_parser("train")
    training.add_argument("--smoke", action="store_true")
    training.add_argument("--output", type=Path)
    training.add_argument("--max-length", type=int, default=512)
    commands.add_parser("ollama").add_argument("text")
    inference = commands.add_parser("infer")
    inference.add_argument("text")
    inference.add_argument("--adapter", type=Path)
    service = commands.add_parser("serve")
    service.add_argument("--adapter", type=Path, required=True)
    evaluation = commands.add_parser("evaluate")
    evaluation.add_argument("--adapter", type=Path, required=True)
    evaluation.add_argument("--output", type=Path, default=ROOT / "runs" / "qwen3-4b-test.json")
    args = parser.parse_args()

    if args.command == "validate":
        splits = load_splits()
        for name, rows in splits.items():
            print(f"{name}: {len(rows)} ({dict(Counter(row['output']['action'] for row in rows))})")
        if args.tokenize:
            tokenizer = load_tokenizer()
            longest = max(
                len(encode_sample(tokenizer, row, 512)["input_ids"])
                for rows in splits.values() for row in rows
            )
            print(f"Longest prompt and answer: {longest}/512 tokens")
    elif args.command == "download":
        download(args.tokenizer_only)
    elif args.command == "train":
        output = args.output or ROOT / "runs" / ("smoke" if args.smoke else "qwen3-4b-lora")
        train(output.resolve(), args.smoke, args.max_length)
    elif args.command == "evaluate":
        evaluate(args.adapter, args.output)
    elif args.command == "serve":
        serve(args.adapter)
    else:
        result = ollama_predict(args.text) if args.command == "ollama" else hf_predict(args.text, args.adapter)
        print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
