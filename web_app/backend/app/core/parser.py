"""문서(PDF, TXT, MD)에서 텍스트를 안전하게 추출하고 정규화하는 파서 유틸리티."""

from __future__ import annotations

import io
import re
from pathlib import Path
from typing import BinaryIO

from pypdf import PdfReader


SUPPORTED_EXTENSIONS = {".pdf", ".txt", ".md"}

# 특수 공백/보이지 않는 문자 (zero-width space, BOM 등)
_INVISIBLE_CHARS_RE = re.compile(r"[\u200b\u200c\u200d\ufeff\u202a-\u202e]")
# 연속된 가로 공백(스페이스, 탭)을 단일 스페이스로
_HORIZONTAL_WHITESPACE_RE = re.compile(r"[^\S\r\n]+")
# 3개 이상의 연속 줄바꿈을 2개로 통일
_MULTI_NEWLINE_RE = re.compile(r"\n{3,}")


def normalize_text(text: str) -> str:
    """추출된 텍스트의 줄바꿈, 공백, 비가시 문자를 표준화한다.

    Args:
        text: 원본 텍스트 문자열

    Returns:
        정규화된 텍스트 (줄바꿈 LF 통일, 불필요한 연속 공백 및 빈 줄 제거)
    """
    if not text:
        return ""

    # 1. 줄바꿈 LF로 통일
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")

    # 2. 비가시 특수문자 제거
    normalized = _INVISIBLE_CHARS_RE.sub("", normalized)

    # 3. 라인별 양끝 공백 제거 및 행 내 연속 공백 축소
    lines: list[str] = []
    for line in normalized.split("\n"):
        cleaned_line = _HORIZONTAL_WHITESPACE_RE.sub(" ", line).strip()
        lines.append(cleaned_line)

    joined = "\n".join(lines)

    # 4. 3개 이상 연속 줄바꿈을 2개로 압축
    joined = _MULTI_NEWLINE_RE.sub("\n\n", joined)

    return joined.strip()


def extract_text_from_bytes(filename: str, data: bytes) -> str:
    """업로드된 파일 바이트에서 텍스트를 추출하고 정규화한다.

    Args:
        filename: 원본 파일명 (확장자 판별용)
        data: 파일 바이너리 데이터

    Returns:
        정규화된 텍스트 문자열

    Raises:
        ValueError: 지원하지 않는 확장자이거나 텍스트를 추출할 수 없을 때
    """
    if not filename or not filename.strip():
        raise ValueError("파일명이 지정되지 않았습니다.")

    ext = Path(filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"지원하지 않는 파일 형식입니다: '{ext}'. "
            f"지원 형식: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
        )

    if not data or len(data.strip()) == 0:
        raise ValueError("파일 내용이 비어 있습니다.")

    if ext == ".pdf":
        raw_text = _extract_pdf_text(io.BytesIO(data))
    else:
        raw_text = _extract_plain_text(data)

    normalized = normalize_text(raw_text)
    if not normalized:
        raise ValueError("파일에서 추출된 유효한 텍스트가 없습니다.")

    return normalized


def _extract_pdf_text(stream: BinaryIO) -> str:
    """PDF 스트림에서 모든 페이지의 텍스트를 안전하게 추출한다."""
    try:
        reader = PdfReader(stream)
    except Exception as exc:
        raise ValueError(f"PDF 파일을 열 수 없습니다: 손상되었거나 암호화된 파일일 수 있습니다 ({exc})") from exc

    if not reader.pages:
        raise ValueError("PDF 파일에 페이지가 없습니다.")

    pages: list[str] = []
    for idx, page in enumerate(reader.pages, start=1):
        try:
            page_text = page.extract_text() or ""
            if page_text.strip():
                pages.append(page_text.strip())
        except Exception:
            # 개별 페이지 추출 실패 시 건너뜀
            continue

    merged = "\n\n".join(pages).strip()
    if not merged:
        raise ValueError(
            "PDF에서 텍스트를 추출하지 못했습니다. 스캔본 이미지 PDF인 경우 텍스트를 직접 복사하여 입력해 주세요."
        )
    return merged


def _extract_plain_text(data: bytes) -> str:
    """바이트 데이터에서 다양한 인코딩을 시도하여 텍스트를 추출한다."""
    encodings = ("utf-8-sig", "utf-8", "cp949", "euc-kr", "latin-1")
    for encoding in encodings:
        try:
            decoded = data.decode(encoding).strip()
            if decoded:
                return decoded
        except UnicodeDecodeError:
            continue

    raise ValueError("텍스트 파일의 인코딩을 해석할 수 없습니다. UTF-8로 저장해 주세요.")
