"""Agent 1 코어 모듈(app.core.*)과의 결합도를 낮추는 프로토콜 어댑터.

Agent 2는 app/core/ 디렉터리에 파일을 생성하지 않으므로 Agent 1과 머지 충돌이 발생하지 않는다.
Agent 1이 app.core.parser / app.core.llm_service / app.core.grounding 을 머지하면
DefaultCoreEngine이 자동으로 해당 모듈을 연결해 동작한다.
"""

from __future__ import annotations

import importlib
from typing import Any, Protocol

from app.config import Settings, get_settings
from app.errors import AppError
from app.schemas import FollowUpTurn, QuestionCard


class CoreEngineProtocol(Protocol):
    """Agent 1 코어 엔진이 제공해야 하는 인터페이스 계약."""

    def is_ready(self) -> bool: ...

    def extract_text(self, filename: str, data: bytes) -> str: ...

    def generate_question_cards(
        self, cover_letter: str, jd: str | None
    ) -> dict[str, Any]: ...

    def verify_quotes(
        self, cover_letter: str, questions: list[QuestionCard]
    ) -> list[QuestionCard]: ...

    def generate_followup(
        self,
        cover_letter: str,
        jd: str | None,
        question: QuestionCard,
        history: list[FollowUpTurn],
        user_prompt: str | None,
    ) -> dict[str, Any]: ...


class DefaultCoreEngine:
    """런타임에 Agent 1의 app.core.* 모듈을 동적 바인딩하는 기본 어댑터."""

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()

    @staticmethod
    def _load_module(module_path: str) -> Any | None:
        try:
            return importlib.import_module(module_path)
        except ModuleNotFoundError:
            return None

    def is_ready(self) -> bool:
        return all(
            self._load_module(mod) is not None
            for mod in ("app.core.parser", "app.core.llm_service", "app.core.grounding")
        )

    def extract_text(self, filename: str, data: bytes) -> str:
        parser_mod = self._load_module("app.core.parser")
        if parser_mod is None or not hasattr(parser_mod, "extract_text_from_bytes"):
            raise AppError(
                status_code=503,
                error_code="CORE_PARSER_UNAVAILABLE",
                message="문서 파서 모듈(Agent 1)이 아직 연결되지 않았습니다.",
                retryable=True,
            )
        return str(parser_mod.extract_text_from_bytes(filename, data))

    def generate_question_cards(
        self, cover_letter: str, jd: str | None
    ) -> dict[str, Any]:
        llm_mod = self._load_module("app.core.llm_service")
        if llm_mod is None or not hasattr(llm_mod, "generate_question_cards"):
            raise AppError(
                status_code=503,
                error_code="LLM_UNAVAILABLE",
                message="질문 생성 모듈(Agent 1)이 아직 연결되지 않았습니다.",
                retryable=True,
            )
        api_key = self._settings.gemini_api_key.get_secret_value()
        return llm_mod.generate_question_cards(
            api_key=api_key,
            cover_letter=cover_letter,
            jd=jd or "",
            model=self._settings.gemini_model,
        )

    def verify_quotes(
        self, cover_letter: str, questions: list[QuestionCard]
    ) -> list[QuestionCard]:
        grounding_mod = self._load_module("app.core.grounding")
        if grounding_mod is None:
            return questions
        if hasattr(grounding_mod, "verify_and_ground_questions"):
            return grounding_mod.verify_and_ground_questions(cover_letter, questions)
        if hasattr(grounding_mod, "verify_quotes"):
            return grounding_mod.verify_quotes(cover_letter, questions)
        return questions

    def generate_followup(
        self,
        cover_letter: str,
        jd: str | None,
        question: QuestionCard,
        history: list[FollowUpTurn],
        user_prompt: str | None,
    ) -> dict[str, Any]:
        llm_mod = self._load_module("app.core.llm_service")
        if llm_mod is None or not hasattr(llm_mod, "generate_followup"):
            raise AppError(
                status_code=503,
                error_code="LLM_UNAVAILABLE",
                message="꼬리질문 생성 모듈(Agent 1)이 아직 연결되지 않았습니다.",
                retryable=True,
            )
        api_key = self._settings.gemini_api_key.get_secret_value()
        history_dicts = [
            {
                "role": turn.role,
                "question": turn.content,
                "content": turn.content,
                "is_inferred": turn.is_inferred,
                "inference_note": turn.inference_note,
            }
            for turn in history
        ]
        if user_prompt and user_prompt.strip():
            history_dicts.append(
                {
                    "role": "interviewer",
                    "question": user_prompt.strip(),
                    "content": user_prompt.strip(),
                    "is_inferred": False,
                    "inference_note": "",
                }
            )
        result = llm_mod.generate_followup(
            card=question,
            cover_letter=cover_letter,
            jd=jd or "",
            history=history_dicts,
            api_key=api_key,
            model=self._settings.gemini_model,
        )
        if hasattr(result, "model_dump"):
            return result.model_dump()
        return dict(result)


def get_core_engine() -> CoreEngineProtocol:
    """FastAPI Depends 주입용 코어 엔진 팩토리."""
    return DefaultCoreEngine(get_settings())
