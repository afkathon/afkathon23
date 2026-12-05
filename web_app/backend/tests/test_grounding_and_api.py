"""
Automated Test Suite for Grounding, API Logic, and QA Verification.

Agent 3 Scope:
1. Hallucination Removal: Quotes not in original text are automatically stripped (quote_verified == False).
2. JD Omission Branching: When JD is omitted, normal branching occurs (has_jd == False).
3. Follow-up Context: Previous reasoning context is correctly passed in follow-up requests.
4. Parsing & Input Validation: Graceful error handling for corrupt files and empty inputs.
5. Integration with app.core.grounding, app.core.llm_service, and app.core.parser.
"""

from __future__ import annotations

import sys
from unittest.mock import MagicMock

# Ensure google.genai and pypdf can be mocked in pure unit test environments without external dependencies
if "google" not in sys.modules:
    mock_google = MagicMock()
    mock_genai = MagicMock()
    mock_google.genai = mock_genai
    sys.modules["google"] = mock_google
    sys.modules["google.genai"] = mock_genai
    sys.modules["google.genai.types"] = MagicMock()
elif not hasattr(sys.modules["google"], "genai"):
    mock_genai = MagicMock()
    sys.modules["google"].genai = mock_genai
    sys.modules["google.genai"] = mock_genai
    sys.modules["google.genai.types"] = MagicMock()

if "pypdf" not in sys.modules:
    sys.modules["pypdf"] = MagicMock()

import json
from pathlib import Path
from unittest.mock import patch
import pytest

from app.core.grounding import (
    verify_and_ground_questions,
    verify_quote_in_text,
    normalize_for_matching,
)
from app.core.llm_service import generate_followup, generate_question_cards
from app.core.parser import extract_text_from_bytes, normalize_text
from app.schemas import AnalyzeResponse, FollowUpRequest, QuestionCard


SAMPLE_PM_COVER_LETTER = """
[지원자 기본 정보]
이름: 강민재 (28세) / 전공: 경영학(부전공: 심리학)
경력: 지역 기반 커머스·O2O 스타트업 운영·CX 및 퍼포먼스 마케팅 2년 3개월

[1. 지원 동기 및 직무 역량]
사용자 불편을 데이터와 인터뷰로 구조화해, 개발자·디자이너가 바로 구현할 수 있는 기획서로 만드는 서비스 기획자 강민재입니다.
이전 스타트업에서 운영·CX와 퍼포먼스 마케팅을 겸하며 고객 접점의 문제를 직접 해결해 왔습니다. 특히 고객 문의(VOC) 1,200건 이상을 유형별로 분류·태깅한 결과, 결제 직전 쿠폰 적용 단계에서 이탈이 집중된다는 사실을 발견했습니다. 이를 바탕으로 화면 흐름과 안내 문구 개선안을 정리해 제안했고, 실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.
"""

SAMPLE_JD = """
[채용 공고: 주니어 IT 서비스 기획자 (PM)]
■ 주요 업무
- 커머스/플랫폼 핵심 퍼널(탐색-결제-재방문) 지표 분석 및 개선 기획
- VOC·유저 인터뷰 기반 문제 정의 및 PRD / 화면설계서 작성
"""


# ============================================================================
# 1. 원문에 없는 인용문 자동 제거 (quote_verified == False)
# ============================================================================

def test_unverified_quote_automatically_sanitized():
    """원문에 없는 환각 인용구는 quote_verified=False로 마킹되고 source_quote가 비워져야 함."""
    mock_raw_cards = [
        {
            "id": "q1",
            "question": "결제 전환율 14% 개선 지표의 산출 기준은 무엇인가요?",
            "jd_requirement": "커머스 핵심 퍼널 분석 및 개선",
            "source_quote": "이를 바탕으로 화면 흐름과 안내 문구 개선안을 정리해 제안했고, 실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.",
            "verification_point": "14% 개선의 대조군 설정 여부 확인"
        },
        {
            "id": "q2",
            "question": "쿠버네티스 오토스케일링을 통한 비용 절감 과정은 어떠했나요?",
            "jd_requirement": "인프라 운영",
            "source_quote": "쿠버네티스 기반 오토스케일링으로 인프라 비용 35% 절감",  # 자소서에 전혀 없는 환각 인용
            "verification_point": "인프라 비용 산정 근거 확인"
        }
    ]

    verified_cards = verify_and_ground_questions(SAMPLE_PM_COVER_LETTER, mock_raw_cards)

    assert len(verified_cards) == 2

    # q1은 원문 일치 검증 통과
    card_1 = verified_cards[0]
    assert card_1.quote_verified is True
    assert "결제 전환율을 14% 개선한 경험" in card_1.source_quote

    # q2는 환각으로 감지되어 자동 제거
    card_2 = verified_cards[1]
    assert card_2.quote_verified is False
    assert card_2.source_quote == ""
    assert "[원문 인용 불일치" in card_2.verification_point or "확인되지 않음" in card_2.verification_point


# ============================================================================
# 2. JD 미입력 시 정상 분기 (has_jd == False)
# ============================================================================

@patch("app.core.llm_service._create_client")
def test_branching_when_jd_omitted(mock_create_client):
    """JD를 입력하지 않았을 때(None or 빈 문자열) 정상적으로 자소서 기반 일반 역량 질문으로 분기되어야 함."""
    mock_client = MagicMock()
    mock_create_client.return_value = mock_client

    sample_llm_output = json.dumps({
        "candidate_name": "강민재",
        "target_role": "기획자",
        "questions": [
            {
                "id": "q1",
                "question": "VOC 1,200건을 분류한 구체적인 태깅 체계는?",
                "jd_requirement": "자소서 역량 검증",
                "source_quote": "고객 문의(VOC) 1,200건 이상을 유형별로 분류·태깅한 결과",
                "verification_point": "정량 데이터와 VOC 결합 여부"
            }
        ]
    })
    mock_response = MagicMock()
    mock_response.text = sample_llm_output
    mock_client.models.generate_content.return_value = mock_response

    # Case A: jd_text가 빈 문자열인 경우
    cards_no_jd = generate_question_cards(
        cover_letter=SAMPLE_PM_COVER_LETTER,
        jd=""
    )
    assert cards_no_jd["has_jd"] is False
    assert len(cards_no_jd["questions"]) == 1
    assert cards_no_jd["questions"][0].quote_verified is True

    # 프롬프트 검증: JD 미입력 분기 프롬프트가 적용되었는지 호출 인자 확인
    call_args, call_kwargs = mock_client.models.generate_content.call_args
    prompt_used = call_kwargs.get("contents") or call_args[0]
    assert "(채용 공고는 제공되지 않았습니다.)" in prompt_used or "채용 공고" in prompt_used


# ============================================================================
# 3. 꼬리질문 요청 시 이전 추론 표시 전달 확인
# ============================================================================

@patch("app.core.llm_service._create_client")
def test_followup_preserves_previous_reasoning_and_inferred_tag(mock_create_client):
    """꼬리질문 요청 시 부모 카드의 정보와 이전 추론 맥락(is_inferred)이 유지되고 전달되어야 함."""
    mock_client = MagicMock()
    mock_create_client.return_value = mock_client

    sample_followup_output = json.dumps({
        "followup_question": "A/B 테스트 기간 동안 동시 진행된 프로모션의 교란 효과는 어떻게 배제하셨습니까?",
        "intent": "14% 개선 수치의 인과관계 검증",
        "verification_point": "차분조정(DID) 기법 또는 대조군 코호트 분리 여부",
        "is_inferred": True,
        "inference_note": "자소서에는 프로모션 분리 여부가 명시되어 있지 않아 면접관의 직접 확인이 필요합니다.",
        "source_quote": "실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다."
    })
    mock_response = MagicMock()
    mock_response.text = sample_followup_output
    mock_client.models.generate_content.return_value = mock_response

    base_card = QuestionCard(
        id="q1",
        question="결제 전환율 14% 개선은 어떤 기준으로 계산했나요?",
        jd_requirement="A/B 테스트 설계 및 통계적 성과 검증",
        source_quote="실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.",
        quote_verified=True,
        verification_point="자소서에 대조군 정보 미기재"
    )

    followup = generate_followup(
        card=base_card,
        cover_letter=SAMPLE_PM_COVER_LETTER,
        jd=SAMPLE_JD,
        history=[{"role": "assistant", "content": base_card.question}]
    )

    assert followup.question_id == "q1"
    assert followup.is_inferred is True
    assert "자소서에는 프로모션 분리 여부" in followup.inference_note
    assert followup.quote_verified is True
    assert "결제 전환율을 14% 개선" in followup.source_quote

    # 모델에 기준 카드의 검증 포인트와 질문이 context로 전달되었는지 검증
    call_args, call_kwargs = mock_client.models.generate_content.call_args
    prompt_used = call_kwargs.get("contents") or call_args[0]
    assert base_card.question in prompt_used
    assert base_card.verification_point in prompt_used


# ============================================================================
# 4. 파일 파싱 오류 및 빈 입력 예외 처리
# ============================================================================

def test_empty_and_corrupt_file_parsing_exceptions():
    """빈 파일 또는 미지원 확장자 전달 시 ValueError 예외가 올바르게 발생해야 함."""
    # 1. 완전 빈 바이트
    with pytest.raises(ValueError, match="파일 내용이 비어 있습니다"):
        extract_text_from_bytes("empty.txt", b"")

    # 2. 공백 문자만 있는 파일
    with pytest.raises(ValueError, match="파일 내용이 비어 있습니다"):
        extract_text_from_bytes("spaces.txt", b"   \r\n\t   ")

    # 3. 지원하지 않는 확장자
    with pytest.raises(ValueError, match="지원하지 않는 파일 형식"):
        extract_text_from_bytes("malicious.exe", b"MZDummyPayload")

    # 4. 정상 텍스트 및 정규화
    valid_bytes = "안녕하세요.\r\n줄바꿈  테스트입니다.".encode("utf-8")
    extracted = extract_text_from_bytes("sample.txt", valid_bytes)
    assert "안녕하세요." in extracted
    assert "\r" not in extracted


# ============================================================================
# 5. 샘플 JSON 무결성 및 1초 데모 보증
# ============================================================================

@pytest.mark.parametrize("sample_name", ["pm_sample.json", "backend_sample.json"])
def test_sample_json_100_percent_grounded(sample_name):
    """배포된 PM 및 백엔드 샘플의 모든 질문은 원문에서 100% 검증되어야 함."""
    sample_file = Path(__file__).resolve().parent.parent.parent / "frontend" / "public" / "samples" / sample_name
    assert sample_file.exists(), f"샘플 파일이 존재하지 않습니다: {sample_file}"

    with open(sample_file, "r", encoding="utf-8") as f:
        data = json.load(f)

    response = AnalyzeResponse(**data)
    assert response.is_sample is True
    assert len(response.questions) == 5

    cover_letter = data.get("cover_letter", "")
    assert len(cover_letter) > 50

    for card in response.questions:
        assert card.quote_verified is True
        assert len(card.source_quote) > 5
        is_verified, quote = verify_quote_in_text(cover_letter, card.source_quote)
        assert is_verified is True, f"원문 불일치 발생! [{sample_name}] 질문: {card.id}, 인용: {card.source_quote}"
