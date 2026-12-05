"""Unit tests for document parsing and normalization."""

import pytest
from app.core.parser import extract_text_from_bytes, normalize_text


def test_normalize_text_crlf_and_spaces():
    raw = "안녕하세요.\r\n\r\n\r\n\r\n이것은    테스트\t\t입니다.\r\n  끝.  "
    normalized = normalize_text(raw)
    assert "\r" not in normalized
    assert "이것은 테스트 입니다." in normalized
    assert "\n\n\n" not in normalized
    assert normalized.endswith("끝.")


def test_normalize_text_invisible_characters():
    # zero-width spaces (\u200b) and BOM (\ufeff)
    raw = "\ufeff이름: 강민재\u200b\u200c, 직무: PM"
    normalized = normalize_text(raw)
    assert "\ufeff" not in normalized
    assert "\u200b" not in normalized
    assert normalized == "이름: 강민재, 직무: PM"


def test_extract_text_from_txt():
    content = "지원동기:\n혁신적인 B2B 결제 서비스를 만들고 싶습니다.".encode("utf-8")
    result = extract_text_from_bytes("cover_letter.txt", content)
    assert "B2B 결제 서비스" in result


def test_extract_text_from_cp949():
    content = "한글 인코딩 테스트입니다.".encode("cp949")
    result = extract_text_from_bytes("resume.txt", content)
    assert "한글 인코딩 테스트입니다." in result


def test_extract_text_unsupported_extension():
    with pytest.raises(ValueError, match="지원하지 않는 파일 형식"):
        extract_text_from_bytes("doc.docx", b"dummy")


def test_extract_text_empty_bytes():
    with pytest.raises(ValueError, match="파일 내용이 비어 있습니다"):
        extract_text_from_bytes("empty.txt", b"   ")
