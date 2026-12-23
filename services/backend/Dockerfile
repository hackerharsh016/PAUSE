FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /workspace

COPY packages/intelligence /workspace/packages/intelligence
COPY services/backend/requirements.txt /workspace/services/backend/requirements.txt

RUN pip install --no-cache-dir -r /workspace/services/backend/requirements.txt \
    && pip install --no-cache-dir --no-deps /workspace/packages/intelligence

COPY services/backend /workspace/services/backend

# Non-root user for local test container hygiene
RUN useradd --create-home --shell /bin/sh pauseuser
USER pauseuser

EXPOSE 8000
CMD ["python", "-m", "uvicorn", "app.main:app", "--app-dir", "/workspace/services/backend", "--host", "0.0.0.0", "--port", "8000"]
