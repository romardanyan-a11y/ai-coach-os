# AI Coach OS Local Inference

This runtime is tuned for the current machine:

- MacBook Pro `MacBookPro16,3`
- Intel Core i5, 4 cores / 8 threads
- 8 GB RAM
- Intel Iris Plus Graphics 645, Metal supported, small dynamic VRAM

## Engine Choice

Use `llama.cpp` through `llama-cpp-python` with GGUF models.

Why:

- `vLLM` and `exllama` are CUDA-first and do not fit this Mac.
- `MLX` is for Apple Silicon, not this Intel Mac.
- `llama.cpp` supports CPU, Metal, mmap loading, quantized GGUF models, batching, GPU layer offload, and KV-cache controls.

## Recommended Model Class

Start with a small instruct GGUF:

- best default: `Qwen2.5-1.5B-Instruct` `Q4_K_M`
- upper practical range: 3B `Q4_K_M`, slower
- avoid 7B+ on this 8 GB Intel Mac unless you accept very slow generation and tight memory

## Setup

```bash
cd inference
```

Use the project scripts from the repository root:

```bash
./inference/scripts/bootstrap_cpu.sh
```

Optional experimental Metal build:

```bash
./inference/scripts/install_metal_experimental.sh
```

## Download Baseline Model

```bash
cd inference
../$HOME/Library/Python/3.12/bin/uv run ai-coach-download-model
```

If `uv` is on your shell path:

```bash
cd inference
uv run ai-coach-download-model
```

You can also place your own `.gguf` file in `inference/models/` and pass it:

```bash
cd inference
uv run ai-coach-serve --model models/your-model.gguf
```

## Run Server

```bash
cd inference
uv run ai-coach-serve
```

Server endpoint:

```text
POST http://127.0.0.1:8091/v1/chat/completions
```

## CPU Profile

Config: `configs/intel_i5_8gb_cpu.toml`

- `n_threads = 4`
- `n_threads_batch = 4`
- `n_ctx = 2048`
- `n_batch = 128`
- `n_ubatch = 64`
- `n_gpu_layers = 0`
- `offload_kqv = false`
- KV cache: `f16`
- concurrency: `1`

This keeps RAM pressure predictable and avoids iGPU stalls.

## Metal Experimental Profile

Config: `configs/intel_i5_8gb_metal_experimental.toml`

- `n_gpu_layers = 4`
- `offload_kqv = true`

Use only after the CPU profile is stable. If the machine swaps, UI lags, or tokens/sec drops, go back to CPU.

## Benchmark

```bash
cd inference
uv run ai-coach-bench
uv run ai-coach-bench --config configs/intel_i5_8gb_metal_experimental.toml
```

The benchmark prints prompt tokens/sec and generation tokens/sec.
