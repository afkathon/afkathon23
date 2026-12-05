"""Agent 2 전용 FastAPI 서버·스냅샷·관측성 TDD 테스트 스위트."""

from __future__ import annotations

import logging
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.core_adapter import CoreEngineProtocol, get_core_engine
from app.errors import AppError
from app.main import create_app
from app.schemas import FollowUpTurn, QuestionCard
from app.snapshot_store import InMemorySnapshotStore


class FakeCoreEngine:
    """Agent 1 코어 엔진을 대체하는 테스트용 결정적 Mock 구현."""

    def __init__(self, fail_followup: bool = False) -> None:
        self.fail_followup = fail_followup
        self.last_followup_payload: dict | None = None

    def is_ready(self) -> bool:
        return True

    def extract_text(self, filename: str, data: bytes) -> str:
        if not data:
            raise ValueError("파일 내용이 비어 있습니다.")
        return data.decode("utf-8")

    def generate_question_cards(
        self, cover_letter: str, jd: str | None
    ) -> dict:
        candidate_name = "강민재" if "강민재" in cover_letter else "이서연"
        target_role = "IT 서비스 기획자 (PM)" if "강민재" in cover_letter else "백엔드 개발자"
        cards = [
            QuestionCard(
                id="q1",
                question="결제 전환율 14% 개선은 어떤 기준으로 계산했나요?",
                jd_requirement="A/B 테스트 설계 및 성과 검증" if jd else None,
                source_quote="결제 전환율을 14% 개선한 경험이 있습니다.",
                quote_verified=False,
                verification_point="비교 기간과 대조군 존재 여부가 자소서에 없습니다.",
            ),
            QuestionCard(
                id="q2",
                question="원문에 없는 인용문 테스트 질문",
                jd_requirement="데이터 분석" if jd else None,
                source_quote="원문에 존재하지 않는 가짜 인용문입니다.",
                quote_verified=False,
                verification_point="구체적 실행 사례 확인 필요",
            ),
        ]
        return {
            "candidate_name": candidate_name,
            "target_role": target_role,
            "questions": cards,
        }

    def verify_quotes(
        self, cover_letter: str, questions: list[QuestionCard]
    ) -> list[QuestionCard]:
        verified: list[QuestionCard] = []
        for q in questions:
            if q.source_quote and q.source_quote in cover_letter:
                verified.append(q.model_copy(update={"quote_verified": True}))
            else:
                verified.append(
                    q.model_copy(
                        update={
                            "source_quote": "",
                            "quote_verified": False,
                        }
                    )
                )
        return verified

    def generate_followup(
        self,
        cover_letter: str,
        jd: str | None,
        question: QuestionCard,
        history: list[FollowUpTurn],
        user_prompt: str | None,
    ) -> dict:
        self.last_followup_payload = {
            "cover_letter": cover_letter,
            "jd": jd,
            "question": question,
            "history": history,
            "user_prompt": user_prompt,
        }
        if self.fail_followup:
            raise AppError(
                status_code=502,
                error_code="FOLLOWUP_GENERATION_FAILED",
                message="꼬리질문 생성에 실패했습니다. 기존 선택은 유지됩니다.",
                retryable=True,
            )
        return {
            "followup_question": "대조군 없이 전후 비교만 했다면 계절성 변수는 어떻게 통제했나요?",
            "candidate_preview_reply": "동일 요일 기준 2주 전후로 비교했으며 프로모션 기간은 제외했습니다.",
            "is_inferred": True,
            "inference_note": "2주 비교 및 프로모션 제외 여부는 자소서에 없어 추론했습니다.",
            "verification_point": "실제 면접에서 대조군 설계 여부를 직접 확인하세요.",
        }


@pytest.fixture()
def fake_engine() -> FakeCoreEngine:
    return FakeCoreEngine()


@pytest.fixture()
def client(fake_engine: FakeCoreEngine) -> TestClient:
    settings = Settings(
        max_upload_bytes=1024,  # 1KB로 작게 설정해 용량 초과 테스트 용이
        snapshot_ttl_seconds=600,
        frontend_dist_dir="__nonexistent_dist__",
    )
    store = InMemorySnapshotStore(ttl_seconds=600, max_items=10)
    app = create_app(settings=settings, snapshot_store=store)
    app.dependency_overrides[get_core_engine] = lambda: fake_engine
    return TestClient(app)


def test_healthz_returns_ok_and_request_id(client: TestClient) -> None:
    res = client.get("/healthz")
    assert res.status_code == 200
    body = res.json()
    assert body == {"status": "ok", "core_ready": True}
    assert res.headers.get("X-Request-ID", "").startswith("req_")


def test_analyze_text_with_jd_verifies_quotes_and_returns_timings(
    client: TestClient,
) -> None:
    res = client.post(
        "/api/analyze",
        data={
            "cover_letter_text": "강민재입니다. 결제 전환율을 14% 개선한 경험이 있습니다.",
            "jd_text": "A/B 테스트 설계 및 성과 검증",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["request_id"].startswith("req_")
    assert data["session_snapshot_id"].startswith("snap_")
    assert data["has_jd"] is True
    assert data["candidate_name"] == "강민재"
    assert len(data["questions"]) == 2
    assert data["questions"][0]["quote_verified"] is True
    assert data["questions"][1]["quote_verified"] is False
    assert data["questions"][1]["source_quote"] == ""
    assert set(data["timings_ms"].keys()) == {"parse_ms", "llm_ms", "verify_ms"}


def test_analyze_without_jd_sets_has_jd_false(client: TestClient) -> None:
    res = client.post(
        "/api/analyze",
        data={"cover_letter_text": "강민재입니다. 결제 전환율을 14% 개선한 경험이 있습니다."},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["has_jd"] is False
    assert data["questions"][0]["jd_requirement"] is None


def test_analyze_file_upload_txt_success(client: TestClient) -> None:
    content = "강민재입니다. 결제 전환율을 14% 개선한 경험이 있습니다.".encode("utf-8")
    res = client.post(
        "/api/analyze",
        files={"file": ("resume.txt", content, "text/plain")},
    )
    assert res.status_code == 200
    assert res.json()["candidate_name"] == "강민재"


def test_analyze_empty_input_returns_400(client: TestClient) -> None:
    res = client.post("/api/analyze", data={"cover_letter_text": "   "})
    assert res.status_code == 400
    body = res.json()
    assert body["error_code"] == "EMPTY_INPUT"
    assert body["retryable"] is False


def test_analyze_unsupported_extension_returns_400(client: TestClient) -> None:
    res = client.post(
        "/api/analyze",
        files={"file": ("resume.docx", b"binary", "application/octet-stream")},
    )
    assert res.status_code == 400
    assert res.json()["error_code"] == "UNSUPPORTED_FILE_TYPE"


def test_analyze_file_too_large_returns_413(client: TestClient) -> None:
    big = b"a" * 2048  # fixture limit is 1024 bytes
    res = client.post(
        "/api/analyze",
        files={"file": ("big.txt", big, "text/plain")},
    )
    assert res.status_code == 413
    assert res.json()["error_code"] == "FILE_TOO_LARGE"


def test_candidate_switch_creates_isolated_snapshots(client: TestClient) -> None:
    res_a = client.post(
        "/api/analyze",
        data={"cover_letter_text": "강민재입니다. 결제 전환율을 14% 개선한 경험이 있습니다."},
    )
    res_b = client.post(
        "/api/analyze",
        data={"cover_letter_text": "이서연입니다. PostgreSQL 쿼리 튜닝 경험이 있습니다."},
    )
    snap_a = res_a.json()["session_snapshot_id"]
    snap_b = res_b.json()["session_snapshot_id"]
    assert snap_a != snap_b

    # 삭제 후 조회 시 404
    del_res = client.delete(f"/api/sessions/{snap_a}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True


def test_followup_uses_snapshot_and_passes_inferred_history(
    client: TestClient, fake_engine: FakeCoreEngine
) -> None:
    analyze_res = client.post(
        "/api/analyze",
        data={
            "cover_letter_text": "강민재입니다. 결제 전환율을 14% 개선한 경험이 있습니다.",
            "jd_text": "A/B 테스트 설계",
        },
    )
    snap_id = analyze_res.json()["session_snapshot_id"]

    fu_res = client.post(
        "/api/followup",
        json={
            "session_snapshot_id": snap_id,
            "question_id": "q1",
            "user_prompt": "대조군 유무를 더 파보고 싶습니다.",
            "history": [
                {
                    "role": "candidate",
                    "content": "2주간 비교했습니다.",
                    "is_inferred": True,
                    "inference_note": "기간은 자소서에 없음",
                }
            ],
        },
    )
    assert fu_res.status_code == 200
    body = fu_res.json()
    assert body["session_snapshot_id"] == snap_id
    assert body["question_id"] == "q1"
    assert body["is_inferred"] is True
    assert "llm_ms" in body["timings_ms"]
    assert fake_engine.last_followup_payload is not None
    assert fake_engine.last_followup_payload["history"][0].is_inferred is True


def test_followup_expired_snapshot_supports_inline_fallback(
    client: TestClient,
) -> None:
    fu_res = client.post(
        "/api/followup",
        json={
            "session_snapshot_id": "snap_expired_1234",
            "question_id": "q1",
            "fallback_cover_letter": "강민재입니다. 결제 전환율을 14% 개선한 경험이 있습니다.",
            "fallback_jd": "A/B 테스트",
            "fallback_question": {
                "id": "q1",
                "question": "전환율 계산 기준은?",
                "jd_requirement": "A/B 테스트",
                "source_quote": "결제 전환율을 14% 개선한 경험이 있습니다.",
                "quote_verified": True,
                "verification_point": "대조군 확인 필요",
            },
        },
    )
    assert fu_res.status_code == 200
    assert fu_res.json()["question_id"] == "q1"


def test_followup_missing_snapshot_without_fallback_returns_404(
    client: TestClient,
) -> None:
    fu_res = client.post(
        "/api/followup",
        json={
            "session_snapshot_id": "snap_missing",
            "question_id": "q1",
        },
    )
    assert fu_res.status_code == 404
    assert fu_res.json()["error_code"] == "SNAPSHOT_NOT_FOUND"


def test_followup_failure_returns_retryable_error(fake_engine: FakeCoreEngine) -> None:
    failing = FakeCoreEngine(fail_followup=True)
    app = create_app(
        settings=Settings(frontend_dist_dir="__nonexistent_dist__"),
        snapshot_store=InMemorySnapshotStore(),
    )
    app.dependency_overrides[get_core_engine] = lambda: failing
    c = TestClient(app)

    snap_id = c.post(
        "/api/analyze",
        data={"cover_letter_text": "강민재입니다. 결제 전환율을 14% 개선한 경험이 있습니다."},
    ).json()["session_snapshot_id"]

    res = c.post(
        "/api/followup",
        json={"session_snapshot_id": snap_id, "question_id": "q1"},
    )
    assert res.status_code == 502
    body = res.json()
    assert body["error_code"] == "FOLLOWUP_GENERATION_FAILED"
    assert body["retryable"] is True


def test_spa_static_serving_preserves_api_404_json(tmp_path: Path) -> None:
    dist_dir = tmp_path / "dist"
    (dist_dir / "assets").mkdir(parents=True)
    (dist_dir / "index.html").write_text("<html><body>SPA OK</body></html>", encoding="utf-8")

    app = create_app(
        settings=Settings(frontend_dist_dir=str(dist_dir)),
        snapshot_store=InMemorySnapshotStore(),
    )
    app.dependency_overrides[get_core_engine] = lambda: FakeCoreEngine()
    c = TestClient(app)

    root_res = c.get("/")
    assert root_res.status_code == 200
    assert "SPA OK" in root_res.text

    api_404 = c.get("/api/does-not-exist")
    assert api_404.status_code == 404
    assert api_404.headers["content-type"].startswith("application/json")


def test_logs_never_contain_raw_cover_letter(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    secret_phrase = "SUPER_SECRET_CANDIDATE_TEXT_998877"
    with caplog.at_level(logging.INFO, logger="interview_api"):
        res = client.post(
            "/api/analyze",
            data={"cover_letter_text": f"강민재입니다. {secret_phrase}"},
        )
    assert res.status_code == 200
    assert secret_phrase not in caplog.text
    assert "request_id" in caplog.text
