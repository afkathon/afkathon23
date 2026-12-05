"""FastAPI 메인 애플리케이션 (API 라우터, 스냅샷 관리, 단일 컨테이너 SPA 정적 서빙)."""

from __future__ import annotations

import logging
import time
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import Settings, get_settings
from app.core_adapter import CoreEngineProtocol, get_core_engine
from app.errors import AppError, register_exception_handlers
from app.middleware import RequestObservabilityMiddleware, log_stage_event
from app.schemas import (
    AnalyzeResponse,
    DeleteSessionResponse,
    ErrorResponse,
    FollowUpRequest,
    FollowUpResponse,
    HealthResponse,
    QuestionCard,
    StageTimings,
)
from app.snapshot_store import InMemorySnapshotStore

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".md"}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)


def _normalize_cards(raw_cards: list[QuestionCard | dict]) -> list[QuestionCard]:
    normalized: list[QuestionCard] = []
    for item in raw_cards:
        if isinstance(item, QuestionCard):
            normalized.append(item)
        else:
            normalized.append(QuestionCard.model_validate(item))
    return normalized


def create_app(
    settings: Settings | None = None,
    snapshot_store: InMemorySnapshotStore | None = None,
) -> FastAPI:
    """FastAPI 앱 인스턴스를 생성한다 (테스트 및 프로덕션 공용)."""
    cfg = settings or get_settings()
    store = snapshot_store or InMemorySnapshotStore(
        ttl_seconds=cfg.snapshot_ttl_seconds,
        max_items=cfg.snapshot_max_items,
    )

    app = FastAPI(
        title="자소서 기반 면접 준비 앱 API",
        version="0.2.0",
        description="면접관이 자소서와 JD를 바탕으로 핵심 질문 3개와 근거를 선별하는 API 서버",
    )

    app.add_middleware(RequestObservabilityMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_exception_handlers(app)

    @app.get("/healthz", response_model=HealthResponse, tags=["system"])
    async def healthz(
        engine: CoreEngineProtocol = Depends(get_core_engine),
    ) -> HealthResponse:
        return HealthResponse(status="ok", core_ready=engine.is_ready())

    @app.post("/api/analyze", response_model=AnalyzeResponse, tags=["interview"])
    async def analyze_candidate_document(
        request: Request,
        file: UploadFile | None = File(default=None),
        cover_letter_text: str | None = Form(default=None),
        jd_text: str | None = Form(default=None),
        engine: CoreEngineProtocol = Depends(get_core_engine),
    ) -> AnalyzeResponse:
        request_id: str = getattr(request.state, "request_id", "req_unknown")

        # 1. 입력 검증 및 문서 추출 (parse_ms)
        t_parse = time.perf_counter()
        extracted_text = ""

        if file is not None and file.filename:
            ext = Path(file.filename).suffix.lower()
            if ext not in ALLOWED_EXTENSIONS:
                raise AppError(
                    status_code=400,
                    error_code="UNSUPPORTED_FILE_TYPE",
                    message=f"지원하지 않는 파일 형식입니다: '{ext}'. PDF, TXT, MD 파일만 업로드할 수 있습니다.",
                    retryable=False,
                )
            raw_bytes = await file.read()
            if len(raw_bytes) > cfg.max_upload_bytes:
                raise AppError(
                    status_code=413,
                    error_code="FILE_TOO_LARGE",
                    message=f"파일 크기가 제한({cfg.max_upload_bytes // (1024 * 1024) or 1}MB)을 초과했습니다.",
                    retryable=False,
                )
            try:
                extracted_text = engine.extract_text(file.filename, raw_bytes).strip()
            except AppError:
                raise
            except ValueError as exc:
                raise AppError(
                    status_code=400,
                    error_code="PARSE_FAILED",
                    message=str(exc),
                    retryable=False,
                ) from exc
            except Exception as exc:
                raise AppError(
                    status_code=500,
                    error_code="PARSE_FAILED",
                    message="문서에서 텍스트를 추출하는 중 오류가 발생했습니다.",
                    retryable=True,
                ) from exc
        elif cover_letter_text and cover_letter_text.strip():
            extracted_text = cover_letter_text.strip()
        else:
            raise AppError(
                status_code=400,
                error_code="EMPTY_INPUT",
                message="합격자소서 파일을 업로드하거나 본문 텍스트를 입력해 주세요.",
                retryable=False,
            )

        parse_ms = int((time.perf_counter() - t_parse) * 1000)
        normalized_jd = jd_text.strip() if jd_text and jd_text.strip() else None
        has_jd = normalized_jd is not None
        log_stage_event(
            request_id,
            "parse",
            parse_ms,
            {"input_chars": len(extracted_text), "has_jd": has_jd},
        )

        # 2. Gemini 질문 후보 생성 (llm_ms)
        t_llm = time.perf_counter()
        try:
            raw_result = engine.generate_question_cards(extracted_text, normalized_jd)
        except AppError:
            raise
        except Exception as exc:
            raise AppError(
                status_code=502,
                error_code="LLM_GENERATION_FAILED",
                message="질문 후보 생성에 실패했습니다. 입력 자료는 유지되니 잠시 후 다시 시도해 주세요.",
                retryable=True,
            ) from exc
        llm_ms = int((time.perf_counter() - t_llm) * 1000)
        log_stage_event(request_id, "llm_analyze", llm_ms)

        # 3. 코드 기반 원문 인용 대조 (verify_ms)
        t_verify = time.perf_counter()
        raw_cards = _normalize_cards(raw_result.get("questions") or [])
        verified_cards = _normalize_cards(engine.verify_quotes(extracted_text, raw_cards))
        verify_ms = int((time.perf_counter() - t_verify) * 1000)
        log_stage_event(
            request_id,
            "verify_quotes",
            verify_ms,
            {
                "question_count": len(verified_cards),
                "verified_count": sum(1 for c in verified_cards if c.quote_verified),
            },
        )

        candidate_name = str(raw_result.get("candidate_name") or "지원자")
        target_role = str(raw_result.get("target_role") or "직무 미상")

        # 4. 자료 고정 스냅샷 저장
        snapshot = store.create(
            cover_letter=extracted_text,
            jd=normalized_jd,
            candidate_name=candidate_name,
            target_role=target_role,
            questions=verified_cards,
        )

        return AnalyzeResponse(
            request_id=request_id,
            session_snapshot_id=snapshot.snapshot_id,
            is_sample=False,
            has_jd=has_jd,
            candidate_name=candidate_name,
            target_role=target_role,
            questions=verified_cards,
            timings_ms=StageTimings(
                parse_ms=parse_ms,
                llm_ms=llm_ms,
                verify_ms=verify_ms,
            ),
        )

    @app.post("/api/followup", response_model=FollowUpResponse, tags=["interview"])
    async def generate_followup_question(
        request: Request,
        body: FollowUpRequest,
        engine: CoreEngineProtocol = Depends(get_core_engine),
    ) -> FollowUpResponse:
        request_id: str = getattr(request.state, "request_id", "req_unknown")

        snapshot = store.get(body.session_snapshot_id)
        if snapshot is not None:
            cover_letter = snapshot.cover_letter
            jd = snapshot.jd
            target_question = snapshot.find_question(body.question_id) or body.fallback_question
        elif body.fallback_cover_letter and body.fallback_question is not None:
            cover_letter = body.fallback_cover_letter.strip()
            jd = body.fallback_jd.strip() if body.fallback_jd and body.fallback_jd.strip() else None
            target_question = body.fallback_question
        else:
            raise AppError(
                status_code=404,
                error_code="SNAPSHOT_NOT_FOUND",
                message="면접 세션을 찾을 수 없습니다. 자소서를 다시 분석해 주세요.",
                retryable=False,
            )

        if target_question is None:
            raise AppError(
                status_code=404,
                error_code="QUESTION_NOT_FOUND",
                message=f"질문 ID('{body.question_id}')를 현재 세션에서 찾을 수 없습니다.",
                retryable=False,
            )

        t_llm = time.perf_counter()
        try:
            result = engine.generate_followup(
                cover_letter=cover_letter,
                jd=jd,
                question=target_question,
                history=body.history,
                user_prompt=body.user_prompt,
            )
        except AppError:
            raise
        except Exception as exc:
            raise AppError(
                status_code=502,
                error_code="FOLLOWUP_GENERATION_FAILED",
                message="꼬리질문 생성에 실패했습니다. 기존에 선택한 질문과 면접지는 그대로 유지됩니다.",
                retryable=True,
            ) from exc
        llm_ms = int((time.perf_counter() - t_llm) * 1000)
        log_stage_event(
            request_id,
            "llm_followup",
            llm_ms,
            {"question_id": body.question_id, "is_inferred": bool(result.get("is_inferred", False))},
        )

        return FollowUpResponse(
            request_id=request_id,
            session_snapshot_id=body.session_snapshot_id,
            question_id=body.question_id,
            followup_question=str(result.get("followup_question") or ""),
            intent=str(result.get("intent") or ""),
            candidate_preview_reply=(
                str(result["candidate_preview_reply"])
                if result.get("candidate_preview_reply")
                else None
            ),
            is_inferred=bool(result.get("is_inferred", False)),
            inference_note=str(result.get("inference_note") or ""),
            verification_point=str(result.get("verification_point") or ""),
            source_quote=str(result.get("source_quote") or ""),
            quote_verified=bool(result.get("quote_verified", False)),
            timings_ms={"llm_ms": llm_ms},
        )

    @app.delete(
        "/api/sessions/{snapshot_id}",
        response_model=DeleteSessionResponse,
        tags=["interview"],
    )
    async def delete_session_snapshot(
        request: Request, snapshot_id: str
    ) -> DeleteSessionResponse:
        request_id: str = getattr(request.state, "request_id", "req_unknown")
        deleted = store.delete(snapshot_id)
        return DeleteSessionResponse(
            request_id=request_id,
            session_snapshot_id=snapshot_id,
            deleted=deleted,
        )

    # 단일 컨테이너 프로덕션 모드: frontend/dist 가 존재할 때만 SPA 정적 서빙 활성화
    dist_dir = cfg.resolved_frontend_dist_dir
    index_html = dist_dir / "index.html"
    if index_html.is_file():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        async def serve_spa(request: Request, full_path: str):
            if full_path.startswith("api/") or full_path == "api" or full_path == "healthz":
                payload = ErrorResponse(
                    request_id=getattr(request.state, "request_id", "req_unknown"),
                    error_code="NOT_FOUND",
                    message="요청하신 API 경로를 찾을 수 없습니다.",
                    retryable=False,
                )
                return JSONResponse(status_code=404, content=payload.model_dump())

            candidate_file = (dist_dir / full_path).resolve()
            if (
                full_path
                and candidate_file.is_file()
                and str(candidate_file).startswith(str(dist_dir))
            ):
                return FileResponse(candidate_file)
            return FileResponse(index_html)

    return app


app = create_app()
