"""Google Gemini API 기반 질문 후보 생성 및 심층 꼬리질문 서비스.

- P0: 합격자소서 및 JD 기반 핵심 질문 후보 4~5개 생성 (generate_question_cards)
      (JD 유무에 따른 프롬프트 분기, 인위적 종합 점수 배제, 코드 기반 원문 대조 연동)
- P1: 특정 카드 기반 심층 꼬리질문 생성 (generate_followup)
      (선택 카드 + 고정 원문 + JD + 이전 추론 문맥 전달)
"""

from __future__ import annotations

import json
import os
import re
from typing import Any, Optional

from google import genai
from google.genai import types

from app.core.grounding import verify_and_ground_questions, verify_quote_in_text
from app.schemas import FollowUpResponse, QuestionCard

DEFAULT_MODEL = "gemini-2.5-flash"


def parse_json_response(raw_text: str) -> dict[str, Any]:
    """LLM 응답 문자열에서 JSON 객체를 안전하게 파싱한다."""
    text = (raw_text or "").strip()
    if not text:
        raise ValueError("모델 응답이 비어 있습니다.")

    # ```json ... ``` 코드 펜스 제거
    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, flags=re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        # 가장 바깥쪽 중괄호 영역 추출 시도
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            parsed = json.loads(text[start : end + 1])
        else:
            raise ValueError(f"유효한 JSON 형식을 찾을 수 없습니다: {text[:100]}...")

    if not isinstance(parsed, dict):
        raise ValueError("JSON 응답이 객체(dict) 형식이 아닙니다.")
    return parsed


def _get_api_key(api_key: Optional[str] = None) -> str:
    key = (api_key or "").strip() or os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise ValueError(
            "Gemini API 키가 설정되지 않았습니다. GEMINI_API_KEY 환경변수를 설정하거나 요청 시 전달해 주세요."
        )
    return key


def _create_client(api_key: Optional[str] = None) -> genai.Client:
    key = _get_api_key(api_key)
    return genai.Client(api_key=key)


def generate_question_cards(
    cover_letter: str,
    jd: str = "",
    api_key: Optional[str] = None,
    model: str = DEFAULT_MODEL,
) -> dict[str, Any]:
    """합격자소서와 채용공고(JD)를 분석하여 검증된 핵심 면접 질문 카드 4~5개를 생성한다.

    - JD 유무에 따라 프롬프트 분기:
      - JD 있음: 채용공고 요건과 자소서 경험을 1:1 매핑하여 검증할 질문 생성.
      - JD 없음: 자소서에 기술된 핵심 프로젝트 성과/기술 선택/수치를 파고드는 질문 생성.
    - 종합 점수(Fit score)는 인위적 왜곡을 방지하기 위해 완전 배제.
    - 코드 기반 원문 인용 대조기(verify_and_ground_questions)로 환각 인용 자동 필터링.

    Returns:
        {
            "candidate_name": str,
            "target_role": str,
            "has_jd": bool,
            "questions": list[QuestionCard]
        }
    """
    clean_cl = (cover_letter or "").strip()
    if not clean_cl:
        raise ValueError("자소서 원문 내용이 비어 있습니다.")

    clean_jd = (jd or "").strip()
    has_jd = bool(clean_jd)

    client = _create_client(api_key)

    if has_jd:
        prompt = f"""당신은 날카로운 통찰력을 가진 시니어 면접관이자 테크 리크루터입니다.
아래 [지원자 자소서]와 [채용 공고(JD)]를 면밀히 대조하여, 면접관이 실제 대면 면접에서 지원자의 진위 여부와 실무 역량을 검증할 수 있는 핵심 질문 4~5개를 생성하세요.

[핵심 작성 원칙]
1. 종합 점수나 적합도 점수는 일체 부여하지 마세요. 오직 실무 검증 질문에만 집중합니다.
2. 각 질문은 JD 요건 중 하나와 구체적으로 매핑되어야 합니다.
3. source_quote는 반드시 [지원자 자소서]에 실제로 적혀 있는 문장을 토씨 하나 바꾸지 말고 그대로 복사하여 인용하세요. 없는 문장을 지어내면 시스템에서 자동 탈락됩니다.
4. verification_point는 면접관이 이 질문을 통해 확인해야 할 맹점(수치의 기준, 기여도, 대조군 유무, 실패 대처 등)을 명확히 적으세요.

[지원자 자소서]
{clean_cl}

[채용 공고(JD)]
{clean_jd}

반드시 아래 JSON 스키마를 엄격히 준수하여 한국어로만 응답하세요:
{{
  "candidate_name": "자소서에 명시된 지원자 이름 (없으면 '지원자')",
  "target_role": "지원 직무 또는 JD 대상 포지션",
  "questions": [
    {{
      "id": "q1",
      "question": "면접관이 던질 구체적이고 날카로운 질문",
      "jd_requirement": "매핑된 JD 핵심 요구사항",
      "source_quote": "자소서 원문에 정확히 존재하는 근거 문장 그대로 복사",
      "verification_point": "자소서에 명시되지 않아 면접관이 꼭 검증해야 할 핵심 포인트"
    }}
  ]
}}"""
    else:
        prompt = f"""당신은 날카로운 통찰력을 가진 시니어 면접관이자 테크 리크루터입니다.
아래 [지원자 자소서]를 분석하여, 면접관이 실제 대면 면접에서 지원자의 실무 진위 여부와 기술적/기획적 깊이를 검증할 수 있는 핵심 질문 4~5개를 생성하세요. (채용 공고는 제공되지 않았습니다.)

[핵심 작성 원칙]
1. 종합 점수나 적합도 점수는 일체 부여하지 마세요. 오직 실무 검증 질문에만 집중합니다.
2. 각 질문의 jd_requirement는 "자소서 핵심 역량 검증" 또는 해당 경험의 역량 범주로 지정하세요.
3. source_quote는 반드시 [지원자 자소서]에 실제로 적혀 있는 문장을 토씨 하나 바꾸지 말고 그대로 복사하여 인용하세요. 없는 문장을 지어내면 시스템에서 자동 탈락됩니다.
4. verification_point는 면접관이 이 질문을 통해 확인해야 할 맹점(수치의 기준, 본인 기여도, 대조군 유무, 문제 해결 근거 등)을 명확히 적으세요.

[지원자 자소서]
{clean_cl}

반드시 아래 JSON 스키마를 엄격히 준수하여 한국어로만 응답하세요:
{{
  "candidate_name": "자소서에 명시된 지원자 이름 (없으면 '지원자')",
  "target_role": "자소서에서 파악되는 지원 직무",
  "questions": [
    {{
      "id": "q1",
      "question": "면접관이 던질 구체적이고 날카로운 질문",
      "jd_requirement": "자소서 역량 검증",
      "source_quote": "자소서 원문에 정확히 존재하는 근거 문장 그대로 복사",
      "verification_point": "자소서에 명시되지 않아 면접관이 꼭 검증해야 할 핵심 포인트"
    }}
  ]
}}"""

    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2,
        ),
    )

    data = parse_json_response(response.text or "")
    raw_questions = data.get("questions") or []

    # QuestionCard 객체 생성 (기본 id 보정)
    cards: list[QuestionCard] = []
    for idx, item in enumerate(raw_questions, start=1):
        if not isinstance(item, dict):
            continue
        card_id = str(item.get("id") or f"q{idx}")
        cards.append(
            QuestionCard(
                id=card_id,
                question=str(item.get("question") or "").strip(),
                jd_requirement=str(
                    item.get("jd_requirement") or ("자소서 역량 검증" if not has_jd else "")
                ).strip(),
                source_quote=str(item.get("source_quote") or "").strip(),
                verification_point=str(item.get("verification_point") or "").strip(),
            )
        )

    # 코드 기반 원문 인용 엄격 대조 적용
    grounded_cards = verify_and_ground_questions(clean_cl, cards)

    return {
        "candidate_name": str(data.get("candidate_name") or "지원자").strip(),
        "target_role": str(data.get("target_role") or "직무 미상").strip(),
        "has_jd": has_jd,
        "questions": grounded_cards,
    }


def generate_followup(
    card: QuestionCard,
    cover_letter: str,
    jd: str = "",
    history: Optional[list[dict[str, Any]]] = None,
    api_key: Optional[str] = None,
    model: str = DEFAULT_MODEL,
) -> FollowUpResponse:
    """특정 질문 카드에 대해 한 단계 더 깊이 파고드는 P1 꼬리질문을 생성한다.

    - 선택한 질문 카드, 고정된 자소서 원문, 채용공고, 이전 질문 맥락을 함께 전달.
    - 지원자의 예상 답변이나 자소서 기재 범위를 넘어선 심층 추론 여부(is_inferred)를 감지하여 플래그.
    """
    clean_cl = (cover_letter or "").strip()
    if not clean_cl:
        raise ValueError("자소서 원문 내용이 비어 있습니다.")

    client = _create_client(api_key)

    history_summary = ""
    if history:
        items: list[str] = []
        for h in history[-5:]:
            q = h.get("question") or h.get("followup_question") or ""
            items.append(f"- {q}")
        if items:
            history_summary = "\n[이전 파보기 내역]\n" + "\n".join(items)

    prompt = f"""당신은 날카로운 면접관입니다. 아래 기준 질문에 대해 지원자가 답변했을 때, 다음 단계로 파고들어야 할 심층 꼬리질문(Follow-up question) 1개를 생성하세요.

[기준 질문 카드]
- 질문 ID: {card.id}
- 기준 질문: {card.question}
- 관련 요건: {card.jd_requirement}
- 자소서 원문 인용: {card.source_quote or '(인용 없음)'}
- 기존 검증 포인트: {card.verification_point}
{history_summary}

[지원자 자소서 원문]
{clean_cl}

[채용 공고(JD)]
{jd.strip() if jd and jd.strip() else '(미입력)'}

[꼬리질문 생성 원칙]
1. 단순 반복이 아닌, '기술적 세부사항', '수치/성과 계산의 대조군/기준', '실패 시의 대안 의사결정', '팀 내 본인의 순수 기여도'를 집요하게 파고드는 질문을 만드세요.
2. 이 꼬리질문이 자소서에 적히지 않은 미기재 영역(예: 특정 알고리즘, 세부 통계 공식, 미언급 툴 스택 등)을 검증하기 위한 것이라면 is_inferred = true로 설정하고, inference_note에 면접관이 주의할 점을 적으세요. 자소서에 기재된 내용 안에서의 세부 확인이라면 is_inferred = false로 설정하세요.
3. 관련된 추가 자소서 인용문이 있다면 source_quote에 정확히 복사해 넣으세요 (없으면 빈 문자열).

반드시 아래 JSON 스키마로만 응답하세요:
{{
  "followup_question": "심층 꼬리질문 문장",
  "intent": "이 꼬리질문을 던지는 면접관의 의도",
  "verification_point": "실제 대면 면접 시 검증해야 할 핵심 사항",
  "is_inferred": false,
  "inference_note": "is_inferred가 true일 때 작성: 자소서에 없어 추론·확인이 필요한 이유",
  "source_quote": "관련된 자소서 원문 인용구 (없으면 빈 문자열)"
}}"""

    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.3,
        ),
    )

    data = parse_json_response(response.text or "")
    raw_quote = str(data.get("source_quote") or "").strip()
    is_verified, valid_quote = verify_quote_in_text(clean_cl, raw_quote) if raw_quote else (False, "")

    return FollowUpResponse(
        question_id=card.id,
        followup_question=str(data.get("followup_question") or "").strip(),
        intent=str(data.get("intent") or "").strip(),
        verification_point=str(data.get("verification_point") or "").strip(),
        is_inferred=bool(data.get("is_inferred", False)),
        inference_note=str(data.get("inference_note") or "").strip(),
        source_quote=valid_quote if is_verified else "",
        quote_verified=is_verified,
    )
