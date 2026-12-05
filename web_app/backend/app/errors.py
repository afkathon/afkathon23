"""표준화된 API 예외 및 FastAPI 전역 예외 핸들러."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.schemas import ErrorResponse


class AppError(Exception):
    """도메인/API 레벨의 구조화된 예외."""

    def __init__(
        self,
        status_code: int,
        error_code: str,
        message: str,
        retryable: bool = False,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.message = message
        self.retryable = retryable


def _get_request_id(request: Request) -> str:
    return getattr(request.state, "request_id", "req_unknown")


def register_exception_handlers(app: FastAPI) -> None:
    """FastAPI 앱에 표준 JSON 에러 핸들러를 등록한다."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        request.state.error_type = exc.error_code
        payload = ErrorResponse(
            request_id=_get_request_id(request),
            error_code=exc.error_code,
            message=exc.message,
            retryable=exc.retryable,
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        request.state.error_type = "VALIDATION_ERROR"
        payload = ErrorResponse(
            request_id=_get_request_id(request),
            error_code="VALIDATION_ERROR",
            message="요청 형식이 올바르지 않습니다.",
            retryable=False,
        )
        return JSONResponse(status_code=422, content=payload.model_dump())

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        request.state.error_type = type(exc).__name__
        payload = ErrorResponse(
            request_id=_get_request_id(request),
            error_code="INTERNAL_ERROR",
            message="서버 내부 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
            retryable=True,
        )
        return JSONResponse(status_code=500, content=payload.model_dump())
