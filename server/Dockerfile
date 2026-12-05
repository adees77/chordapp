# Chord analysis worker: yt-dlp + engine (CREMA chords, Beat This! beats), CPU only.
#   docker build -t chord-worker server/
#   docker run --rm --env-file server/.env chord-worker
FROM python:3.12-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg ca-certificates curl unzip \
 && rm -rf /var/lib/apt/lists/*

# yt-dlp needs a JavaScript runtime for YouTube.
RUN curl -fsSL https://deno.land/install.sh | DENO_INSTALL=/usr/local sh -s -- -y --no-modify-path \
 && deno --version

RUN pip install --no-cache-dir uv
# uv-managed Pythons (3.10 for CREMA) must live outside /root: the worker user runs them.
ENV UV_PYTHON_INSTALL_DIR=/opt/uv-python
WORKDIR /srv

# Main env: engine + beats + worker. CPU-only PyTorch keeps the image small.
COPY requirements.txt requirements-beats.txt requirements-worker.txt ./
RUN uv venv /opt/venv \
 && uv pip install --python /opt/venv/bin/python --no-cache --index-strategy unsafe-best-match \
      --extra-index-url https://download.pytorch.org/whl/cpu \
      -r requirements.txt -r requirements-beats.txt -r requirements-worker.txt

# CREMA needs Python 3.10 and an old TensorFlow: its own env, called as a subprocess.
COPY requirements-crema.txt ./
RUN uv venv --python 3.10 /opt/venv-crema \
 && uv pip install --python /opt/venv-crema/bin/python --no-cache -r requirements-crema.txt

ENV PATH=/opt/venv/bin:$PATH \
    CREMA_PYTHON=/opt/venv-crema/bin/python \
    TORCH_HOME=/opt/torch \
    PYTHONUNBUFFERED=1

# Bake the Beat This! checkpoint into the image (otherwise fetched on the first job).
RUN python -c "from beat_this.inference import Audio2Beats; Audio2Beats(checkpoint_path='final0', device='cpu', dbn=False)"

COPY engine ./engine
COPY worker ./worker

RUN useradd --create-home worker
USER worker

CMD ["python", "-m", "worker"]
