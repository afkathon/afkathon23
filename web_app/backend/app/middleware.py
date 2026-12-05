"""FastAPI request observability & timing middleware.

Generates a unique request_id per incoming HTTP request, logs timing,
and appends tracing headers to response.
"""

from __future__ import annotations

import logging
import time
import uuid
from typing import Callable

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("interview_app.access")


class ObservabilityMiddleware(BaseHTTPMiddleware):
    """요청별 ID 부여 및 밀리초 단위 레이턴시 로깅 미들웨어."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        start_time = time.perf_counter()
        date_str = time.strftime("%Y%m%d")
        unique_suffix = uuid.uuid4().hex[:8]
        request_id = request.headers.get("X-Request-ID") or f"req_{date_str}_{unique_suffix}"

        # Request state에 주입하여 엔드포인트 핸들러에서 사용 가능하게 함
        request.state.request_id = request_id
        request.state.start_time = start_time

        try:
            response = await call_next(request)
        except Exception as exc:
            duration_ms = round((time.perf_counter() - start_time) * 1000)
            logger.error(
                "request_failed",
                extra={
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "duration_ms": duration_ms,
                    "error": str(exc),
                },
            )
            raise exc

        duration_ms = round((time.perf_counter() - start_time) * 1000)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Response-Time-Ms"] = str(duration_ms)

        # 헬스체크 제외 일반 API 요청 로깅
        if request.url.path != "/healthz":
            logger.info(
                f"[{request_id}] {request.method} {request.url.path} -> {response.status_code} ({duration_ms}ms)"
            )

        return response
