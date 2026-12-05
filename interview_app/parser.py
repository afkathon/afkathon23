"""문서(PDF, TXT, MD)에서 텍스트를 안전하게 추출하는 파서 유틸리티."""

from __future__ import annotations

import io
from pathlib import Path
from typing import BinaryIO

from pypdf import PdfReader


SUPPORTED_EXTENSIONS = {".pdf", ".txt", ".md"}


def extract_text_from_bytes(filename: str, data: bytes) -> str:
    """업로드된 파일 바이트에서 텍스트를 추출한다.

    Args:
        filename: 원본 파일명 (확장자 판별용)
        data: 파일 바이너리 데이터

    Returns:
        정규화된 텍스트 문자열

    Raises:
        ValueError: 지원하지 않는 확장자이거나 텍스트를 추출할 수 없을 때
    """
    ext = Path(filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"지원하지 않는 파일 형식입니다: '{ext}'. "
            f"지원 형식: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
        )

    if not data:
        raise ValueError("파일 내용이 비어 있습니다.")

    if ext == ".pdf":
        return _extract_pdf_text(io.BytesIO(data))

    for encoding in ("utf-8-sig", "utf-8", "cp949", "euc-kr"):
        try:
            text = data.decode(encoding).strip()
            if text:
                return text
        except UnicodeDecodeError:
            continue

    raise ValueError("텍스트 파일의 인코딩을 해석할 수 없습니다. UTF-8로 저장해 주세요.")


def _extract_pdf_text(stream: BinaryIO) -> str:
    """PDF 스트림에서 모든 페이지의 텍스트를 추출한다."""
    reader = PdfReader(stream)
    pages: list[str] = []
    for page in reader.pages:
        page_text = (page.extract_text() or "").strip()
        if page_text:
            pages.append(page_text)

    merged = "\n\n".join(pages).strip()
    if not merged:
        raise ValueError(
            "PDF에서 텍스트를 추출하지 못했습니다. 스캔본 이미지 PDF인 경우 텍스트를 직접 붙여넣어 주세요."
        )
    return merged
