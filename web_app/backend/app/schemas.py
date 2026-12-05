"""Shared API and data contract schemas (Phase 0).

Defines Pydantic v2 models for question cards, analysis response, and followup requests/responses.
"""

from __future__ import annotations

from typing import Any, Optional
from pydantic import BaseModel, Field


class QuestionCard(BaseModel):
    """면접 질문 카드 모델."""

    id: str = Field(description="고유 질문 ID (예: q1, q2)")
    question: str = Field(description="면접관이 지원자에게 던질 핵심 질문")
    jd_requirement: str = Field(
        default="",
        description="매핑된 채용공고 요건 (JD 미입력 시 '자소서 역량 검증')",
    )
    source_quote: str = Field(
        default="",
        description="자소서 원문에서 인용한 근거 문장 (미검증 시 빈 문자열)",
    )
    quote_verified: bool = Field(
        default=False,
        description="코드 기반 원문 인용 대조 성공 여부",
    )
    verification_point: str = Field(
        default="",
        description="면접관이 질문을 통해 확인해야 할 핵심 검증 포인트",
    )


class TimingsMs(BaseModel):
    """단계별 소요 시간 (밀리초)."""

    parse_ms: int = Field(default=0, description="문서 파싱 소요 시간 (ms)")
    llm_ms: int = Field(default=0, description="LLM 질문 생성 소요 시간 (ms)")
    verify_ms: int = Field(default=0, description="원문 인용 대조 검증 소요 시간 (ms)")


class AnalyzeResponse(BaseModel):
    """POST /api/analyze 응답 모델."""

    request_id: str = Field(description="요청 추적 ID")
    session_snapshot_id: str = Field(description="지원자 세션 스냅샷 ID")
    is_sample: bool = Field(default=False, description="샘플 데이터 여부")
    has_jd: bool = Field(default=False, description="채용공고(JD) 포함 여부")
    candidate_name: str = Field(default="지원자", description="지원자 성명")
    target_role: str = Field(default="직무 미상", description="지원 직무")
    questions: list[QuestionCard] = Field(
        default_factory=list,
        description="추출 및 검증된 핵심 면접 질문 목록 (4~5개 후보)",
    )
    timings_ms: TimingsMs = Field(
        default_factory=TimingsMs,
        description="단계별 처리 타이밍",
    )


class FollowUpRequest(BaseModel):
    """POST /api/followup 요청 모델."""

    card: QuestionCard = Field(description="더 파보고자 하는 기준 질문 카드")
    cover_letter: str = Field(description="고정된 자소서 원문 텍스트")
    jd: Optional[str] = Field(default="", description="고정된 채용공고 텍스트")
    history: Optional[list[dict[str, Any]]] = Field(
        default_factory=list,
        description="이전 꼬리질문 또는 대화 내역 (선택)",
    )


class FollowUpResponse(BaseModel):
    """POST /api/followup 응답 모델."""

    question_id: str = Field(description="기준 질문 카드 ID")
    followup_question: str = Field(description="심층 꼬리질문")
    intent: str = Field(description="꼬리질문의 의도 및 파고드는 맥락")
    verification_point: str = Field(description="실제 대면 면접 검증 포인트")
    is_inferred: bool = Field(
        default=False,
        description="자소서 외 추론 여부 (자소서에 없는 세부 사항을 파고들 때 True)",
    )
    inference_note: str = Field(
        default="",
        description="추론 시 인사팀 관점의 유의점 및 검증 사유",
    )
    source_quote: str = Field(
        default="",
        description="근거 원문 인용문 (있는 경우)",
    )
    quote_verified: bool = Field(
        default=False,
        description="원문 인용 일치 검증 여부",
    )
