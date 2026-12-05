# Agent 5 — 통합 인수인계

TEAM_5AGENT_PLAN.md 기준 소유 파일 5개만 제공한다. 이 패키지는 팀 저장소의 소스 전체가 아니라 Agent 5의 구현 초안이다. 기존 Streamlit 및 Agent 1~4 파일은 변경하지 않는다. 실제 저장소의 `App.tsx` 및 CI가 이미 존재할 경우 덮어쓰지 말고 병합한다.

## Antigravity 실행 프롬프트

당신은 Agent 5 (Interview Sheet UX, Responsive Layout & Single-Container Deployment)다. TEAM_5AGENT_PLAN.md와 현재 저장소를 읽고 첨부된 Agent 5 코드 초안을 통합하라. 현재 브랜치의 실제 상태 및 계약을 우선한다. 다른 에이전트 파일은 수정하지 말고, 필요한 변경은 통합 담당자에게 정확한 파일명/인터페이스와 함께 보고하라.

소유 파일은 다음 다섯 개뿐이다.
- web_app/frontend/src/App.tsx
- web_app/frontend/src/components/InterviewSheet.tsx
- web_app/frontend/src/components/MobileSelectionBar.tsx
- web_app/Dockerfile
- .github/workflows/ci.yml

1. Agent 4의 실제 store, types, LandingView, UploadPanel, QuestionCard, React 진입점(main.tsx)을 읽어 연결한다. App.tsx의 기본 export가 기존 진입점과 호환되도록 App.tsx 내부에서 연결하라. 상태를 이중으로 만들지 말고, 현재 session_snapshot_id에 속한 선택 및 꼬리질문만 사용한다. 선택 순서와 상태는 store를 따르고, 질문 3개 권장(N/3) 표시를 유지한다. 기존 store에 제한 정책이 있으면 존중한다.
2. 면접지에 선택 질문, 관련 JD 요건, 검증된 원문 근거, 확인할 점, 꼬리질문 및 추론 여부를 표시한다. quote_verified=false인 원문은 노출하지 않는다. JD 미입력 및 꼬리질문 실패에서도 정상 동작한다. 복사 및 UTF-8 Markdown 다운로드를 제공한다.
3. 데스크톱 900px 이상 좌우 2컬럼, 모바일 하단 고정 바와 시트 드로어, 닫기 시 포커스 및 이전 스크롤 복원. 새 지원자 시작 시 이전 드로어 및 면접지 제거.
4. Agent 2의 app.main:app, /healthz, /api/* 및 정적 SPA 서빙 경로를 확인하라. Dockerfile의 Node 20 빌드/Python 3.12 실행, PORT 환경변수, 0.0.0.0 바인딩을 유지한다. 실제 빌드에 필요한 소스/설정만 COPY하고 .env와 키는 이미지에 포함하지 않는다. 패키지 매니저가 실제 계약과 다르면 Docker/CI를 조정한다. 기존 CI가 있으면 덮어쓰지 말고 보존한다.
5. pytest, npm run build, npm test (Vitest 비-watch 모드), docker build 및 실행 후 /healthz와 / 확인. 실제 저장소에서 가능한 테스트를 실행하고 실패 및 미검증을 구분하라. 모바일 뷰포트에서 선택, 드로어 열기/닫기, 복사/다운로드, 지원자 전환을 검증하라. Agent 3에 Markdown 포맷 자동 테스트 추가를 요청할 수 있으나 소유 파일은 침범하지 마라.
6. 완료 시 변경 파일, 실제 실행 명령 및 결과, 통합 장애와 타 에이전트 요청사항을 보고하라. 다른 에이전트의 커밋을 덮어쓰거나 git reset --hard, 강제 push하지 마라. 배포는 승인된 GCP 프로젝트와 환경변수 확인 후 수행하라.

## 계약: App.tsx 통합

실제 store를 보지 못했으므로 이 초안의 App은 props 기반 레이아웃이다. 현재 main.tsx가 `<App />`를 렌더링한다면 **그대로는 연결되지 않는다**. 실제 저장소에서 App.tsx 내부에 store를 읽는 기본 App을 추가하고, 제공된 App 레이아웃 함수를 `InterviewLayout` 등으로 바꾸어 사용한다. 예시 (변수는 실제 인터페이스에 맞춰 치환):

```tsx
<InterviewLayout
  sheet={analysis ? {
    sessionSnapshotId: analysis.session_snapshot_id,
    candidateName: analysis.candidate_name,
    targetRole: analysis.target_role,
    hasJd: analysis.has_jd,
    questions: analysis.questions,
    selectedIds: currentSnapshotSelectedIds,
    followupsByQuestionId: currentSnapshotFollowups,
    onRemove: toggleSelection,
  } : null}
>
  {existingLandingUploadOrQuestionCards}
</InterviewLayout>
```

- `selectedIds`: string[] (Set이면 Array.from으로 변환)
- `followupsByQuestionId`: Record<string, SheetFollowUp[]>; 계획서에 상세 FollowUpResponse가 없으므로 실제 응답과 매핑 필요. `SheetFollowUp`은 question, is_inferred, source_quote?, quote_verified?를 지원. 응답에 추론 여부가 없으면 미표시로 유지한다.
- 스냅샷 초기화와 늦게 도착한 꼬리질문 차단은 Agent 4 store 책임이다. App은 전달받은 현재 스냅샷을 표시한다.
- `buildInterviewMarkdown(data)`는 순수 함수이며 복사 및 다운로드에 동일하게 사용한다. Agent 3 테스트에서 직접 import 가능.
- 3개 권장으로 구현했으며 4개 이상을 몰래 삭제하지 않는다. 하드 제한은 Agent 4와 합의 후 store에서 적용.

## 로컬 통합 검증

저장소 루트에서 (PowerShell):

```powershell
cd web_app/backend
python -m pip install -r requirements.txt pytest httpx
python -m pytest -v
cd ../frontend
npm ci  # lockfile 없으면 npm install
npm run build
npm test -- --run
cd ../..
docker build -t interview-prep-app ./web_app
docker run --rm -p 127.0.0.1:8080:8080 interview-prep-app
```

별도 터미널에서 `curl.exe -f http://127.0.0.1:8080/healthz` 및 `curl.exe -f http://127.0.0.1:8080/`. 실제 Gemini 환경변수는 Agent 1/2와 확인하여 `docker run --env-file <저장소 외부의 env 파일>`을 사용할 것. 샘플 플로우와 헬스체크는 키 없이 동작하는지 확인.

## Cloud Run (선택, 배포 전 프로젝트 및 비밀변수 계약 확인)

```powershell
gcloud config set project YOUR_PROJECT_ID
gcloud run deploy interview-prep-app --source ./web_app --region asia-northeast3 --port 8080 --no-allow-unauthenticated
```

비용/권한 및 Cloud Build/Artifact Registry 설정 필요. 실제 자소서 처리 시 공개 배포보다 인증된 접근을 권장하며 비밀키는 Secret Manager 또는 행사에서 승인된 방식으로 주입한다. 이 패키지는 배포를 수행하지 않는다.

## 검증 범위

현재 팀 저장소, Agent 4의 실제 store와 React 의존성, Docker 런타임이 제공되지 않았다. 따라서 아래 로컬 검사만 수행 가능하며 통합 빌드/CI/Cloud Run 성공을 보장하지 않는다. Dockerfile은 계획서의 Vite 표준 index.html, config 파일, src/public 및 backend/app 구조를 전제로 한다. 실제 파일 구성에 맞춰 조정한다.

실행 결과: TypeScript 3개 파일 구문 transpile PASS (전체 타입 검사 아님), Markdown 함수 테스트 PASS (선택 순서/중복 제거/검증 인용/미제공 JD/AI 추론/빈 선택), CI YAML 파싱 PASS. React 렌더링, 전체 Vite 빌드, 실제 클립보드/다운로드/모바일 브라우저, Docker 빌드 및 배포는 미검증.
