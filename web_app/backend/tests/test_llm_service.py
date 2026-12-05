"""Unit tests for LLM Service (Question Cards & Follow-Up generation)."""

from unittest.mock import MagicMock, patch
import pytest

from app.core.llm_service import (
    generate_followup,
    generate_question_cards,
    parse_json_response,
)
from app.schemas import QuestionCard


def test_parse_json_response_clean():
    raw = '{"name": "강민재", "questions": []}'
    parsed = parse_json_response(raw)
    assert parsed["name"] == "강민재"


def test_parse_json_response_fenced():
    raw = """Here is the json response:
```json
{
  "candidate_name": "강민재",
  "questions": [
    {"id": "q1", "question": "A/B 테스트 검증 방식은?"}
  ]
}
```
"""
    parsed = parse_json_response(raw)
    assert parsed["candidate_name"] == "강민재"
    assert len(parsed["questions"]) == 1


def test_parse_json_response_invalid():
    with pytest.raises(ValueError, match="유효한 JSON 형식"):
        parse_json_response("This is not json at all")


@patch("app.core.llm_service._create_client")
def test_generate_question_cards_with_jd(mock_create_client):
    mock_client = MagicMock()
    mock_create_client.return_value = mock_client

    sample_llm_json = """{
      "candidate_name": "강민재",
      "target_role": "IT 서비스 기획자 (PM)",
      "questions": [
        {
          "id": "q1",
          "question": "결제 전환율 14% 개선은 어떤 기준으로 계산했나요?",
          "jd_requirement": "A/B 테스트 설계 및 통계적 성과 검증",
          "source_quote": "실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.",
          "verification_point": "상대 개선율인지, 비교 기간은 얼마인지 대조군 유무 확인"
        },
        {
          "id": "q2",
          "question": "쿠버네티스 클러스터 오토스케일링은 어떻게 설정했나요?",
          "jd_requirement": "인프라 운영 경험",
          "source_quote": "쿠버네티스 EKS 환경에서 HPA를 설정해 트래픽에 대응했습니다.",
          "verification_point": "인프라 설정 세부사항 확인"
        }
      ]
    }"""

    mock_response = MagicMock()
    mock_response.text = sample_llm_json
    mock_client.models.generate_content.return_value = mock_response

    cover_letter = """
    저는 결제 서비스 PM으로 재직하며 실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.
    사용자 행동 데이터를 분석하여 개선안을 도출했습니다.
    """
    jd = "A/B 테스트 및 데이터 기반 지표 개선 경험자"

    result = generate_question_cards(
        cover_letter=cover_letter,
        jd=jd,
        api_key="fake-test-key",
    )

    assert result["candidate_name"] == "강민재"
    assert result["target_role"] == "IT 서비스 기획자 (PM)"
    assert result["has_jd"] is True
    assert len(result["questions"]) == 2

    # q1은 원문에 인용구가 존재하므로 quote_verified = True
    q1 = result["questions"][0]
    assert q1.id == "q1"
    assert q1.quote_verified is True
    assert q1.source_quote == "실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다."

    # q2는 원문에 쿠버네티스 언급이 없으므로 quote_verified = False 및 source_quote 초기화
    q2 = result["questions"][1]
    assert q2.id == "q2"
    assert q2.quote_verified is False
    assert q2.source_quote == ""
    assert "[원문 인용 불일치" in q2.verification_point


@patch("app.core.llm_service._create_client")
def test_generate_question_cards_without_jd(mock_create_client):
    mock_client = MagicMock()
    mock_create_client.return_value = mock_client

    sample_llm_json = """{
      "candidate_name": "지원자",
      "target_role": "백엔드 개발자",
      "questions": [
        {
          "id": "q1",
          "question": "동시성 이슈를 비관적 락으로 해결한 이유는?",
          "jd_requirement": "자소서 역량 검증",
          "source_quote": "재고 차감 시 비관적 락을 적용하여 중복 주문을 방지했습니다.",
          "verification_point": "트랜잭션 격리수준 및 성능 영향도 확인"
        }
      ]
    }"""

    mock_response = MagicMock()
    mock_response.text = sample_llm_json
    mock_client.models.generate_content.return_value = mock_response

    cover_letter = "재고 차감 시 비관적 락을 적용하여 중복 주문을 방지했습니다."

    result = generate_question_cards(
        cover_letter=cover_letter,
        jd="",
        api_key="fake-test-key",
    )

    assert result["has_jd"] is False
    assert len(result["questions"]) == 1
    assert result["questions"][0].quote_verified is True


@patch("app.core.llm_service._create_client")
def test_generate_followup(mock_create_client):
    mock_client = MagicMock()
    mock_create_client.return_value = mock_client

    followup_json = """{
      "followup_question": "A/B 테스트 시 표본 크기(Sample Size) 산정과 통계적 유의수준(p-value)은 얼마로 잡았나요?",
      "intent": "자소서에 통계적 가설 검정 기준이 없어 세부 지식을 검증하기 위함",
      "verification_point": "단순 감으로 종료했는지 실제 통계 기준을 적용했는지 파악",
      "is_inferred": true,
      "inference_note": "자소서에는 통계적 유의수준이나 표본 크기 계산법이 적혀있지 않음",
      "source_quote": ""
    }"""

    mock_response = MagicMock()
    mock_response.text = followup_json
    mock_client.models.generate_content.return_value = mock_response

    card = QuestionCard(
        id="q1",
        question="결제 전환율 14% 개선에 대해 설명해주세요.",
        jd_requirement="A/B 테스트 경험",
        source_quote="실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.",
        quote_verified=True,
        verification_point="대조군 및 비교 기간 검증",
    )

    cover_letter = "실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다."

    followup = generate_followup(
        card=card,
        cover_letter=cover_letter,
        jd="A/B 테스트 설계 능력",
        api_key="fake-test-key",
    )

    assert followup.question_id == "q1"
    assert "표본 크기" in followup.followup_question
    assert followup.is_inferred is True
    assert "통계적 유의수준" in followup.inference_note
