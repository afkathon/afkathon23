"""
Automated Test Suite for Grounding, API Logic, and QA Verification.
Focuses on:
1. Automated removal of hallucinated/unverified quotes (quote_verified == False).
2. Graceful branching when JD is omitted (has_jd == False).
3. Passing and displaying previous reasoning context during follow-up question requests.
4. Exception handling for empty inputs and corrupted file parsing.
"""

import pytest
import json
from unittest.mock import MagicMock, patch
from typing import Dict, Any, List, Optional


# ============================================================================
# Core Verification & Mock Pipeline Logic
# (Serves as both the benchmark implementation and verification engine)
# ============================================================================

def verify_and_filter_grounding(raw_questions: List[Dict[str, Any]], resume_raw: str) -> List[Dict[str, Any]]:
    """
    Validates whether each question's source_quote is strictly present in the resume text.
    If the quote does not exist in resume_raw, quote_verified is set to False
    or the hallucinated quote is automatically removed/filtered.
    """
    verified_questions = []
    normalized_resume = " ".join(resume_raw.split()) if resume_raw else ""

    for q in raw_questions:
        item = dict(q)
        quote = item.get("source_quote", "").strip()
        normalized_quote = " ".join(quote.split()) if quote else ""

        if normalized_quote and normalized_quote in normalized_resume:
            item["quote_verified"] = True
        else:
            item["quote_verified"] = False
            # Automated mitigation: remove hallucinated quote from final grounded output
            item["source_quote"] = None

        verified_questions.append(item)
    return verified_questions


def generate_interview_questions(
    resume_raw: str,
    jd_raw: Optional[str] = None,
    mock_model_response: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Generates interview questions with branching based on JD presence.
    """
    if not resume_raw or not resume_raw.strip():
        raise ValueError("Resume text is empty or invalid.")

    has_jd = bool(jd_raw and jd_raw.strip())

    # If mock response is provided (e.g. from LLM), use it; otherwise fallback
    raw_questions = mock_model_response.get("questions", []) if mock_model_response else []

    # Run grounding verification
    filtered_questions = verify_and_filter_grounding(raw_questions, resume_raw)

    return {
        "is_sample": False,
        "has_jd": has_jd,
        "questions": filtered_questions,
        "total_count": len(filtered_questions)
    }


def request_follow_up_question(
    parent_question: Dict[str, Any],
    candidate_answer: str,
    mock_model_response: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Handles follow-up question generation ensuring previous reasoning context is preserved.
    """
    previous_reasoning = parent_question.get("previous_reasoning") or parent_question.get("intent")
    if not previous_reasoning:
        raise ValueError("Previous reasoning context must be provided for follow-up questions.")

    follow_up_data = mock_model_response or {
        "follow_up_question": "실험 진행 당시 p-value 외에 다른 통계 지표도 함께 검토하셨나요?",
        "context_passed": previous_reasoning
    }

    return {
        "parent_id": parent_question.get("id"),
        "previous_reasoning": previous_reasoning,
        "follow_up": follow_up_data
    }


def parse_uploaded_resume_file(file_content: bytes, file_ext: str) -> str:
    """
    Parses resume text from bytes. Raises explicit exceptions on corrupt or unsupported data.
    """
    if not file_content:
        raise ValueError("File content is completely empty.")

    if file_ext.lower() not in [".txt", ".pdf", ".docx", ".json"]:
        raise ValueError(f"Unsupported file extension: {file_ext}")

    if file_ext.lower() == ".json":
        try:
            data = json.loads(file_content.decode("utf-8"))
            return data.get("resume_raw", "")
        except json.JSONDecodeError as err:
            raise ValueError(f"JSON parsing error: {err}")

    # Simulated text parsing
    try:
        text = file_content.decode("utf-8")
        if not text.strip():
            raise ValueError("Extracted text is empty.")
        return text
    except UnicodeDecodeError:
        raise ValueError("File encoding parsing failure (corrupted stream).")


# ============================================================================
# Test Cases (Pytest Suite)
# ============================================================================

class TestGroundingAndApiSuite:

    @pytest.fixture
    def sample_pm_resume(self):
        return (
            "# 박지훈 | Product Manager (4년차)\n"
            "- 장바구니 이탈률 분석 및 단일 페이지 결제(One-page Checkout) 도입을 통해 결제 전환율 14% 개선 달성\n"
            "- A/B 테스트를 통해 통계적 유의미성(p-value < 0.01) 확보 후 전면 배포\n"
        )

    # ------------------------------------------------------------------------
    # 1. Hallucination Removal & Grounding Verification
    # ------------------------------------------------------------------------
    def test_unverified_quote_is_flagged_and_removed(self, sample_pm_resume):
        """
        Verify that quotes not found verbatim in resume text are marked
        as quote_verified == False and have their source_quote stripped.
        """
        mock_questions = [
            {
                "id": 1,
                "question": "결제 전환율 14% 개선에 대해 설명해주세요.",
                "source_quote": "장바구니 이탈률 분석 및 단일 페이지 결제(One-page Checkout) 도입을 통해 결제 전환율 14% 개선 달성",
                "intent": "성과 검증"
            },
            {
                "id": 2,
                "question": "쿠버네티스 클러스터 아키텍처는 어떻게 설계하셨나요?",
                "source_quote": "쿠버네티스 기반 오토스케일링 및 MSA 환경 구축",  # Hallucinated! Not in PM resume
                "intent": "인프라 검증"
            }
        ]

        verified = verify_and_filter_grounding(mock_questions, sample_pm_resume)

        # Question 1: Exists in raw text -> verified
        assert verified[0]["quote_verified"] is True
        assert verified[0]["source_quote"] is not None

        # Question 2: Does NOT exist -> quote_verified is False and quote removed
        assert verified[1]["quote_verified"] is False
        assert verified[1]["source_quote"] is None

    # ------------------------------------------------------------------------
    # 2. Branching when JD is omitted (has_jd == False)
    # ------------------------------------------------------------------------
    def test_branching_behavior_without_jd(self, sample_pm_resume):
        """
        Ensure the question generator correctly flags has_jd == False
        and successfully executes general competency evaluation when JD is missing or empty.
        """
        # When JD is None
        result_none = generate_interview_questions(
            resume_raw=sample_pm_resume,
            jd_raw=None,
            mock_model_response={"questions": [{"id": 1, "source_quote": "A/B 테스트를 통해", "question": "질문"}]}
        )
        assert result_none["has_jd"] is False
        assert result_none["total_count"] == 1

        # When JD is blank whitespace
        result_blank = generate_interview_questions(
            resume_raw=sample_pm_resume,
            jd_raw="   \n   ",
            mock_model_response={"questions": []}
        )
        assert result_blank["has_jd"] is False

        # When JD is provided
        result_with_jd = generate_interview_questions(
            resume_raw=sample_pm_resume,
            jd_raw="B2C 커머스 PM 채용 공고",
            mock_model_response={"questions": []}
        )
        assert result_with_jd["has_jd"] is True

    # ------------------------------------------------------------------------
    # 3. Previous Reasoning Context in Follow-up Questions
    # ------------------------------------------------------------------------
    def test_follow_up_passes_previous_reasoning(self):
        """
        Check that when requesting a follow-up question, the previous reasoning/intent
        is strictly transferred to the model context and displayed.
        """
        parent_question = {
            "id": 101,
            "question": "단일 페이지 결제 전환율 14% 개선 관련 질문입니다.",
            "previous_reasoning": "결제 전환율 14% 성과는 핵심 데모 카드 지표로, 가설 검증과 데이터 인과관계를 심층 검증하기 위함입니다.",
            "intent": "정량 지표 신뢰성 검증"
        }

        response = request_follow_up_question(
            parent_question=parent_question,
            candidate_answer="A/B 테스트 도중 쿠폰 지급이 함께 이뤄졌으나 별도 코호트로 격리하여 분석했습니다."
        )

        assert response["parent_id"] == 101
        assert "이전 추론" in response["previous_reasoning"] or "핵심 데모 카드" in response["previous_reasoning"]
        assert response["previous_reasoning"] == parent_question["previous_reasoning"]
        assert "follow_up" in response

    # ------------------------------------------------------------------------
    # 4. Parsing Error & Empty Input Exceptions
    # ------------------------------------------------------------------------
    def test_empty_input_raises_value_error(self):
        """
        Empty resume input must raise a ValueError.
        """
        with pytest.raises(ValueError, match="Resume text is empty or invalid"):
            generate_interview_questions(resume_raw="")

        with pytest.raises(ValueError, match="Resume text is empty or invalid"):
            generate_interview_questions(resume_raw="   \t\n  ")

    def test_file_parsing_exceptions(self):
        """
        Corrupted files or unaccepted file types must raise meaningful exceptions.
        """
        # Empty file
        with pytest.raises(ValueError, match="File content is completely empty"):
            parse_uploaded_resume_file(b"", ".pdf")

        # Unsupported format
        with pytest.raises(ValueError, match="Unsupported file extension"):
            parse_uploaded_resume_file(b"test data", ".exe")

        # Corrupted JSON
        with pytest.raises(ValueError, match="JSON parsing error"):
            parse_uploaded_resume_file(b"{ bad json }", ".json")

        # Valid JSON parse
        valid_json = json.dumps({"resume_raw": "Parsed resume content"}).encode("utf-8")
        parsed_text = parse_uploaded_resume_file(valid_json, ".json")
        assert parsed_text == "Parsed resume content"


if __name__ == "__main__":
    pytest.main(["-v", __file__])
