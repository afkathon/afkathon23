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
from app.schemas import (
    FollowUpResponse,
    LiveFollowUpResponse,
    LiveFollowUpSuggestion,
    LiveQuestionRecord,
    LiveQuestionSummaryItem,
    LiveSummaryResponse,
    LiveThreadTurn,
    QuestionCard,
)

DEFAULT_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")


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


_DIRECTION_LABELS: dict[str, str] = {
    "evidence": "근거 파고들기",
    "blindspot": "맹점·모순 확인",
    "expansion": "실무 확장",
}


def generate_live_followups(
    card: QuestionCard,
    answer_memo: str,
    cover_letter: str = "",
    jd: str = "",
    thread: Optional[list[LiveThreadTurn]] = None,
    api_key: Optional[str] = None,
    model: str = DEFAULT_MODEL,
) -> LiveFollowUpResponse:
    """실시간 면접 중 지원자의 실제 답변 메모를 바탕으로 2~3개 방향별 꼬리질문을 제안한다."""
    clean_answer = (answer_memo or "").strip()
    if not clean_answer and not (thread and any(t.answer_memo.strip() for t in thread)):
        raise ValueError("지원자 답변 메모를 먼저 입력해 주세요.")

    clean_cl = (cover_letter or "").strip()
    clean_jd = (jd or "").strip()
    client = _create_client(api_key)

    thread_lines: list[str] = []
    if thread:
        for idx, turn in enumerate(thread[-6:], start=1):
            thread_lines.append(
                f"{idx}. [{turn.direction_label}] 꼬리질문: {turn.followup_question}\n"
                f"   지원자 답변 메모: {turn.answer_memo.strip() or '(미입력)'}"
            )
    thread_block = "\n[지금까지 진행한 꼬리질문 스레드]\n" + "\n".join(thread_lines) if thread_lines else ""

    prompt = f"""당신은 실제 면접 현장에서 면접관을 보조하는 실시간 시니어 코파일럿입니다.
면접관이 지원자에게 아래 질문을 던졌고, 지원자의 답변 메모가 기록되었습니다.
답변의 모호한 점, 자소서 원문과의 차이/모순, 실무 확장 가능성을 기준으로 **서로 다른 방향의 실시간 꼬리질문 3개**를 즉시 제안하세요.

[기준 질문]
- 질문: {card.question}
- 관련 요건: {card.jd_requirement or '(미지정)'}
- 자소서 원문 인용: {card.source_quote or '(없음)'}
- 핵심 검증 포인트: {card.verification_point or '(없음)'}

[지원자 답변 메모 (기준 질문)]
{clean_answer or '(아래 스레드 답변 참고)'}
{thread_block}

[지원자 자소서 원문]
{clean_cl if clean_cl else '(미제공 - 즉석 질문 등)'}

[채용 공고(JD)]
{clean_jd if clean_jd else '(미입력)'}

[작성 원칙]
1. 반드시 아래 3가지 direction을 각각 1개씩 포함해 총 3개를 제안하세요:
   - "evidence" (근거 파고들기): 답변 속 수치·기여도·의사결정 근거를 구체적으로 검증
   - "blindspot" (맹점·모순 확인): 답변에서 빠진 대조군·실패 사례·자소서 원문과의 간극 확인
   - "expansion" (실무 확장): 같은 문제를 더 큰 규모/제약 조건/우리 팀 상황에 적용했을 때의 대처 확인
2. 이미 [꼬리질문 스레드]에서 물어본 질문과 중복되지 않게 한 단계 더 깊이 파고드세요.
3. 자소서 원문에 없는 영역을 추론해 묻는 경우 is_inferred = true로 설정하고 inference_note에 유의점을 적으세요.
4. 자소서 원문에 관련 근거 문장이 있으면 source_quote에 토씨 하나 바꾸지 말고 그대로 복사하세요 (없으면 빈 문자열).
5. 질문은 면접관이 현장에서 바로 읽고 물어볼 수 있도록 간결하고 자연스러운 구어체 1~2문장으로 작성하세요.

반드시 아래 JSON 스키마로만 응답하세요:
{{
  "suggestions": [
    {{
      "direction": "evidence",
      "followup_question": "면접관이 바로 던질 수 있는 꼬리질문",
      "intent": "이 질문을 추천하는 이유 (1문장)",
      "verification_point": "답변에서 확인해야 할 핵심 기준",
      "is_inferred": false,
      "inference_note": "",
      "source_quote": ""
    }}
  ]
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
    raw_suggestions = data.get("suggestions") or []

    suggestions: list[LiveFollowUpSuggestion] = []
    valid_directions = ("evidence", "blindspot", "expansion")
    for idx, item in enumerate(raw_suggestions[:3], start=1):
        if not isinstance(item, dict):
            continue
        q_text = str(item.get("followup_question") or "").strip()
        if not q_text:
            continue
        raw_dir = str(item.get("direction") or "").strip().lower()
        direction = raw_dir if raw_dir in valid_directions else valid_directions[(idx - 1) % 3]
        raw_quote = str(item.get("source_quote") or "").strip()
        is_verified, valid_quote = (
            verify_quote_in_text(clean_cl, raw_quote) if (raw_quote and clean_cl) else (False, "")
        )
        suggestions.append(
            LiveFollowUpSuggestion(
                id=f"sug_{card.id}_{idx}",
                direction=direction,  # type: ignore[arg-type]
                direction_label=_DIRECTION_LABELS[direction],
                followup_question=q_text,
                intent=str(item.get("intent") or "").strip(),
                verification_point=str(item.get("verification_point") or "").strip(),
                is_inferred=bool(item.get("is_inferred", False)),
                inference_note=str(item.get("inference_note") or "").strip(),
                source_quote=valid_quote if is_verified else "",
                quote_verified=is_verified,
            )
        )

    if not suggestions:
        raise ValueError("실시간 꼬리질문 제안을 생성하지 못했습니다. 다시 시도해 주세요.")

    return LiveFollowUpResponse(
        question_id=card.id,
        suggestions=suggestions,
    )


_VERIFICATION_KO: dict[str, str] = {
    "sufficient": "충분",
    "needs_followup": "보완필요",
    "unverified": "미검증",
}


def generate_live_summary(
    candidate_name: str,
    target_role: str,
    records: list[LiveQuestionRecord],
    cover_letter: str = "",
    jd: str = "",
    total_elapsed_sec: int = 0,
    api_key: Optional[str] = None,
    model: str = DEFAULT_MODEL,
) -> LiveSummaryResponse:
    """실시간 면접 종료 시 답변 메모·꼬리질문·검증 상태를 종합해 점수 없는 근거 중심 리포트를 생성한다."""
    if not records:
        raise ValueError("요약할 면접 기록이 없습니다.")

    client = _create_client(api_key)

    record_blocks: list[str] = []
    for idx, rec in enumerate(records, start=1):
        thread_text = ""
        if rec.thread:
            turns = [
                f"    - [{t.direction_label}] Q: {t.followup_question} / A: {t.answer_memo.strip() or '(메모 없음)'}"
                for t in rec.thread
            ]
            thread_text = "\n  * 진행한 꼬리질문:\n" + "\n".join(turns)
        record_blocks.append(
            f"[문항 {idx}] (ID: {rec.question_id}, 상태: {rec.status}, 검증: {_VERIFICATION_KO.get(rec.verification_state, '미검증')}, 소요: {rec.elapsed_sec}초)\n"
            f"  * 질문: {rec.question}\n"
            f"  * 관련 요건: {rec.jd_requirement or '(없음)'}\n"
            f"  * 검증 포인트: {rec.verification_point or '(없음)'}\n"
            f"  * 지원자 답변 메모: {rec.answer_memo.strip() or '(답변 메모 없음)'}"
            f"{thread_text}"
        )

    minutes = total_elapsed_sec // 60
    seconds = total_elapsed_sec % 60

    prompt = f"""당신은 객관적이고 날카로운 시니어 면접 기록 정리 전문가입니다.
아래 실시간 면접 기록을 바탕으로, 면접관이 채용 의사결정 회의에서 바로 활용할 수 있는 **근거 중심 면접 요약 리포트**를 작성하세요.

[지원자 정보]
- 성명: {candidate_name}
- 지원 직무: {target_role}
- 총 면접 소요 시간: {minutes}분 {seconds}초

[채용 공고(JD) 요약 참고]
{(jd or '').strip()[:1500] if jd and jd.strip() else '(미입력)'}

[문항별 실제 면접 기록]
{chr(10).join(record_blocks)}

[작성 원칙 - 반드시 준수]
1. 인위적인 종합 점수, 퍼센트 적합도, 합격/불합격 단정 표현은 일체 사용하지 마세요.
2. 오직 면접관이 기록한 답변 메모와 꼬리질문 내용, 검증 상태에 근거하여 사실 위주로 정리하세요.
3. 기록되지 않은 내용을 추측해서 지원자의 역량으로 단정하지 말고, 미확인 영역은 risks_and_gaps에 명시하세요.
4. question_summaries에는 입력된 모든 문항(question_id 일치)을 빠짐없이 포함하세요.

반드시 아래 JSON 스키마로만 응답하세요:
{{
  "overall_summary": "면접 전체 흐름과 핵심 검증 결과를 객관적으로 요약한 2~3문장 (점수 금지)",
  "verified_strengths": [
    "답변 근거로 확인된 구체적 강점 1",
    "답변 근거로 확인된 구체적 강점 2"
  ],
  "risks_and_gaps": [
    "추가 검증이 필요한 리스크 또는 미검증 영역 1",
    "추가 검증이 필요한 리스크 또는 미검증 영역 2"
  ],
  "question_summaries": [
    {{
      "question_id": "q1",
      "key_takeaway": "지원자 답변 및 꼬리질문 대응의 핵심 요약 (1~2문장)",
      "evidence_note": "검증 상태에 대한 근거 또는 보완 필요 포인트"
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
    raw_q_map: dict[str, dict[str, Any]] = {}
    for item in data.get("question_summaries") or []:
        if isinstance(item, dict) and item.get("question_id"):
            raw_q_map[str(item["question_id"])] = item

    q_summaries: list[LiveQuestionSummaryItem] = []
    for rec in records:
        matched = raw_q_map.get(rec.question_id, {})
        q_summaries.append(
            LiveQuestionSummaryItem(
                question_id=rec.question_id,
                question=rec.question,
                verification_state=rec.verification_state,
                key_takeaway=str(matched.get("key_takeaway") or "").strip()
                or (rec.answer_memo.strip()[:120] if rec.answer_memo.strip() else "답변 메모가 기록되지 않았습니다."),
                evidence_note=str(matched.get("evidence_note") or "").strip(),
            )
        )

    strengths = [str(s).strip() for s in (data.get("verified_strengths") or []) if str(s).strip()]
    risks = [str(r).strip() for r in (data.get("risks_and_gaps") or []) if str(r).strip()]

    return LiveSummaryResponse(
        overall_summary=str(data.get("overall_summary") or "").strip()
        or "면접 기록을 기반으로 문항별 검증 결과가 정리되었습니다.",
        verified_strengths=strengths,
        risks_and_gaps=risks,
        question_summaries=q_summaries,
    )
