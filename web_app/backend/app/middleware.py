"""요청 ID 발급 및 구조화 JSON 로깅 미들웨어 (원문·시크릿 비노출 보장)."""

from __future__ import annotations

import json
import logging
import time
import uuid
from typing import Any

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("interview_api")


def log_stage_event(
    request_id: str,
    stage: str,
    duration_ms: int,
    extra: dict[str, Any] | None = None,
) -> None:
    """단계별 처리 시간 및 메타데이터만 구조화 JSON으로 로깅한다."""
    payload: dict[str, Any] = {
        "event": "stage_timing",
        "request_id": request_id,
        "stage": stage,
        "duration_ms": duration_ms,
    }
    if extra:
        payload.update(extra)
    logger.info(json.dumps(payload, ensure_ascii=False))


class RequestObservabilityMiddleware(BaseHTTPMiddleware):
    """모든 요청에 X-Request-ID를 부여하고 처리 시간·오류 유형을 로깅한다."""

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        incoming_id = request.headers.get("X-Request-ID", "").strip()
        request_id = incoming_id if incoming_id else f"req_{uuid.uuid4().hex[:12]}"
        request.state.request_id = request_id
        request.state.error_type = None

        started = time.perf_counter()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            response.headers["X-Request-ID"] = request_id
            return response
        except Exception as exc:
            request.state.error_type = type(exc).__name__
            raise
        finally:
            total_ms = int((time.perf_counter() - started) * 1000)
            log_payload = {
                "event": "http_request",
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": status_code,
                "total_ms": total_ms,
                "error_type": getattr(request.state, "error_type", None),
            }
            logger.info(json.dumps(log_payload, ensure_ascii=False))
