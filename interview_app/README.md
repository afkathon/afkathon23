# 합격자소서 기반 가상 면접 앱 (Streamlit 프로토타입)

기업 인사팀이 서류 합격자의 **합격자소서**와 **채용 공고(JD)**를 입력해, 실제 면접 전 지원자의 AI 페르소나와 가상 면접을 진행하고 직무 역량과 검증 포인트를 파악하는 사전 스크리닝 프로토타입입니다.

## 실행 방법

```powershell
cd interview_app
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env   # GEMINI_API_KEY 입력 (또는 실행 후 사이드바에서 입력)
.\.venv\Scripts\streamlit run app.py
```

## 테스트 실행

```powershell
.\.venv\Scripts\pytest -v
```

## 문서
- 설계 문서: [docs/DESIGN.md](docs/DESIGN.md)
- 구현 계획: [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
