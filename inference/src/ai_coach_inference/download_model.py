from __future__ import annotations

import argparse

from huggingface_hub import hf_hub_download
from rich.console import Console

from .config import load_config

console = Console()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Download the configured GGUF model.")
    parser.add_argument("--config", default="configs/intel_i5_8gb_cpu.toml")
    parser.add_argument("--repo-id", default=None)
    parser.add_argument("--filename", default=None)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    config = load_config(args.config)
    repo_id = args.repo_id or config.model.repo_id
    filename = args.filename or config.model.filename

    if not repo_id or not filename:
        raise SystemExit("repo_id and filename are required.")

    config.model.path.parent.mkdir(parents=True, exist_ok=True)
    console.print(f"[bold]Downloading[/bold] {repo_id}/{filename}")
    downloaded = hf_hub_download(
        repo_id=repo_id,
        filename=filename,
        local_dir=config.model.path.parent,
        local_dir_use_symlinks=False,
    )
    console.print(f"Saved to {downloaded}")


if __name__ == "__main__":
    main()

