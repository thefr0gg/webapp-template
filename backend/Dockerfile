# Build context: repo root (needs root pyproject.toml/poetry.lock)
FROM python:3.12-slim AS builder

# Must understand the lock-version in poetry.lock (2.1 needs Poetry >= 2.1)
RUN pip install --no-cache-dir "poetry>=2.1,<3"

WORKDIR /app

COPY pyproject.toml poetry.lock /app/

RUN poetry config virtualenvs.in-project true \
    && poetry install --only main --no-root --no-interaction --no-ansi

FROM python:3.12-slim

WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"

RUN useradd --system --uid 1001 --no-create-home app

COPY --from=builder /app/.venv /app/.venv
COPY backend/backend /app/backend
COPY backend/uvicorn.ini /app/uvicorn.ini

USER app

EXPOSE 8000

HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=5 \
    CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2).status == 200 else 1)"]

CMD ["uvicorn", "backend.api:api", "--host", "0.0.0.0", "--port", "8000", "--no-proxy-headers", "--log-config", "./uvicorn.ini"]
