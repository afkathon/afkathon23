"""Unit tests for Ground-Truth Quote Verification Engine."""

from app.core.grounding import (
    normalize_for_matching,
    verify_and_ground_questions,
    verify_quote_in_text,
)
from app.schemas import QuestionCard


SAMPLE_COVER_LETTER = """
저는 컴퓨터공학을 전공하며 결제 도메인에 관심을 갖게 되었습니다.
이를 바탕으로 화면 흐름과 안내 문구 개선안을 정리해 제안했고, 실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.
또한 A/B 테스트를 진행하여 유입 경로별 코호트 분석을 수행했습니다.
"""


def test_normalize_for_matching():
    text = "“화면 흐름과... 안내 문구!” 개선안 (14%)"
    normalized = normalize_for_matching(text)
    assert normalized == "화면흐름과안내문구개선안14"


def test_verify_quote_exact_match():
    quote = "실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다."
    is_verified, valid_quote = verify_quote_in_text(SAMPLE_COVER_LETTER, quote)
    assert is_verified is True
    assert valid_quote == quote


def test_verify_quote_normalized_match_with_punctuation_and_newlines():
    # LLM이 줄바꿈이나 따옴표를 임의로 추가/변형한 경우
    quote = '“화면 흐름과 \n 안내 문구 개선안을 정리해 제안했고”'
    is_verified, valid_quote = verify_quote_in_text(SAMPLE_COVER_LETTER, quote)
    assert is_verified is True
    assert valid_quote == quote


def test_verify_quote_hallucinated():
    quote = "월간 활성 사용자(MAU) 100만 명을 달성하고 서버 비용을 30% 절감했습니다."
    is_verified, valid_quote = verify_quote_in_text(SAMPLE_COVER_LETTER, quote)
    assert is_verified is False
    assert valid_quote == ""


def test_verify_quote_too_short():
    quote = "개선"
    is_verified, valid_quote = verify_quote_in_text(SAMPLE_COVER_LETTER, quote, min_char_len=6)
    assert is_verified is False
    assert valid_quote == ""


def test_verify_and_ground_questions():
    questions = [
        QuestionCard(
            id="q1",
            question="전환율 14% 개선에 대해 설명해주세요.",
            jd_requirement="A/B 테스트 및 성과 검증",
            source_quote="실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.",
            verification_point="구체적인 비교 기간과 대조군 검증 필요",
        ),
        QuestionCard(
            id="q2",
            question="대용량 트래픽 장애 처리에 대해 설명해주세요.",
            jd_requirement="대규모 트래픽 처리 경험",
            source_quote="카프카 클러스터를 도입하여 초당 5만 건의 트래픽을 처리했습니다.",
            verification_point="자소서에 기재된 내용 확인",
        ),
    ]

    grounded = verify_and_ground_questions(SAMPLE_COVER_LETTER, questions)
    assert len(grounded) == 2

    # q1은 원문에 있으므로 유지 및 quote_verified = True
    assert grounded[0].quote_verified is True
    assert grounded[0].source_quote == "실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다."
    assert "[원문 인용 불일치" not in grounded[0].verification_point

    # q2는 원문에 없으므로 source_quote 초기화 및 quote_verified = False, verification_point 보강
    assert grounded[1].quote_verified is False
    assert grounded[1].source_quote == ""
    assert "[원문 인용 불일치" in grounded[1].verification_point
