"""Core business logic package for document parsing, grounding verification, and LLM services."""

from app.core.grounding import verify_and_ground_questions, verify_quote_in_text
from app.core.llm_service import (
    generate_followup,
    generate_question_cards,
    parse_json_response,
)
from app.core.parser import extract_text_from_bytes, normalize_text

__all__ = [
    "extract_text_from_bytes",
    "normalize_text",
    "verify_and_ground_questions",
    "verify_quote_in_text",
    "generate_question_cards",
    "generate_followup",
    "parse_json_response",
]
