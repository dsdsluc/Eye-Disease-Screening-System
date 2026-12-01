# Fundas inference service (FastAPI + PyTorch, NVIDIA GPU).
#
#   docker compose build inference
#   docker compose up -d inference        # see docker-compose.yml
#
# Model weights (models/, ~11GB) are NOT baked in: mount them read-only at
# /app/models. Weights the libraries download on first use (CLIP via
# Hugging Face, the optic-disc locator from Zenodo) go to /cache -- mount a
# volume there so they're fetched once, not on every container start.
FROM python:3.10-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HOME=/cache/huggingface \
    TORCH_HOME=/cache/torch \
    FIT_CACHE_DIR=/cache/fundus_image_toolbox \
    XDG_CACHE_HOME=/cache \
    LOG_FORMAT=json

# libGL/glib: runtime deps of opencv-python (pulled in by fundus-image-toolbox).
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Torch first, from the CUDA 12.8 index (Blackwell / sm_120 support, same
# build as the dev .venv). Its own layer: ~3GB, rarely changes.
RUN pip install torch==2.9.1 torchvision==0.24.1 --index-url https://download.pytorch.org/whl/cu128

COPY requirements.txt docker/constraints.txt ./
RUN pip install -r requirements.txt -c constraints.txt

COPY config ./config
COPY inference ./inference

RUN useradd --uid 10001 --create-home fundas \
    && mkdir -p /cache /app/models \
    && chown -R fundas:fundas /cache
USER fundas

EXPOSE 8000

# Liveness only (the process answers HTTP). Readiness -- all engines loaded,
# ~60-90s after start -- is GET /ready; it stays 503 if an engine failed,
# which shouldn't make Docker treat the process as dead.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4).status == 200 else 1)"

# One worker: every worker would load its own copy of all models into VRAM.
# Concurrency is handled in-process (INFERENCE_MAX_CONCURRENCY).
CMD ["uvicorn", "inference.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--no-access-log"]
