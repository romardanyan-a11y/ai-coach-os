from __future__ import annotations

import tomllib
from dataclasses import dataclass
from pathlib import Path
from typing import Any


DEFAULT_CONFIG = Path("configs/intel_i5_8gb_cpu.toml")


@dataclass(frozen=True)
class ModelConfig:
    path: Path
    repo_id: str | None
    filename: str | None
    chat_format: str | None


@dataclass(frozen=True)
class RuntimeConfig:
    host: str
    port: int
    n_ctx: int
    n_threads: int
    n_threads_batch: int
    n_batch: int
    n_ubatch: int
    n_gpu_layers: int
    use_mmap: bool
    use_mlock: bool
    offload_kqv: bool
    flash_attn: bool
    kv_cache_type_k: str
    kv_cache_type_v: str
    max_concurrent_requests: int


@dataclass(frozen=True)
class GenerationConfig:
    max_tokens: int
    temperature: float
    top_p: float
    top_k: int
    repeat_penalty: float
    stop: list[str]


@dataclass(frozen=True)
class InferenceConfig:
    root: Path
    path: Path
    model: ModelConfig
    runtime: RuntimeConfig
    generation: GenerationConfig


def _read_table(data: dict[str, Any], key: str) -> dict[str, Any]:
    value = data.get(key)
    if not isinstance(value, dict):
        raise ValueError(f"Missing [{key}] section in inference config.")
    return value


def load_config(config_path: str | Path | None = None) -> InferenceConfig:
    path = Path(config_path or DEFAULT_CONFIG)
    if not path.is_absolute():
        path = Path.cwd() / path
    path = path.resolve()
    root = path.parent.parent

    with path.open("rb") as file:
        data = tomllib.load(file)

    model = _read_table(data, "model")
    runtime = _read_table(data, "runtime")
    generation = _read_table(data, "generation")
    model_path = Path(str(model["path"]))
    if not model_path.is_absolute():
        model_path = root / model_path

    return InferenceConfig(
        root=root,
        path=path,
        model=ModelConfig(
            path=model_path,
            repo_id=model.get("repo_id"),
            filename=model.get("filename"),
            chat_format=model.get("chat_format"),
        ),
        runtime=RuntimeConfig(
            host=str(runtime.get("host", "127.0.0.1")),
            port=int(runtime.get("port", 8091)),
            n_ctx=int(runtime["n_ctx"]),
            n_threads=int(runtime["n_threads"]),
            n_threads_batch=int(runtime["n_threads_batch"]),
            n_batch=int(runtime["n_batch"]),
            n_ubatch=int(runtime["n_ubatch"]),
            n_gpu_layers=int(runtime["n_gpu_layers"]),
            use_mmap=bool(runtime["use_mmap"]),
            use_mlock=bool(runtime["use_mlock"]),
            offload_kqv=bool(runtime["offload_kqv"]),
            flash_attn=bool(runtime["flash_attn"]),
            kv_cache_type_k=str(runtime.get("kv_cache_type_k", "f16")),
            kv_cache_type_v=str(runtime.get("kv_cache_type_v", "f16")),
            max_concurrent_requests=int(runtime.get("max_concurrent_requests", 1)),
        ),
        generation=GenerationConfig(
            max_tokens=int(generation["max_tokens"]),
            temperature=float(generation["temperature"]),
            top_p=float(generation["top_p"]),
            top_k=int(generation["top_k"]),
            repeat_penalty=float(generation["repeat_penalty"]),
            stop=list(generation.get("stop", [])),
        ),
    )


def resolve_ggml_type(name: str):
    import llama_cpp

    constant_name = f"GGML_TYPE_{name.upper()}"
    value = getattr(llama_cpp, constant_name, None)
    if value is None:
        raise ValueError(f"Unsupported GGML/KV cache type: {name}")
    return value


def build_llama_kwargs(config: InferenceConfig, model_override: str | None = None) -> dict[str, Any]:
    model_path = Path(model_override).expanduser() if model_override else config.model.path
    if not model_path.is_absolute():
        model_path = config.root / model_path
    runtime = config.runtime

    return {
        "model_path": str(model_path),
        "chat_format": config.model.chat_format,
        "n_ctx": runtime.n_ctx,
        "n_threads": runtime.n_threads,
        "n_threads_batch": runtime.n_threads_batch,
        "n_batch": runtime.n_batch,
        "n_ubatch": runtime.n_ubatch,
        "n_gpu_layers": runtime.n_gpu_layers,
        "use_mmap": runtime.use_mmap,
        "use_mlock": runtime.use_mlock,
        "offload_kqv": runtime.offload_kqv,
        "flash_attn": runtime.flash_attn,
        "type_k": resolve_ggml_type(runtime.kv_cache_type_k),
        "type_v": resolve_ggml_type(runtime.kv_cache_type_v),
        "verbose": True,
    }

