FROM ghcr.io/astral-sh/uv:0.13.15 AS uv
FROM python:3.12.10-slim-bookworm
WORKDIR /app
COPY --from=uv /uv /usr/local/bin/uv
COPY pyproject.toml uv.lock ./
COPY caisson/ caisson/
RUN uv sync --locked --no-editable --no-dev
ENV PATH="/app/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
USER 65532:65532
ENTRYPOINT ["caisson"]
CMD ["preflight"]
