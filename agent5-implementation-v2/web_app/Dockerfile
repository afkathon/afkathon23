# Build context: web_app/ (docker build -t interview-prep-app ./web_app)
FROM node:20-alpine AS frontend-build
WORKDIR /build/frontend
COPY frontend/package*.json ./
# Prefer reproducible install if Agent 4 has committed the lockfile.
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY frontend/index.html frontend/*config* ./
COPY frontend/src/ ./src/
COPY frontend/public/ ./public/
RUN npm run build

FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8080
WORKDIR /app/backend
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir uvicorn
COPY backend/app/ /app/backend/app/
COPY --from=frontend-build /build/frontend/dist/ /app/frontend/dist/
# Static path contract: /app/frontend/dist relative to backend/app/main.py.
RUN groupadd --system appuser && useradd --system --gid appuser --no-create-home appuser \
    && chown -R appuser:appuser /app
USER appuser
EXPOSE 8080
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-8080}\""]
