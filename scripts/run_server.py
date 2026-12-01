"""Launch the inference service locally (outside Docker).

    .venv\Scripts\python.exe scripts\run_server.py

HOST / PORT override the bind address (default 127.0.0.1:8000); LOG_FORMAT=text
gives human-readable logs instead of JSON lines.
"""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import uvicorn

if __name__ == "__main__":
    uvicorn.run(
        "inference.main:app",
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "8000")),
        access_log=False,  # inference/core/log.py writes its own access line (with request id)
    )
