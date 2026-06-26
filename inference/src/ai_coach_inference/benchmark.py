from __future__ import annotations

import argparse
import time
from pathlib import Path

from llama_cpp import Llama
from rich.console import Console
from rich.table import Table

from .config import build_llama_kwargs, load_config

console = Console()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Benchmark local GGUF inference.")
    parser.add_argument("--config", default="configs/intel_i5_8gb_cpu.toml")
    parser.add_argument("--model", default=None, help="Override GGUF model path.")
    parser.add_argument("--tokens", type=int, default=128)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    config = load_config(args.config)
    model_path = Path(args.model).expanduser() if args.model else config.model.path

    if not model_path.exists():
        raise SystemExit(
            f"Model not found: {model_path}\n"
            "Run `uv run ai-coach-download-model` or pass --model /path/to/model.gguf."
        )

    llm = Llama(**build_llama_kwargs(config, args.model))
    prompt = (
        "Ты помощник тренера. Составь тренировку для клиента среднего уровня: "
        "жим лёжа, тяга, ноги. Дай 5 коротких пунктов."
    )
    started = time.perf_counter()
    result = llm.create_completion(
        prompt,
        max_tokens=args.tokens,
        temperature=config.generation.temperature,
        top_p=config.generation.top_p,
        top_k=config.generation.top_k,
        repeat_penalty=config.generation.repeat_penalty,
    )
    elapsed = time.perf_counter() - started
    usage = result.get("usage", {})
    completion_tokens = int(usage.get("completion_tokens", args.tokens))

    table = Table(title="AI Coach local inference benchmark")
    table.add_column("Metric")
    table.add_column("Value", justify="right")
    table.add_row("Model", model_path.name)
    table.add_row("Elapsed", f"{elapsed:.2f}s")
    table.add_row("Completion tokens", str(completion_tokens))
    table.add_row("Generation tok/s", f"{completion_tokens / elapsed:.2f}")
    table.add_row("n_ctx", str(config.runtime.n_ctx))
    table.add_row("n_batch / n_ubatch", f"{config.runtime.n_batch} / {config.runtime.n_ubatch}")
    table.add_row("n_threads", str(config.runtime.n_threads))
    table.add_row("n_gpu_layers", str(config.runtime.n_gpu_layers))
    console.print(table)


if __name__ == "__main__":
    main()

