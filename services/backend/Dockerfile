FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

WORKDIR /workspace

COPY packages/intelligence /workspace/packages/intelligence
COPY packages/risk-config /workspace/packages/risk-config
COPY ml/artifacts /workspace/ml/artifacts
COPY services/backend/requirements.txt /workspace/services/backend/requirements.txt

RUN pip install --no-cache-dir --retries 5 --default-timeout=100 -r /workspace/services/backend/requirements.txt \
    && pip install --no-cache-dir --no-deps /workspace/packages/intelligence

COPY services/backend /workspace/services/backend

# Non-root user for container security hygiene
RUN useradd --create-home --shell /bin/sh pauseuser
USER pauseuser

EXPOSE 8000
CMD ["sh", "-c", "exec python -m uvicorn app.main:app --app-dir /workspace/services/backend --host 0.0.0.0 --port ${PORT:-8000}"]
