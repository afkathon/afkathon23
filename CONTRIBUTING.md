# 브랜치 · 커밋 룰

# antigravity 스킬

https://github.com/Jamkris/everything-gemini-code/blob/main/docs/ko-KR/README.md
-> 해커톤 , 개발용 스킬 모음집

## 브랜치

- `main`: 항상 실행 가능한 상태로 유지합니다. 직접 push하지 않고 PR로 합칩니다.
  (저장소를 처음 만드는 커밋만 예외)
- 작업 브랜치는 `main`에서 만들고, 이름은 `타입/짧은-설명` 형식입니다.
  - 예: `feat/login`, `fix/token-expire`, `docs/readme`
- 설명은 영문 소문자와 `-`를 사용합니다.
- 머지가 끝난 브랜치는 삭제합니다.

## 커밋

형식: `타입: 변경 내용`

| 타입 | 용도 |
|---|---|
| `feat` | 기능 추가 |
| `fix` | 버그 수정 |
| `docs` | 문서 |
| `style` | 포맷팅 등 동작 변화 없는 수정 |
| `refactor` | 리팩터링 |
| `test` | 테스트 |
| `chore` | 설정, 빌드, 패키지 등 |

- 예: `feat: 로그인 API 추가`
- 한 커밋에는 한 가지 변경만 담습니다.
- 제목은 50자 안팎으로 쓰고 마침표를 붙이지 않습니다.

## PR

1. 작업 브랜치를 push하고 `main`으로 PR을 엽니다.
2. PR 제목은 커밋과 같은 형식을 사용합니다.
3. 팀원 1명이 확인한 뒤 머지합니다.
