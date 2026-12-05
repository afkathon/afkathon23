"""공유 Pydantic v2 API 스키마 계약 (Agent 1·2·3·4·5 공용)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class QuestionCard(BaseModel):
    """면접관에게 제시되는 질문 후보 카드 1건."""

    id: str = Field(..., min_length=1)
    question: str = Field(..., min_length=1)
    jd_requirement: str | None = None
    source_quote: str = ""
    quote_verified: bool = False
    verification_point: str = ""


class StageTimings(BaseModel):
    """단계별 처리 시간(ms)."""

    parse_ms: int = Field(default=0, ge=0)
    llm_ms: int = Field(default=0, ge=0)
    verify_ms: int = Field(default=0, ge=0)


# Agent 1 초기 스키마 하위 호환 별칭
TimingsMs = StageTimings


class AnalyzeResponse(BaseModel):
    """POST /api/analyze 응답 스키마."""

    request_id: str
    session_snapshot_id: str
    is_sample: bool = False
    has_jd: bool
    candidate_name: str
    target_role: str
    questions: list[QuestionCard]
    timings_ms: StageTimings


class FollowUpTurn(BaseModel):
    """꼬리질문 대화 문맥 1턴 (추론 표시 포함)."""

    role: Literal["interviewer", "candidate"]
    content: str = Field(..., min_length=1)
    is_inferred: bool = False
    inference_note: str = ""


class FollowUpRequest(BaseModel):
    """POST /api/followup 요청 스키마.

    Cloud Run 멀티 인스턴스/콜드 스타트로 인메모리 스냅샷이 만료된 경우를 대비해
    선택적 인라인 폴백 필드를 함께 지원한다.
    """

    session_snapshot_id: str = Field(..., min_length=1)
    question_id: str = Field(..., min_length=1)
    user_prompt: str | None = None
    history: list[FollowUpTurn] = Field(default_factory=list)
    fallback_cover_letter: str | None = None
    fallback_jd: str | None = None
    fallback_question: QuestionCard | None = None


class FollowUpResponse(BaseModel):
    """POST /api/followup 응답 스키마 (Agent 1 코어 반환 및 Agent 2 HTTP 응답 공용)."""

    request_id: str = ""
    session_snapshot_id: str = ""
    question_id: str
    followup_question: str
    intent: str = ""
    candidate_preview_reply: str | None = None
    is_inferred: bool = False
    inference_note: str = ""
    verification_point: str = ""
    source_quote: str = ""
    quote_verified: bool = False
    timings_ms: dict[str, int] = Field(default_factory=dict)


class HealthResponse(BaseModel):
    """GET /healthz 응답 스키마."""

    status: Literal["ok"] = "ok"
    core_ready: bool


class DeleteSessionResponse(BaseModel):
    """DELETE /api/sessions/{snapshot_id} 응답 스키마."""

    request_id: str
    session_snapshot_id: str
    deleted: bool


class ErrorResponse(BaseModel):
    """표준 에러 응답 스키마 (프런트엔드 재시도 판단용)."""

    request_id: str
    error_code: str
    message: str
    retryable: bool = False
