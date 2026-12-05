"""Shared API and data contract schemas (Phase 0).

Defines Pydantic v2 models for question cards, analysis response, and followup requests/responses.
"""

from __future__ import annotations

from typing import Any, Literal, Optional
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
    cover_letter: str = Field(
        default="",
        description="추출된 자소서 원문 텍스트 (실시간 면접 원문 대조용)",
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
    api_key: Optional[str] = Field(default=None, description="사용자 Gemini API 키 (선택)")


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


VerificationState = Literal["unverified", "sufficient", "needs_followup"]
QuestionRunStatus = Literal["pending", "completed", "skipped"]
FollowUpDirection = Literal["evidence", "blindspot", "expansion"]


class LiveThreadTurn(BaseModel):
    """실시간 면접 중 채택된 꼬리질문과 그에 대한 답변 메모 턴."""

    id: str = Field(description="턴 고유 ID")
    direction: FollowUpDirection = Field(default="evidence", description="꼬리질문 방향")
    direction_label: str = Field(default="근거 파고들기", description="방향 표시 라벨")
    followup_question: str = Field(description="실제 던진 꼬리질문")
    intent: str = Field(default="", description="꼬리질문 의도")
    verification_point: str = Field(default="", description="검증 포인트")
    is_inferred: bool = Field(default=False, description="자소서 외 추론 여부")
    inference_note: str = Field(default="", description="추론 유의점")
    source_quote: str = Field(default="", description="근거 원문 인용문")
    quote_verified: bool = Field(default=False, description="원문 인용 일치 여부")
    answer_memo: str = Field(default="", description="이 꼬리질문에 대한 지원자 답변 메모")


class LiveFollowUpSuggestion(BaseModel):
    """답변 기반 실시간 꼬리질문 제안 카드."""

    id: str = Field(description="제안 ID")
    direction: FollowUpDirection = Field(description="꼬리질문 방향 (evidence|blindspot|expansion)")
    direction_label: str = Field(description="방향 라벨 (근거 파고들기 / 맹점·모순 확인 / 실무 확장)")
    followup_question: str = Field(description="추천 꼬리질문")
    intent: str = Field(default="", description="질문 의도")
    verification_point: str = Field(default="", description="검증 포인트")
    is_inferred: bool = Field(default=False, description="자소서 외 추론 여부")
    inference_note: str = Field(default="", description="추론 시 유의점")
    source_quote: str = Field(default="", description="자소서 원문 인용문")
    quote_verified: bool = Field(default=False, description="원문 대조 검증 여부")


class LiveFollowUpRequest(BaseModel):
    """POST /api/live/followup 요청 모델."""

    card: QuestionCard = Field(description="현재 진행 중인 기준 질문 카드")
    answer_memo: str = Field(description="면접관이 기록한 지원자 답변 메모 또는 받아쓰기")
    cover_letter: str = Field(default="", description="고정된 자소서 원문 텍스트")
    jd: Optional[str] = Field(default="", description="고정된 채용공고 텍스트")
    thread: list[LiveThreadTurn] = Field(
        default_factory=list,
        description="현재 문항에서 이미 진행한 꼬리질문·답변 스레드",
    )
    api_key: Optional[str] = Field(default=None, description="사용자 Gemini API 키 (선택)")


class LiveFollowUpResponse(BaseModel):
    """POST /api/live/followup 응답 모델."""

    question_id: str = Field(description="기준 질문 ID")
    suggestions: list[LiveFollowUpSuggestion] = Field(
        default_factory=list,
        description="방향별 실시간 꼬리질문 제안 2~3개",
    )
    llm_ms: int = Field(default=0, description="LLM 응답 소요 시간 (ms)")


class LiveQuestionRecord(BaseModel):
    """종료 리포트 생성을 위한 문항별 실시간 면접 기록."""

    question_id: str = Field(description="질문 ID")
    question: str = Field(description="질문 문장")
    jd_requirement: str = Field(default="", description="매핑된 JD 요건")
    verification_point: str = Field(default="", description="검증 포인트")
    status: QuestionRunStatus = Field(default="pending", description="진행 상태")
    verification_state: VerificationState = Field(
        default="unverified",
        description="3단계 검증 상태 (sufficient|needs_followup|unverified)",
    )
    answer_memo: str = Field(default="", description="지원자 답변 메모")
    elapsed_sec: int = Field(default=0, description="문항 소요 시간 (초)")
    is_ad_hoc: bool = Field(default=False, description="즉석 추가 질문 여부")
    thread: list[LiveThreadTurn] = Field(
        default_factory=list,
        description="진행한 꼬리질문 스레드",
    )


class LiveSummaryRequest(BaseModel):
    """POST /api/live/summary 요청 모델."""

    candidate_name: str = Field(default="지원자", description="지원자 성명")
    target_role: str = Field(default="직무 미상", description="지원 직무")
    cover_letter: str = Field(default="", description="자소서 원문")
    jd: Optional[str] = Field(default="", description="채용공고 텍스트")
    total_elapsed_sec: int = Field(default=0, description="전체 면접 소요 시간 (초)")
    records: list[LiveQuestionRecord] = Field(
        default_factory=list,
        description="문항별 진행 및 답변 기록 목록",
    )
    api_key: Optional[str] = Field(default=None, description="사용자 Gemini API 키 (선택)")


class LiveQuestionSummaryItem(BaseModel):
    """문항별 요약 항목."""

    question_id: str = Field(description="질문 ID")
    question: str = Field(description="질문 원문")
    verification_state: VerificationState = Field(default="unverified")
    key_takeaway: str = Field(description="답변 핵심 요약")
    evidence_note: str = Field(default="", description="검증 근거 또는 보완 필요 사유")


class LiveSummaryResponse(BaseModel):
    """POST /api/live/summary 응답 모델."""

    overall_summary: str = Field(description="점수 없는 근거 중심 종합 면접 요약")
    verified_strengths: list[str] = Field(
        default_factory=list,
        description="면접에서 검증된 강점 목록",
    )
    risks_and_gaps: list[str] = Field(
        default_factory=list,
        description="추가 확인이 필요한 리스크 및 미검증 영역",
    )
    question_summaries: list[LiveQuestionSummaryItem] = Field(
        default_factory=list,
        description="문항별 핵심 요약",
    )
    llm_ms: int = Field(default=0, description="LLM 응답 소요 시간 (ms)")
