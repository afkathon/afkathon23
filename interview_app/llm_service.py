"""Google Gemini API (gemini-2.5-flash) 연동 서비스.

- 지원자 페르소나 & JD 적합도/갭 분석
- 하이브리드 그라운딩 기반 가상 면접 응답 생성
- 면접 종료 후 인사팀용 검증 리포트 생성
"""

from __future__ import annotations

import json
import re
from typing import Any

from google import genai
from google.genai import types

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
            raise

    if not isinstance(parsed, dict):
        raise ValueError("JSON 응답이 객체(dict) 형식이 아닙니다.")
    return parsed


def _create_client(api_key: str) -> genai.Client:
    if not api_key or not api_key.strip():
        raise ValueError("Gemini API 키가 필요합니다. 사이드바 또는 .env에 GEMINI_API_KEY를 입력해 주세요.")
    return genai.Client(api_key=api_key.strip())


def analyze_candidate(
    api_key: str,
    cover_letter: str,
    jd: str = "",
    model: str = DEFAULT_MODEL,
) -> dict[str, Any]:
    """합격자소서와 JD를 분석해 지원자 페르소나·역량 카드 및 JD 갭 요약을 추출한다."""
    client = _create_client(api_key)

    jd_block = jd.strip() if jd and jd.strip() else "(채용 공고 미입력 — 자소서 기준으로만 직무 역량을 분석)"
    prompt = f"""당신은 시니어 테크 리크루터이자 인사 평가 전문가입니다.
아래 [합격자소서]와 [채용 공고(JD)]를 분석해 JSON으로만 응답하세요.

[합격자소서]
{cover_letter.strip()}

[채용 공고(JD)]
{jd_block}

반드시 아래 JSON 스키마를 정확히 지키고 한국어로 작성하세요:
{{
  "name": "지원자 이름 또는 '지원자'",
  "target_role": "지원 직무/포지션",
  "one_line_summary": "지원자 핵심 한 줄 요약",
  "career_summary": "경력 및 배경 1~2문장 요약",
  "tone_and_style": "자소서에서 드러나는 커뮤니케이션 스타일/말투 특징",
  "core_strengths": ["핵심 강점 1", "핵심 강점 2", "핵심 강점 3"],
  "jd_fit_score": 0,
  "jd_fit_summary": "JD 대비 적합도 요약 (JD 미입력 시 자소서 완성도 기준 요약)",
  "jd_gaps": ["JD 대비 부족하거나 자소서에 근거가 약한 항목 1", "항목 2"],
  "verification_points": ["사전 면접에서 꼭 물어봐야 할 검증 포인트 1", "포인트 2", "포인트 3"]
}}
jd_fit_score는 0~100 사이의 정수입니다."""

    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.3,
        ),
    )
    data = parse_json_response(response.text or "")
    return {
        "name": str(data.get("name") or "지원자"),
        "target_role": str(data.get("target_role") or "직무 미상"),
        "one_line_summary": str(data.get("one_line_summary") or ""),
        "career_summary": str(data.get("career_summary") or ""),
        "tone_and_style": str(data.get("tone_and_style") or ""),
        "core_strengths": list(data.get("core_strengths") or []),
        "jd_fit_score": int(data.get("jd_fit_score") or 0),
        "jd_fit_summary": str(data.get("jd_fit_summary") or ""),
        "jd_gaps": list(data.get("jd_gaps") or []),
        "verification_points": list(data.get("verification_points") or []),
    }


def generate_interview_reply(
    api_key: str,
    cover_letter: str,
    jd: str,
    persona_summary: dict[str, Any],
    history: list[dict[str, Any]],
    user_message: str,
    model: str = DEFAULT_MODEL,
) -> dict[str, Any]:
    """하이브리드 그라운딩 정책으로 지원자 1인칭 가상 면접 답변을 생성한다.

    Returns:
        {
            "reply": str,
            "is_inferred": bool,
            "inference_note": str,
            "evidence_snippet": str,
        }
    """
    client = _create_client(api_key)

    history_lines: list[str] = []
    for msg in history[-10:]:
        speaker = "면접관(인사팀)" if msg.get("role") == "user" else f"지원자({persona_summary.get('name', '지원자')})"
        history_lines.append(f"{speaker}: {msg.get('content', '')}")
    history_text = "\n".join(history_lines) if history_lines else "(첫 질문)"

    system_instruction = f"""당신은 지금 기업 인사팀과 사전 면접을 진행 중인 서류 합격자 본인입니다.
아래 [합격자소서]와 [페르소나 요약]에 완벽히 몰입하여 1인칭("저는 ~")으로 정중하고 구체적인 실무자 톤으로 답변하세요.

[핵심 규칙 — 하이브리드 그라운딩]
1. 자소서에 직접 근거가 있는 질문은 자소서의 수치·경험·툴 스택을 정확히 반영해 답변하세요. (이때 is_inferred = false)
2. 자소서에 직접 적히지 않은 심층 꼬리질문(예: 세부 알고리즘, 미기재 툴, 구체적 통계 기법 등)을 받더라도 면접 흐름이 끊기지 않게 지원자의 직무 수준과 성향에 맞춰 현실적으로 추론해 답변하세요.
   단, 이 경우 반드시 is_inferred = true로 설정하고, inference_note에 '어떤 부분이 자소서에 없어 추론했는지(실제 면접에서 무엇을 검증해야 하는지)'를 인사팀 관점에서 1문장으로 명시하세요.
3. 절대 자소서에 없는 화려한 성과나 경력을 사실인 것처럼 과장하지 마세요.

반드시 아래 JSON 형식으로만 응답하세요:
{{
  "reply": "지원자 1인칭 답변 (한국어, 3~6문장 내외로 명료하게)",
  "is_inferred": false,
  "inference_note": "is_inferred가 true일 때만 작성: 자소서 외 추론 내용 및 실제 면접 검증 포인트 (false면 빈 문자열)",
  "evidence_snippet": "답변의 근거가 된 자소서 핵심 구절 요약 (없으면 빈 문자열)"
}}"""

    user_prompt = f"""[합격자소서]
{cover_letter.strip()}

[채용 공고(JD)]
{jd.strip() if jd and jd.strip() else "(미입력)"}

[페르소나 요약]
- 이름: {persona_summary.get('name', '지원자')}
- 지원 직무: {persona_summary.get('target_role', '')}
- 말투/스타일: {persona_summary.get('tone_and_style', '')}

[이전 면접 대화]
{history_text}

[면접관(인사팀)의 새 질문]
{user_message.strip()}"""

    response = client.models.generate_content(
        model=model,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            temperature=0.5,
        ),
    )

    try:
        data = parse_json_response(response.text or "")
    except Exception:
        # JSON 파싱 실패 시 안전 폴백
        return {
            "reply": (response.text or "죄송합니다. 답변을 생성하는 중 문제가 발생했습니다.").strip(),
            "is_inferred": True,
            "inference_note": "응답 구조화 파싱에 실패하여 원문을 표시했습니다. 실제 면접에서 재확인이 필요합니다.",
            "evidence_snippet": "",
        }

    return {
        "reply": str(data.get("reply") or "").strip(),
        "is_inferred": bool(data.get("is_inferred", False)),
        "inference_note": str(data.get("inference_note") or "").strip(),
        "evidence_snippet": str(data.get("evidence_snippet") or "").strip(),
    }


def generate_interview_report(
    api_key: str,
    cover_letter: str,
    jd: str,
    persona_summary: dict[str, Any],
    history: list[dict[str, Any]],
    model: str = DEFAULT_MODEL,
) -> str:
    """면접 대화 로그와 자소서·JD·추론 플래그를 종합해 인사팀용 Markdown 리포트를 생성한다."""
    client = _create_client(api_key)

    transcript_lines: list[str] = []
    inferred_items: list[str] = []
    for idx, msg in enumerate(history, start=1):
        role = "면접관" if msg.get("role") == "user" else "지원자(AI)"
        line = f"{idx}. **{role}**: {msg.get('content', '')}"
        if msg.get("is_inferred"):
            note = msg.get("inference_note") or "자소서 외 추론 답변"
            line += f"  \n   - ⚠️ [자소서 외 추론]: {note}"
            inferred_items.append(f"- {note}")
        transcript_lines.append(line)

    transcript_text = "\n".join(transcript_lines) if transcript_lines else "(대화 내역 없음)"
    inferred_text = "\n".join(inferred_items) if inferred_items else "- 자소서 외 추론으로 표시된 항목 없음"

    prompt = f"""당신은 기업 인사팀의 채용 의사결정을 지원하는 시니어 HR 애널리스트입니다.
아래 [합격자소서], [채용 공고(JD)], [가상 면접 대화 기록], [자소서 외 추론 항목]을 종합하여
실제 대면/화상 면접 전에 면접관이 바로 참고할 수 있는 **사전 스크리닝 면접 리포트**를 Markdown으로 작성하세요.

[지원자 정보]
- 이름: {persona_summary.get('name', '지원자')}
- 지원 직무: {persona_summary.get('target_role', '')}

[합격자소서]
{cover_letter.strip()}

[채용 공고(JD)]
{jd.strip() if jd and jd.strip() else "(미입력)"}

[가상 면접 대화 기록]
{transcript_text}

[자소서 외 추론으로 플래그된 항목]
{inferred_text}

아래 목차를 반드시 포함해 간결하고 실무적으로 작성하세요:
## 1. 종합 평가 요약
## 2. 직무 역량별 평가 (강점 및 근거)
## 3. 채용 공고(JD) 대비 적합도 및 갭(Gap) 분석
## 4. 실제 면접 필수 검증 체크리스트 (자소서 외 추론 항목 포함)
- 각 항목은 `- [ ] 질문/검증 포인트 (이유)` 형식으로 작성"""

    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(temperature=0.3),
    )
    return (response.text or "리포트를 생성하지 못했습니다.").strip()
