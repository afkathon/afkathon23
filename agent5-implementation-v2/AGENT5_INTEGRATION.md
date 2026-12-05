# Agent 5 — 구현 및 인수인계 (2026-12-05)

TEAM_5AGENT_PLAN.md의 Agent 5 소유 파일 5개를 구현했다. 실제 팀 Git 저장소는 제공되지 않았으므로 독립 검증용 샘플을 `agent5-preview/`에 따로 두었다. 이 폴더는 팀 저장소에 병합할 필요가 없으며, 실제 Agent 1~4 대신 사용하는 가상 테스트 데이터다. 실사용 서비스 또는 Gemini 분석 결과가 아니다.

## 1. 팀 저장소에 적용할 파일

- `web_app/frontend/src/App.tsx` — 데스크톱 2컬럼, 모바일 레이아웃, 스냅샷 변경 시 드로어 재생성
- `web_app/frontend/src/components/InterviewSheet.tsx` — 선택 순서 보존, 3개 권장, 원문 검증 여부, JD, 확인할 점, 꼬리질문, 복사·UTF-8 Markdown 다운로드
- `web_app/frontend/src/components/MobileSelectionBar.tsx` — 모바일 고정 바, 모달 드로어, Escape, 포커스 및 스크롤 복원
- `web_app/Dockerfile` — Node 20 / Python 3.12 멀티스테이지, non-root, PORT 지원
- `.github/workflows/ci.yml` — pytest, npm build/test, Docker build, 컨테이너 /healthz 및 / 확인

기존 파일이 있다면 덮어쓰지 말고 병합한다. 기존 `interview_app/` 및 Agent 1~4 소유 파일을 수정하지 않았다.

## 2. 독립 검증용 프런트엔드 실행 (API 키 불필요)

ZIP을 풀고 PowerShell에서:

```powershell
cd agent5-preview
npm install
npm run dev
```

브라우저에서 http://127.0.0.1:5173 (Vite 출력 포트 우선) 접속. 질문 3개 선택, 꼬리질문 생성/실패 테스트, 면접지 복사/다운로드, 지원자 전환, 모바일 화면을 확인할 수 있다. 샘플은 고정 데이터다. 이 환경에서는 npm registry DNS가 차단되어 `npm install`/`vite build`를 실제로 수행하지 못했다. 대신 TypeScript transpile 및 설치되어 있던 React 19.1.1 런타임을 사용한 Chromium 인라인 테스트로 UI를 실행 검증했다. 로컬에서는 일반 Vite 경로를 사용한다.

## 3. 실제 Agent 4 연결

`App.tsx`는 `InterviewLayout`이라는 이름으로 export하며 기본 export도 같은 레이아웃이다. 실제 `main.tsx`가 `<App />`을 렌더링한다면 Store를 읽는 App 래퍼를 **App.tsx 내부에서** 연결해야 한다. 다음 예시의 변수와 액션은 실제 Store/컴포넌트 계약으로 치환한다.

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

- `selectedIds`: string[] (Set이면 Array.from). 3개 권장 정책이며 4개 이상을 임의 제거하지 않는다.
- `followupsByQuestionId`: Record<string, SheetFollowUp[]>; 상세 FollowUpResponse 계약이 없으므로 실제 응답에서 매핑한다. question, is_inferred, source_quote?, quote_verified?를 지원한다.
- 이전 스냅샷의 데이터가 새 스냅샷에 도착하는 문제를 Store에서 차단한다. UI는 주어진 현재 스냅샷의 데이터를 표시한다. 독립 샘플은 상태 초기화를 구현했으나 실제 Agent 4 Store는 미검증이다.
- `buildInterviewMarkdown(data)`는 복사와 다운로드에서 공통으로 사용되는 순수 함수다. Agent 3 테스트에서 import할 수 있다.

## 4. 통합 빌드 및 실행

팀 저장소 루트에서:

```powershell
cd web_app/backend
python -m pip install -r requirements.txt pytest httpx
python -m pytest -v
cd ../frontend
npm ci  # lockfile 미생성 시 npm install
npm run build
npm test -- --run
cd ../..
docker build -t interview-prep-app ./web_app
docker run --rm -p 127.0.0.1:8080:8080 interview-prep-app
```

Agent 2가 `app.main:app`, `/healthz`, `/app/frontend/dist` 정적 SPA 서빙을 제공해야 한다. `curl.exe -f http://127.0.0.1:8080/healthz` 및 브라우저 `/`를 확인한다. 키는 빌드에 포함하지 않고 외부 env 파일 또는 승인된 비밀 저장소에서 런타임에 주입한다.

Cloud Run 배포는 GCP 프로젝트와 권한을 확인한 후 진행:

```powershell
gcloud run deploy interview-prep-app --source ./web_app --project YOUR_PROJECT_ID --region asia-northeast3 --port 8080 --no-allow-unauthenticated
```

비용 및 권한, API 키/Vertex AI 환경변수는 Agent 1·2와 합의한다. Docker/GCP 도구가 없고 프로젝트도 제공되지 않아 실제 배포는 수행하지 않았다.

## 5. 실제 검증 결과

| 검사 | 결과 |
|---|---|
| TSX 3개 및 독립 샘플 transpile | PASS (전체 타입 검사 아님) |
| CI YAML 구문 | PASS |
| 데스크톱 질문 3개 선택, 미검증 인용 숨김 | PASS |
| 꼬리질문 반영/실패 시 선택 보존 | PASS (샘플 상태) |
| 복사 fallback 내용 | PASS (execCommand 대역으로 내용 검사, 실제 OS 클립보드 미검증) |
| 실제 Markdown 다운로드 (데스크톱/모바일) | PASS, 복사 내용과 동일 |
| 모바일 드로어 열기/닫기, Escape, 스크롤 복원 | PASS |
| 지원자 전환 및 JD 없음, 재사용 질문 ID의 꼬리질문 제거 | PASS (샘플 상태) |
| 브라우저 JS 런타임 오류 | 없음 (샘플 플로우) |
| 실제 팀 Store/API, Vite 전체 빌드, pytest, Docker, Cloud Run | 미검증 |

브라우저 테스트는 외부 URL/localhost 탐색이 제한되어 페이지에 컴파일한 코드를 인라인으로 주입하는 방식으로 실행했다. 실제 화면 캡처와 다운로드 파일은 패키지의 evidence 폴더에 포함했다. 실서비스의 응답 시간 목표 및 1분 내 플로우는 팀 통합 이후 측정해야 한다.
