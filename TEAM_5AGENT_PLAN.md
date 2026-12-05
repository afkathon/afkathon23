# 자소서 기반 면접 준비 앱 — 5인 에이전트 병렬 구현 계획

## Goal Description
`interview-prototype-plan.md`의 요구사항과 기존 커밋 `fbf0dd6`([interview_app/](interview_app/))의 파서·Gemini 연동을 기반으로, **면접관이 1분 안에 자소서·JD 기반 핵심 질문 3개와 근거가 담긴 면접지를 완성**할 수 있는 **React(Vite) + FastAPI 단일 컨테이너 앱**을 **5명의 에이전트가 파일 충돌 없이 병렬 개발**할 수 있도록 역할과 인터페이스를 분할합니다.

---

## User Review Required

> [!IMPORTANT]
> **공유 계약(Contract-First) 선확정**
> 5명의 에이전트가 동시에 작업해도 충돌하지 않도록, 구현 시작 전 **API 입출력 스키마(`AnalyzeResponse`, `QuestionCard`, `FollowUpResponse`)와 디렉터리 소유권**을 고정합니다. 아래 역할 분할과 폴더 구조에 동의하시면 바로 에이전트별 실행을 시작할 수 있습니다.

> [!NOTE]
> **기존 `interview_app/` 보존 정책**
> 기존 Streamlit 프로토타입(`interview_app/`)은 레퍼런스로 유지하고, 새 웹앱은 `web_app/` (`web_app/backend/`, `web_app/frontend/`) 하위에 구성합니다. (`parser.py`, `samples.py` 로직은 `web_app/backend/`로 이관·고도화)

---

## Architecture & 5-Agent Ownership Map

```mermaid
flowchart TB
    subgraph Shared["Phase 0 · 공유 계약 (API & JSON 스키마 고정)"]
        C[QuestionCard / AnalyzeResponse / FollowUpResponse 스키마]
    end

    subgraph Parallel["Phase 1 · 5인 에이전트 병렬 구현 (파일 소유권 완전 분리)"]
        A1["Agent 1 · Backend Core & Grounding\nbackend/app/core/\n(파서, 원문 인용 대조, Gemini 분석/꼬리질문)"]
        A2["Agent 2 · FastAPI Server & Obs\nbackend/app/main.py, schemas.py\n(REST API, 세션 스냅샷, 타이밍 로그, 정적 서빙)"]
        A3["Agent 3 · Sample JSON & QA Suite\nfrontend/public/samples/, tests/\n(검증된 PM/BE 샘플 JSON, 자동화 테스트)"]
        A4["Agent 4 · Frontend Core & State\nfrontend/src/store/, api/, Landing, Upload, Card\n(자료 고정/초기화 상태관리, 업로드, 질문 카드)"]
        A5["Agent 5 · Sheet UX & Deploy\nfrontend/src/components/Sheet, MobileBar, Dockerfile, CI\n(면접지 내보내기, 반응형, 단일 컨테이너/Cloud Run)"]
    end

    subgraph Integrate["Phase 2 · 통합 검증 & 데모 리허설"]
        I["pytest + vitest + docker build\n샘플 1초 / 선택 0.5초 / 분석 10초 / 1분 플로우 검증"]
    end

    Shared --> A1 & A2 & A3 & A4 & A5
    A1 & A2 & A3 & A4 & A5 --> Integrate
```

---

## Shared API & Data Contract (Phase 0)

모든 에이전트가 공통으로 참조하는 핵심 데이터 모델입니다.

```json
// POST /api/analyze 응답 (및 정적 샘플 JSON 동일 구조)
{
  "request_id": "req_20261205_xxxx",
  "session_snapshot_id": "snap_xxxx",
  "is_sample": false,
  "has_jd": true,
  "candidate_name": "강민재",
  "target_role": "IT 서비스 기획자 (PM)",
  "questions": [
    {
      "id": "q1",
      "question": "결제 전환율 14% 개선은 어떤 기준으로 계산했고, 화면 변경의 효과를 다른 요인과 어떻게 구분했나요?",
      "jd_requirement": "A/B 테스트 설계 및 통계적 성과 검증 경험",
      "source_quote": "이를 바탕으로 화면 흐름과 안내 문구 개선안을 정리해 제안했고, 실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.",
      "quote_verified": true,
      "verification_point": "자소서에는 상대 개선율인지, 비교 기간은 얼마인지, 대조군을 뒀는지가 기재되어 있지 않다."
    }
  ],
  "timings_ms": { "parse_ms": 42, "llm_ms": 3820, "verify_ms": 3 }
}
```

---

## Proposed Changes — 5-Agent Role Breakdown

### Agent 1: Backend Core & Grounding Engine
**담당 범위:** 문서 파싱, 코드 기반 원문 인용 대조(Ground-Truth Verification), Gemini 질문 후보/꼬리질문 생성  
**소유 경로:** `web_app/backend/app/core/`

- #### [NEW] `web_app/backend/app/core/parser.py`
  - 기존 [interview_app/parser.py](interview_app/parser.py) 이관 및 정규화(공백/줄바꿈 통일) 보강.
- #### [NEW] `web_app/backend/app/core/grounding.py`
  - **원문 인용 코드 대조기**: 모델이 반환한 `source_quote`가 고정된 자소서 원문에 실제 존재하는지 정규화 매칭으로 검증.
  - 원문에 없는 문장은 `source_quote = ""`, `quote_verified = false`로 강제 처리하고, 검증 불가 사유를 `verification_point`에 보강.
- #### [NEW] `web_app/backend/app/core/llm_service.py`
  - **P0 질문 후보 4~5개 생성 (`generate_question_cards`)**: JD 유무에 따라 프롬프트 분기(JD 있으면 요건 매핑, 없으면 자소서 경험 중심). **종합 점수 제거**.
  - **P1 꼬리질문 생성 (`generate_followup`)**: 선택한 카드 1건 + 고정된 원문 + 이전 추론 표시(`is_inferred`)를 문맥에 함께 전달.

---

### Agent 2: FastAPI Server, Snapshot & Observability
**담당 범위:** FastAPI 엔드포인트, Pydantic v2 스키마, 요청 ID/단계별 타이밍 로깅, 단일 컨테이너 정적 파일 서빙  
**소유 경로:** `web_app/backend/app/main.py`, `web_app/backend/app/schemas.py`, `web_app/backend/app/middleware.py`, `web_app/backend/requirements.txt`

- #### [NEW] `web_app/backend/app/schemas.py`
  - `QuestionCard`, `AnalyzeResponse`, `FollowUpRequest`, `FollowUpResponse` Pydantic 모델 정의.
- #### [NEW] `web_app/backend/app/main.py`
  - `GET /healthz`: 헬스체크.
  - `POST /api/analyze`: Multipart(`file` 또는 `cover_letter_text`, `jd_text`) 수신 → `parse_ms` / `llm_ms` / `verify_ms` 측정 → `session_snapshot_id` 발급 후 반환.
  - `POST /api/followup`: 특정 카드의 `이 질문 더 파보기` 요청 처리(실패 시 구조화된 에러 코드 반환).
  - 프로덕션 빌드 시 `frontend/dist` 정적 파일 및 SPA fallback 서빙.
- #### [NEW] `web_app/backend/app/middleware.py`
  - 요청별 `request_id` 발급 및 구조화 로그(`request_id`, `stage`, `duration_ms`, `error_type`) 출력.

---

### Agent 3: Sample Data, Prompt QA & Automated Test Suite
**담당 범위:** API 키 없이 1초 내 체험 가능한 검증된 샘플 JSON 제작, 백엔드/프런트엔드 자동화 테스트 및 리허설 체크리스트  
**소유 경로:** `web_app/frontend/public/samples/`, `web_app/backend/tests/`, `web_app/docs/QA_REHEARSAL.md`

- #### [NEW] `web_app/frontend/public/samples/pm_sample.json`
  - 기획안의 핵심 데모 카드(*"결제 전환율 14% 개선..."*)를 포함한 PM 샘플 5문항 + 원문/JD JSON (`is_sample: true`, 모든 `source_quote` 100% 원문 일치 검증 완료).
- #### [NEW] `web_app/frontend/public/samples/backend_sample.json`
  - 백엔드 개발자(이서연) 샘플 5문항 JSON.
- #### [NEW] `web_app/backend/tests/test_grounding_and_api.py`
  - 고정(Mock) 모델 응답 기반 자동화 테스트:
    1. 원문에 없는 인용문 자동 제거 (`quote_verified == False`)
    2. JD 미입력 시 정상 분기 (`has_jd == False`)
    3. 꼬리질문 요청 시 이전 추론 표시 전달 확인
    4. 파일 파싱 오류 및 빈 입력 예외 처리

---

### Agent 4: Frontend Core UI & State Consistency
**담당 범위:** React + TypeScript + Vite + Tailwind + shadcn/ui 기반 앱 초기화, 자료 고정/초기화 상태관리, 랜딩·업로드·질문 카드 UI  
**소유 경로:** `web_app/frontend/package.json`, `web_app/frontend/src/types/`, `web_app/frontend/src/store/`, `web_app/frontend/src/api/`, `web_app/frontend/src/components/Landing*`, `Upload*`, `QuestionCard*`

- #### [NEW] `web_app/frontend/src/store/interviewStore.ts`
  - **자료 일관성 보장**: 새 지원자(샘플/직접 업로드) 시작 시 `sessionSnapshotId` 갱신과 함께 기존 질문·선택·꼬리질문·면접지 **전면 초기화**.
  - 분석 실패 시 입력 폼(`coverLetter`, `jd`)은 보존하여 즉시 재시도 가능.
  - P1 꼬리질문 실패/지연 시에도 기존 선택 카드(`selectedIds`)와 면접지 상태 보존.
- #### [NEW] `web_app/frontend/src/components/LandingView.tsx`
  - 첫 화면 2개 진입점: **`샘플로 체험하기`** (클릭 1회로 `pm_sample.json` 즉시 로드) / **`내 자료로 시작하기`**.
  - 업로드 영역에 *"문서가 외부 AI 모델로 전송됩니다"* 안내 문구 명시.
- #### [NEW] `web_app/frontend/src/components/UploadPanel.tsx`
  - `문서 추출 중` → `질문 생성 중` 상태 단계별 표시 및 실패 시 재시도 버튼.
- #### [NEW] `web_app/frontend/src/components/QuestionCard.tsx`
  - 질문, 관련 JD 요건 배지, 펼침식 `근거 보기`(검증된 원문 인용), `확인할 점`, 선택 토글, P1 `이 질문 더 파보기` 버튼.

---

### Agent 5: Interview Sheet UX, Responsive Layout & Single-Container Deployment
**담당 범위:** 데스크톱 2컬럼/모바일 하단 고정 바 반응형 레이아웃, 면접지 복사/Markdown 다운로드, 단일 컨테이너 Dockerfile & CI/CD  
**소유 경로:** `web_app/frontend/src/App.tsx`, `web_app/frontend/src/components/InterviewSheet.tsx`, `web_app/frontend/src/components/MobileSelectionBar.tsx`, `web_app/Dockerfile`, `.github/workflows/ci.yml`

- #### [NEW] `web_app/frontend/src/components/InterviewSheet.tsx`
  - 선택한 질문(최대 3개 권장, `N/3`) 요약 패널.
  - 근거(원문 인용)·관련 JD 요건·확인할 점·꼬리질문을 포함한 **클립보드 복사** 및 **Markdown(`.md`) 다운로드**.
- #### [NEW] `web_app/frontend/src/components/MobileSelectionBar.tsx`
  - 모바일 하단 고정 바(`선택한 질문 2/3 보기`) 및 시트 드로어 닫기 시 직전 카드 스크롤 위치 복원.
- #### [NEW] `web_app/Dockerfile`
  - Multi-stage 빌드: Stage 1(`node:20-alpine`로 `vite build`) → Stage 2(`python:3.12-slim` + FastAPI가 `frontend/dist`와 `/api/*`를 단일 포트로 서빙, Cloud Run 즉시 배포 가능).
- #### [NEW] `.github/workflows/ci.yml`
  - PR/Push 시 자동 실행: `pytest` (Backend) → `npm run build` & `vitest` (Frontend) → `docker build` 검증.

---

## Verification Plan

### Automated Tests
1. **Backend (Agent 1·2·3)**
   ```powershell
   cd web_app/backend
   pytest -v
   ```
   - 인용 불일치 제거, JD 유무 분기, 지원자 교체 스냅샷 분리, 꼬리질문 추론 플래그 전달 검증.
2. **Frontend (Agent 4·5)**
   ```powershell
   cd web_app/frontend
   npm test
   npm run build
   ```
   - 지원자 A→B 교체 시 A의 질문/선택 잔존 없음, 꼬리질문 실패 시 선택 보존, 면접지 Markdown 출력 포맷 검증.
3. **Container Build (Agent 5)**
   ```powershell
   docker build -t interview-prep-app ./web_app
   ```

### Manual Verification (데모 시나리오 & 성능 목표)
1. **샘플 체험 (목표 1초 이내)**: 첫 화면에서 `샘플로 체험하기` 클릭 → API 키 없이 PM 샘플 5문항 즉시 표시 확인.
2. **근거 펼치기 & 선택 (목표 0.5초 이내)**: *"결제 전환율 14% 개선"* 카드의 `근거 보기` 펼침 → 질문 3개 선택 → 우측(모바일 하단 바) 선택 수 즉시 갱신 확인.
3. **면접지 내보내기 (목표 전체 1분 이내)**: 복사 및 `.md` 다운로드 파일에 질문·원문 인용·JD 요건·확인할 점 포함 확인.
4. **직접 업로드 & 꼬리질문 (목표 10초 이내)**: PDF/TXT 업로드 → `문서 추출` → `질문 생성` 단계 표시 → `이 질문 더 파보기` 동작 및 실패 시 기존 선택 보존 확인.

