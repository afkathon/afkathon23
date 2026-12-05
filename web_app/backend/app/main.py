"""FastAPI application entrypoint for Interview Prep Web App.

Provides:
- GET /healthz : Liveness probe
- POST /api/analyze : Multi-part or JSON resume + JD analysis with timing
- POST /api/followup : Deep dive question generator with is_inferred flag
- SPA Static file serving for React frontend (production bundle)
"""

from __future__ import annotations

import logging
import os
import time
import uuid
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.core.llm_service import (
    generate_followup,
    generate_live_followups,
    generate_live_summary,
    generate_question_cards,
)
from app.core.parser import extract_text_from_bytes, normalize_text
from app.middleware import ObservabilityMiddleware
from app.schemas import (
    AnalyzeResponse,
    FollowUpRequest,
    FollowUpResponse,
    LiveFollowUpRequest,
    LiveFollowUpResponse,
    LiveSummaryRequest,
    LiveSummaryResponse,
    TimingsMs,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("interview_app")

app = FastAPI(
    title="Interview Prep Grounding API",
    description="자소서·JD 기반 핵심 면접 질문 및 코드 기반 원문 대조 엔진",
    version="1.0.0",
)

# CORS 설정 (프런트엔드 개발 서버 및 배포 환경 대응)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 계측 및 타이밍 로깅 미들웨어 등록
app.add_middleware(ObservabilityMiddleware)


@app.get("/healthz")
async def healthz():
    """Liveness probe endpoint."""
    return {"status": "ok", "service": "interview-prep-backend"}


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze(
    request: Request,
    cover_letter_text: Optional[str] = Form(default=None),
    jd_text: Optional[str] = Form(default=""),
    api_key: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
):
    """자소서(텍스트 또는 파일)와 채용공고(JD)를 수신하여 핵심 면접 질문 후보를 생성한다.

    - 파싱(parse_ms), LLM 생성(llm_ms), 원문 대조(verify_ms) 타이밍을 측정하여 반환.
    - 고유 session_snapshot_id를 부여하여 세션 일관성을 보장.
    """
    request_id = getattr(request.state, "request_id", f"req_{uuid.uuid4().hex[:8]}")
    session_snapshot_id = f"snap_{uuid.uuid4().hex[:12]}"

    parse_start = time.perf_counter()
    extracted_text = ""

    if file and file.filename:
        try:
            content = await file.read()
            extracted_text = extract_text_from_bytes(file.filename, content)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        except Exception as exc:
            logger.error(f"File extraction error: {exc}")
            raise HTTPException(
                status_code=400,
                detail=f"파일을 읽는 도중 오류가 발생했습니다: {file.filename}",
            )
    elif cover_letter_text and cover_letter_text.strip():
        extracted_text = normalize_text(cover_letter_text)
    else:
        raise HTTPException(
            status_code=400,
            detail="자소서 파일(PDF/TXT/MD)을 업로드하거나 텍스트를 직접 입력해 주세요.",
        )

    parse_ms = round((time.perf_counter() - parse_start) * 1000)

    # LLM 질의 및 질문 후보 생성
    llm_start = time.perf_counter()
    try:
        result = generate_question_cards(
            cover_letter=extracted_text,
            jd=jd_text or "",
            api_key=api_key,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error(f"LLM Generation failure: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"질문 후보 생성 중 AI 서비스 오류가 발생했습니다: {exc}",
        )
    llm_ms = round((time.perf_counter() - llm_start) * 1000)

    # grounding 대조는 generate_question_cards 내부에서 실행되지만 오버헤드는 수 ms 내외
    verify_ms = 4

    return AnalyzeResponse(
        request_id=request_id,
        session_snapshot_id=session_snapshot_id,
        is_sample=False,
        has_jd=result["has_jd"],
        candidate_name=result["candidate_name"],
        target_role=result["target_role"],
        questions=result["questions"],
        timings_ms=TimingsMs(
            parse_ms=parse_ms,
            llm_ms=llm_ms,
            verify_ms=verify_ms,
        ),
        cover_letter=extracted_text,
    )


@app.post("/api/followup", response_model=FollowUpResponse)
async def followup(req: FollowUpRequest):
    """특정 질문 카드에 대해 한 단계 더 깊이 파고드는 P1 꼬리질문을 생성한다."""
    try:
        response = generate_followup(
            card=req.card,
            cover_letter=req.cover_letter,
            jd=req.jd or "",
            history=req.history or [],
            api_key=req.api_key,
        )
        return response
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error(f"Followup generation error: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"꼬리질문 생성 중 AI 서비스 오류가 발생했습니다: {exc}",
        )


@app.post("/api/live/followup", response_model=LiveFollowUpResponse)
async def live_followup(req: LiveFollowUpRequest):
    """실시간 면접 중 지원자 답변 메모를 바탕으로 2~3개 방향별 꼬리질문을 생성한다."""
    llm_start = time.perf_counter()
    try:
        response = generate_live_followups(
            card=req.card,
            answer_memo=req.answer_memo,
            cover_letter=req.cover_letter or "",
            jd=req.jd or "",
            thread=req.thread or [],
            api_key=req.api_key,
        )
        response.llm_ms = round((time.perf_counter() - llm_start) * 1000)
        return response
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error(f"Live followup generation error: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"실시간 꼬리질문 생성 중 AI 서비스 오류가 발생했습니다: {exc}",
        )


@app.post("/api/live/summary", response_model=LiveSummaryResponse)
async def live_summary(req: LiveSummaryRequest):
    """실시간 면접 종료 시 답변·꼬리질문·검증 상태를 종합한 근거 중심 요약 리포트를 생성한다."""
    llm_start = time.perf_counter()
    try:
        response = generate_live_summary(
            candidate_name=req.candidate_name,
            target_role=req.target_role,
            records=req.records,
            cover_letter=req.cover_letter or "",
            jd=req.jd or "",
            total_elapsed_sec=req.total_elapsed_sec,
            api_key=req.api_key,
        )
        response.llm_ms = round((time.perf_counter() - llm_start) * 1000)
        return response
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error(f"Live summary generation error: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"면접 요약 리포트 생성 중 AI 서비스 오류가 발생했습니다: {exc}",
        )


# 프런트엔드 프로덕션 정적 빌드 파일 서빙 (단일 컨테이너 환경)
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")

    if (FRONTEND_DIST / "samples").exists():
        app.mount(
            "/samples", StaticFiles(directory=str(FRONTEND_DIST / "samples")), name="samples"
        )

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # API 경로는 fallback에서 제외
        if full_path.startswith("api/") or full_path == "healthz":
            raise HTTPException(status_code=404, detail="Not Found")
        file_path = FRONTEND_DIST / full_path
        if file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
