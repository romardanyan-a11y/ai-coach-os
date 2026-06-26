from __future__ import annotations

import argparse
from pathlib import Path

from llama_cpp import Llama
from rich.console import Console

from .config import build_llama_kwargs, load_config

console = Console()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run one local chat completion.")
    parser.add_argument("--config", default="configs/intel_i5_8gb_cpu.toml")
    parser.add_argument("--model", default=None, help="Override GGUF model path.")
    parser.add_argument(
        "--prompt",
        default="Составь короткую тренировку груди для среднего уровня.",
    )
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

    console.print(f"[bold]Loading[/bold] {model_path}")
    llm = Llama(**build_llama_kwargs(config, args.model))
    result = llm.create_chat_completion(
        messages=[
            {
                "role": "system",
                "content": "Ты помощник тренера. Отвечай кратко и структурно.",
            },
            {"role": "user", "content": args.prompt},
        ],
        max_tokens=config.generation.max_tokens,
        temperature=config.generation.temperature,
        top_p=config.generation.top_p,
        top_k=config.generation.top_k,
        repeat_penalty=config.generation.repeat_penalty,
        stop=config.generation.stop or None,
    )
    console.print(result["choices"][0]["message"]["content"])


if __name__ == "__main__":
    main()

