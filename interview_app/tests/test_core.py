"""parser.py 및 llm_service.py 단위 테스트."""

from __future__ import annotations

import pytest

from llm_service import parse_json_response
from parser import extract_text_from_bytes
from samples import SAMPLE_PRESETS


def test_extract_text_from_txt_and_md():
    txt = extract_text_from_bytes("resume.txt", "안녕하세요 합격자소서입니다.".encode("utf-8"))
    assert "합격자소서" in txt

    md = extract_text_from_bytes("resume.md", "# 강민재\n서비스 기획자".encode("utf-8"))
    assert "강민재" in md


def test_extract_text_unsupported_extension():
    with pytest.raises(ValueError, match="지원하지 않는 파일 형식"):
        extract_text_from_bytes("resume.docx", b"dummy")


def test_extract_text_empty_bytes():
    with pytest.raises(ValueError, match="비어 있습니다"):
        extract_text_from_bytes("empty.txt", b"")


def test_parse_json_response_plain_and_fenced():
    plain = '{"reply": "네, 맞습니다.", "is_inferred": false}'
    assert parse_json_response(plain)["reply"] == "네, 맞습니다."

    fenced = '```json\n{"reply": "추론 답변", "is_inferred": true, "inference_note": "검증 필요"}\n```'
    parsed = parse_json_response(fenced)
    assert parsed["is_inferred"] is True
    assert parsed["inference_note"] == "검증 필요"


def test_sample_presets_non_empty():
    assert len(SAMPLE_PRESETS) == 2
    for name, preset in SAMPLE_PRESETS.items():
        assert name
        assert len(preset["cover_letter"]) > 100
        assert len(preset["jd"]) > 50
