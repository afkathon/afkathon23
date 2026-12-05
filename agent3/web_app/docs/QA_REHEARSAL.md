# Agent 3: QA Rehearsal & Verification Checklist

본 문서는 **API 키 없이 1초 내 체험 가능한 검증된 샘플 데이터셋**, **그라운딩(Grounding) 100% 무오류 검증**, **백엔드/프런트엔드 자동화 테스트** 및 **최종 발표/시연 리허설 체크리스트**를 정의합니다.

---

## 1. 개요 및 담당 범위 (Scope)

- **소유 경로**:
  - `web_app/frontend/public/samples/`
    - `pm_sample.json`: 기획안 핵심 데모 카드("결제 전환율 14% 개선...") 포함 PM 5문항 + 원문/JD
    - `backend_sample.json`: 백엔드 개발자(이서연) 5문항 + 분산락/카프카/대용량 DB 원문/JD
  - `web_app/backend/tests/`
    - `test_grounding_and_api.py`: Mock 기반 고정 응답 테스트, 할루시네이션 인용문 제거, JD 누락 분기, 꼬리질문 추론 보존, 파싱 예외 처리
  - `web_app/docs/QA_REHEARSAL.md`: 전체 리허설 및 품질 보증 가이드

---

## 2. 1초 내 체험 샘플 (Instant Sample Mode) 검증

외부 LLM API 호출 없이 즉시 UI 렌더링 및 인터랙션을 시연할 수 있도록 정적 샘플 데이터셋을 제공합니다.

### 2.1 PM 샘플 (`pm_sample.json`)
- **타깃 페르소나**: 커머스 Growth PM (박지훈, 4년차)
- **핵심 데모 카드**:
  > *"장바구니 이탈률 분석 및 단일 페이지 결제(One-page Checkout) 도입을 통해 결제 전환율 14% 개선 달성"*
- **Grounding 일치율**: `100%` (원문 이력서 내 텍스트와 문자열 완전 일치)
- **확인 항목**:
  1. `is_sample: true` 플래그 확인
  2. 질문 1번 카드에 14% 전환율 지표 및 세부 가설 검증 질문 출력 확인
  3. 질문 2번 카드에 p-value < 0.01 통계 검증 질문 출력 확인
  4. 질문별 `previous_reasoning` 및 `follow_up_hint` 카드 표시 여부

### 2.2 백엔드 개발자 샘플 (`backend_sample.json`)
- **타깃 페르소나**: 핀테크 백엔드 엔지니어 (이서연, 3년차)
- **핵심 기술 키워드**:
  - Redis 분산 락(Redisson) + 비관적 락 3,000 TPS 정합성 보장
  - Apache Kafka 기반 이벤트 드리븐 구조 응답 지연 81% 단축
  - PostgreSQL 5,000만 건 파티셔닝 & 복합 인덱스 Slow Query 튜닝
- **Grounding 일치율**: `100%` (원문 이력서 내 텍스트와 완전 일치)

---

## 3. 그라운딩(Grounding) 100% 검증 체크포인트

AI 질문 생성 시 발생할 수 있는 허위 인용(Hallucination)을 원천 차단하기 위한 3단계 필터링 체계:

| 단계 | 검증 대상 | 통과 기준 (Pass Criteria) | 예외 처리 동작 |
| :--- | :--- | :--- | :--- |
| **Stage 1** | `source_quote` 존재 유무 | 원문 이력서(resume_raw) 내 부분문자열 존재 | 존재하지 않을 경우 `quote_verified = False` |
| **Stage 2** | 인용문 정규화 비교 | 공백 정규화 후 100% 포함 여부 | 미일치 시 `source_quote = None`으로 자동 제거 |
| **Stage 3** | JD 유무 분기 | `has_jd` 여부 확인 | JD 미입력 시 일반 역량 중심 질문으로 정상 분기 |

---

## 4. 백엔드 자동화 테스트 스위트 (`test_grounding_and_api.py`)

로컬 환경 및 CI 파이프라인에서 다음 명령어로 즉시 검증할 수 있습니다.

```bash
# 가상환경 활성화 후 테스트 실행
cd web_app/backend
pytest tests/test_grounding_and_api.py -v
```

### 테스트 케이스 구성:
1. `test_unverified_quote_is_flagged_and_removed`: 원문에 없는 왜곡된 인용문 발생 시 자동 감지 및 제거
2. `test_branching_behavior_without_jd`: JD 미입력(None 또는 공백) 시 `has_jd == False`로 정상 분기 처리
3. `test_follow_up_passes_previous_reasoning`: 꼬리질문 요청 시 이전 질문의 추론 맥락(`previous_reasoning`)이 손실 없이 인계되는지 확인
4. `test_empty_input_raises_value_error`: 빈 입력값 전달 시 명확한 `ValueError` 예외 처리
5. `test_file_parsing_exceptions`: 손상된 파일/미지원 포맷 업로드 시 적절한 에러 메시지 반환

---

## 5. 실전 시연 / 리허설 체크리스트 (Rehearsal Runbook)

### D-Day 데모 3분 시연 시나리오

1. **[00:00 ~ 00:30] 인스턴트 샘플 로딩 (API 무의존)**
   - 메인 화면에서 `[PM 샘플 체험하기]` 버튼 클릭.
   - **체크포인트**: 1초 이내에 로딩 인디케이터 없이 바로 5문항 카드가 로드되는지 확인.
   - **체크포인트**: 첫 번째 카드에 *"결제 전환율 14% 개선..."* 인용문 뱃지가 초록색(Verified)으로 표시되는지 확인.

2. **[00:30 ~ 01:20] 꼬리질문 및 심층 추론 확인**
   - 질문 1번 하단의 `[꼬리질문 보기]` 또는 질문 확장 클릭.
   - **체크포인트**: `previous_reasoning`에 "결제 전환율 14% 성과는 면접관이 가장 주목할 핵심 데모 카드 성과 지표입니다..." 문구가 정상 노출되는지 확인.

3. **[01:20 ~ 02:00] 백엔드 샘플 전환**
   - 상단 탭에서 `[백엔드(이서연) 샘플]` 전환.
   - **체크포인트**: Redis 분산 락, Kafka 이벤트 드리븐, PostgreSQL 파티셔닝 쿼리 등 고난도 기술 면접 질문 5건이 렌더링되는지 확인.

4. **[02:00 ~ 03:00] JD 없이 이력서 단독 분석 테스트**
   - 이력서만 업로드하고 JD를 비워둔 채 분석 요청.
   - **체크포인트**: 에러 없이 `has_jd: false` 안내 배너와 함께 일반 역량 질문이 정상 생성되는지 확인.

---

## 6. 비상 대처 가이드 (Troubleshooting)

- **상황 1: 현장 와이파이 단절 또는 API Quota Exceeded (429/500 에러)**
  - **대처**: 프런트엔드에서 즉시 `pm_sample.json` / `backend_sample.json`의 목 데이터를 폴백(Fallback)으로 전환하여 무중단 시연 유지.
- **상황 2: 인용문 불일치 경고 발생 시**
  - **대처**: `verify_and_filter_grounding` 로직에 의해 인용문이 자동 제거되고 일반 질문 모드로 렌더링되므로 앱이 크래시되지 않음.
