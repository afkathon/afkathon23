# 합격자소서 기반 가상 면접 앱 (Streamlit 프로토타입) 구현 계획

## Goal Description
기업 인사팀이 서류 합격자의 **합격자소서**와 **채용 공고(JD)**를 입력해, 실제 면접 전 지원자의 AI 페르소나와 가상 면접을 진행하고 직무 역량·검증 포인트를 파악할 수 있는 **Streamlit 대화형 프로토타입**을 구축합니다.

---

## Proposed Changes

### 1. 설계 문서 및 계획서 (`interview_app/docs/`)
- `docs/DESIGN.md`: 서비스 목적, 하이브리드 그라운딩 정책, 아키텍처 다이어그램, 디렉터리 구조 정리.
- `docs/IMPLEMENTATION_PLAN.md`: 본 구현 계획서.

### 2. Streamlit 프로토타입 (`interview_app/`)
- `requirements.txt`: `streamlit`, `google-genai`, `pypdf`, `python-dotenv`, `pytest`.
- `.env.example`: `GEMINI_API_KEY=` 템플릿.
- `samples.py`: 내장 샘플 프리셋 2종 (서비스 기획자 PM 강민재 + JD, 백엔드 개발자 이서연 + JD).
- `parser.py`: `PDF` (`pypdf`), `TXT`, `MD` 파일 및 직접 입력 텍스트 추출 유틸리티.
- `llm_service.py`: `gemini-2.5-flash` 기반 3가지 기능:
  1. `analyze_candidate(cover_letter, jd)` → 페르소나·역량 카드 + JD 적합도/갭 JSON 추출.
  2. `generate_interview_reply(...)` → 하이브리드 그라운딩 응답 JSON (`reply`, `is_inferred`, `inference_note`, `evidence_snippet`).
  3. `generate_interview_report(...)` → 직무 역량 요약 + JD 갭 + 실제 면접 필수 검증 체크리스트 Markdown 리포트 생성.
- `app.py`: Streamlit 메인 앱 (사이드바 입력/페르소나 카드, 메인 채팅 + `[자소서 외 추론 — 실제 면접 검증 필요]` 배지, 면접 종료 리포트 및 다운로드).
- `tests/test_core.py`: `parser.py` 및 `llm_service.py` 단위 테스트.

---

## Verification Plan

### Automated Tests
```powershell
cd D:\01_IDEA\AFK\interview_app
.\.venv\Scripts\pytest -v
.\.venv\Scripts\python -c "import app, llm_service, parser, samples; print('All modules imported successfully')"
```

### Manual Verification
1. `.\.venv\Scripts\streamlit run app.py` 실행 후 브라우저 접속.
2. 샘플 프리셋 로드 → 페르소나·역량 카드 및 JD 갭 요약 확인.
3. 자소서 기반 질문 → 자연스러운 1인칭 답변 확인.
4. 자소서 외 심층 질문 → 추론 답변 + `[자소서 외 추론 — 실제 면접 검증 필요]` 배지 확인.
5. 면접 종료 리포트 생성 및 Markdown 다운로드 확인.
