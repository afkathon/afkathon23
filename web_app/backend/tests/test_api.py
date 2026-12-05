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


@patch("app.main.generate_live_followups")
def test_live_followup_endpoint(mock_live_followup):
    from app.schemas import LiveFollowUpResponse, LiveFollowUpSuggestion

    mock_live_followup.return_value = LiveFollowUpResponse(
        question_id="q1",
        suggestions=[
            LiveFollowUpSuggestion(
                id="sug_q1_1",
                direction="evidence",
                direction_label="근거 파고들기",
                followup_question="당시 대조군과 실험군의 샘플 크기는 각각 얼마였나요?",
                intent="수치 신뢰도 검증",
                verification_point="표본 크기와 실험 기간 확인",
                is_inferred=True,
                inference_note="자소서에 샘플 크기 미기재",
                source_quote="",
                quote_verified=False,
            ),
            LiveFollowUpSuggestion(
                id="sug_q1_2",
                direction="blindspot",
                direction_label="맹점·모순 확인",
                followup_question="결제 단계 이탈이 줄어든 대신 다른 지표가 하락한 부작용은 없었나요?",
                intent="가드레일 지표 확인",
                verification_point="트레이드오프 인지 여부",
                is_inferred=False,
                inference_note="",
                source_quote="결제 전환율을 14% 개선했습니다.",
                quote_verified=True,
            ),
        ],
    )

    payload = {
        "card": {
            "id": "q1",
            "question": "결제 전환율 개선 질문",
            "jd_requirement": "A/B 테스트",
            "source_quote": "결제 전환율을 14% 개선했습니다.",
            "quote_verified": True,
            "verification_point": "대조군 검증",
        },
        "answer_memo": "2주 동안 버튼 문구와 결제 단계를 3단계에서 2단계로 줄였습니다.",
        "cover_letter": "결제 전환율을 14% 개선했습니다.",
        "jd": "A/B 테스트",
        "thread": [],
    }

    response = client.post("/api/live/followup", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["question_id"] == "q1"
    assert len(data["suggestions"]) == 2
    assert data["suggestions"][0]["direction"] == "evidence"
    assert data["suggestions"][1]["quote_verified"] is True


@patch("app.main.generate_live_summary")
def test_live_summary_endpoint(mock_live_summary):
    from app.schemas import LiveQuestionSummaryItem, LiveSummaryResponse

    mock_live_summary.return_value = LiveSummaryResponse(
        overall_summary="결제 퍼널 개선 경험의 실험 설계 근거가 구체적으로 확인되었습니다.",
        verified_strengths=["실험 기간과 단계 축소 배경을 구체적으로 설명함"],
        risks_and_gaps=["장기 리텐션 영향은 추가 확인 필요"],
        question_summaries=[
            LiveQuestionSummaryItem(
                question_id="q1",
                question="결제 전환율 개선 질문",
                verification_state="sufficient",
                key_takeaway="3단계→2단계 축소로 이탈률 개선을 주도함.",
                evidence_note="구체적 변경 사항과 기간을 일관되게 설명함.",
            )
        ],
    )

    payload = {
        "candidate_name": "강민재",
        "target_role": "IT 서비스 기획자 (PM)",
        "total_elapsed_sec": 620,
        "records": [
            {
                "question_id": "q1",
                "question": "결제 전환율 개선 질문",
                "jd_requirement": "A/B 테스트",
                "verification_point": "대조군 검증",
                "status": "completed",
                "verification_state": "sufficient",
                "answer_memo": "3단계에서 2단계로 축소했습니다.",
                "elapsed_sec": 240,
                "is_ad_hoc": False,
                "thread": [],
            }
        ],
    }

    response = client.post("/api/live/summary", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert len(data["verified_strengths"]) == 1
    assert len(data["risks_and_gaps"]) == 1
    assert data["question_summaries"][0]["verification_state"] == "sufficient"
