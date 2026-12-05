"""코드 기반 원문 인용 대조기 (Ground-Truth Quote Verification Engine).

LLM이 반환한 `source_quote`가 실제 고정된 자소서 원문에 존재하는지
공백/문장부호 정규화 서브스트링 매칭으로 엄밀하게 대조 검증한다.
원문에 존재하지 않는 환각 인용은 강제로 제거(`source_quote = ""`, `quote_verified = False`)하고
면접관이 면접 시 확인해야 할 `verification_point`에 검증 사유를 보강한다.
"""

from __future__ import annotations

import re
from typing import Any

from app.schemas import QuestionCard

# 문장부호 및 특수기호 제거용 정규식
_PUNCTUATION_RE = re.compile(r"[\s\.,?!'\"`“”‘’\(\)\[\]\{\}<>:;~·\-_\/\\|%#@&*+=^\n\r\t]+")


def normalize_for_matching(text: str) -> str:
    """공백, 줄바꿈, 특수기호, 대소문자 차이를 제거하여 순수 글자열로 압축한다."""
    if not text:
        return ""
    return _PUNCTUATION_RE.sub("", text.lower())


def verify_quote_in_text(source_text: str, quote: str, min_char_len: int = 6) -> tuple[bool, str]:
    """자소서 원문에 인용구(quote)가 실제로 존재하는지 검증한다.

    Args:
        source_text: 고정된 자소서 원문
        quote: 모델이 제시한 원문 인용구
        min_char_len: 최소 유효 인용 글자 수 (너무 짧은 단어의 오매칭 방지)

    Returns:
        (검증_성공_여부, 유효한_인용구)
    """
    clean_quote = (quote or "").strip()
    clean_source = (source_text or "").strip()

    if not clean_quote or not clean_source:
        return False, ""

    norm_quote = normalize_for_matching(clean_quote)
    if len(norm_quote) < min_char_len:
        # 너무 짧은 단어(예: '개선', '성공')는 인용문으로 불인정
        return False, ""

    # 1. 원문 직접 포함 여부 (fast-path)
    if clean_quote in clean_source:
        return True, clean_quote

    # 2. 공백 및 줄바꿈 차이 정규화 매칭
    collapsed_quote = " ".join(clean_quote.split())
    collapsed_source = " ".join(clean_source.split())
    if collapsed_quote in collapsed_source:
        return True, clean_quote

    # 3. 특수기호/따옴표/대소문자 정규화 서브스트링 매칭
    norm_source = normalize_for_matching(clean_source)
    if norm_quote in norm_source:
        return True, clean_quote

    return False, ""


def verify_and_ground_questions(
    cover_letter: str,
    questions: list[QuestionCard | dict[str, Any]],
) -> list[QuestionCard]:
    """질문 목록의 각 source_quote를 자소서 원문과 대조하여 그라운딩 상태를 확정한다.

    원문에 없는 인용문은:
    - source_quote = ""
    - quote_verified = False
    - verification_point에 '[원문 인용 불일치: 제시된 근거가 자소서 원문에서 확인되지 않음]' 문구 보강

    Args:
        cover_letter: 고정된 자소서 원문
        questions: 검증할 QuestionCard 객체 또는 dict 목록

    Returns:
        엄격하게 그라운딩된 QuestionCard 객체 리스트
    """
    grounded_cards: list[QuestionCard] = []

    for item in questions:
        if isinstance(item, dict):
            card = QuestionCard(**item)
        else:
            card = item.model_copy()

        raw_quote = card.source_quote or ""
        is_verified, valid_quote = verify_quote_in_text(cover_letter, raw_quote)

        if is_verified:
            card.source_quote = valid_quote
            card.quote_verified = True
        else:
            original_point = card.verification_point.strip()
            unverified_tag = "[원문 인용 불일치: 제시된 근거가 자소서 원문에서 확인되지 않음]"
            if original_point:
                if unverified_tag not in original_point:
                    card.verification_point = f"{unverified_tag} {original_point}"
            else:
                card.verification_point = (
                    f"{unverified_tag} 자소서에 구체적 근거 문장이 명시되어 있는지 면접 시 직접 확인 필요."
                )
            card.source_quote = ""
            card.quote_verified = False

        grounded_cards.append(card)

    return grounded_cards
