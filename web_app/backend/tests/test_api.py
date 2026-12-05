"""Integration tests for FastAPI endpoints."""

from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.schemas import QuestionCard

client = TestClient(app)


def test_healthz():
    response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_analyze_without_inputs_returns_400():
    response = client.post("/api/analyze", data={})
    assert response.status_code == 400
    assert "자소서 파일" in response.json()["detail"]


@patch("app.main.generate_question_cards")
def test_analyze_with_text(mock_generate):
    mock_generate.return_value = {
        "candidate_name": "강민재",
        "target_role": "IT 서비스 기획자 (PM)",
        "has_jd": True,
        "questions": [
            QuestionCard(
                id="q1",
                question="결제 전환율 14% 개선 산정 기준은?",
                jd_requirement="A/B 테스트 경험",
                source_quote="결제 전환율을 14% 개선한 경험이 있습니다.",
                quote_verified=True,
                verification_point="대조군 유무 확인",
            )
        ],
    }

    response = client.post(
        "/api/analyze",
        data={
            "cover_letter_text": "결제 전환율을 14% 개선한 경험이 있습니다.",
            "jd_text": "A/B 테스트 경험 우대",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["candidate_name"] == "강민재"
    assert data["target_role"] == "IT 서비스 기획자 (PM)"
    assert data["has_jd"] is True
    assert len(data["questions"]) == 1
    assert data["questions"][0]["quote_verified"] is True
    assert "session_snapshot_id" in data
    assert data["timings_ms"]["parse_ms"] >= 0
    assert "X-Request-ID" in response.headers


@patch("app.main.generate_followup")
def test_followup_endpoint(mock_followup):
    mock_followup.return_value = {
        "question_id": "q1",
        "followup_question": "통계적 유의수준 p-value는 얼마였나요?",
        "intent": "자소서에 없는 통계적 기준 검증",
        "verification_point": "실제 가설검정 역량 확인",
        "is_inferred": True,
        "inference_note": "자소서에 통계 공식 미기재",
        "source_quote": "",
        "quote_verified": False,
    }

    payload = {
        "card": {
            "id": "q1",
            "question": "결제 전환율 개선 질문",
            "jd_requirement": "A/B 테스트",
            "source_quote": "결제 전환율을 14% 개선했습니다.",
            "quote_verified": True,
            "verification_point": "대조군 검증",
        },
        "cover_letter": "결제 전환율을 14% 개선했습니다.",
        "jd": "A/B 테스트",
    }

    response = client.post("/api/followup", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["question_id"] == "q1"
    assert data["is_inferred"] is True
    assert "통계적 유의수준" in data["followup_question"]
