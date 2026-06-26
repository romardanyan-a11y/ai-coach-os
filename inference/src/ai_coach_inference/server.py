from __future__ import annotations

import argparse
import asyncio
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import uvicorn
from fastapi import FastAPI, HTTPException
from llama_cpp import Llama
from pydantic import BaseModel, Field
from rich.console import Console

from .config import InferenceConfig, build_llama_kwargs, load_config

console = Console()
llm: Llama | None = None
config: InferenceConfig | None = None
request_semaphore: asyncio.Semaphore | None = None


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatCompletionRequest(BaseModel):
    model: str | None = None
    messages: list[ChatMessage]
    max_tokens: int | None = None
    temperature: float | None = None
    top_p: float | None = None
    top_k: int | None = None
    repeat_penalty: float | None = None
    stop: list[str] | str | None = None
    stream: bool = False


class RuntimeState(BaseModel):
    model_path: str
    n_ctx: int
    n_batch: int
    n_ubatch: int
    n_threads: int
    n_threads_batch: int
    n_gpu_layers: int
    offload_kqv: bool
    flash_attn: bool
    kv_cache_type_k: str
    kv_cache_type_v: str
    max_concurrent_requests: int


def create_app(config_path: str, model_override: str | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        global config, llm, request_semaphore
        config = load_config(config_path)
        model_path = Path(model_override).expanduser() if model_override else config.model.path
        if not model_path.exists():
            raise RuntimeError(
                f"Model not found: {model_path}. "
                "Run `uv run ai-coach-download-model` or pass --model."
            )

        console.print(f"[bold]Loading model[/bold] {model_path}")
        llm = Llama(**build_llama_kwargs(config, model_override))
        request_semaphore = asyncio.Semaphore(config.runtime.max_concurrent_requests)
        yield
        llm = None

    app = FastAPI(title="AI Coach Local Inference", lifespan=lifespan)

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok" if llm is not None else "loading"}

    @app.get("/runtime")
    async def runtime_state() -> RuntimeState:
        if config is None:
            raise HTTPException(status_code=503, detail="Runtime is not ready.")
        runtime = config.runtime
        return RuntimeState(
            model_path=str(config.model.path),
            n_ctx=runtime.n_ctx,
            n_batch=runtime.n_batch,
            n_ubatch=runtime.n_ubatch,
            n_threads=runtime.n_threads,
            n_threads_batch=runtime.n_threads_batch,
            n_gpu_layers=runtime.n_gpu_layers,
            offload_kqv=runtime.offload_kqv,
            flash_attn=runtime.flash_attn,
            kv_cache_type_k=runtime.kv_cache_type_k,
            kv_cache_type_v=runtime.kv_cache_type_v,
            max_concurrent_requests=runtime.max_concurrent_requests,
        )

    @app.post("/v1/chat/completions")
    async def chat_completions(request: ChatCompletionRequest) -> dict[str, Any]:
        if request.stream:
            raise HTTPException(status_code=400, detail="Streaming is not enabled in this local profile.")
        if llm is None or config is None or request_semaphore is None:
            raise HTTPException(status_code=503, detail="Runtime is not ready.")

        generation = config.generation
        stop = request.stop
        if isinstance(stop, str):
            stop = [stop]

        async with request_semaphore:
            started = time.time()
            result = await asyncio.to_thread(
                llm.create_chat_completion,
                messages=[message.model_dump() for message in request.messages],
                max_tokens=request.max_tokens or generation.max_tokens,
                temperature=request.temperature
                if request.temperature is not None
                else generation.temperature,
                top_p=request.top_p if request.top_p is not None else generation.top_p,
                top_k=request.top_k if request.top_k is not None else generation.top_k,
                repeat_penalty=request.repeat_penalty
                if request.repeat_penalty is not None
                else generation.repeat_penalty,
                stop=stop or generation.stop or None,
            )

        return {
            "id": f"chatcmpl-{uuid.uuid4().hex}",
            "object": "chat.completion",
            "created": int(started),
            "model": request.model or str(config.model.path.name),
            "choices": result["choices"],
            "usage": result.get("usage"),
        }

    return app


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Serve local OpenAI-like chat completions.")
    parser.add_argument("--config", default="configs/intel_i5_8gb_cpu.toml")
    parser.add_argument("--model", default=None, help="Override GGUF model path.")
    parser.add_argument("--host", default=None)
    parser.add_argument("--port", type=int, default=None)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    loaded = load_config(args.config)
    app = create_app(args.config, args.model)
    uvicorn.run(
        app,
        host=args.host or loaded.runtime.host,
        port=args.port or loaded.runtime.port,
        workers=1,
        loop="asyncio",
    )


if __name__ == "__main__":
    main()

