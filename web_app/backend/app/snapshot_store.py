"""세션별 지원자 원문·JD·질문 후보를 고정 저장하는 인메모리 TTL 스냅샷 저장소."""

from __future__ import annotations

import threading
import time
import uuid
from collections import OrderedDict
from dataclasses import dataclass

from app.schemas import QuestionCard


@dataclass(frozen=True)
class SessionSnapshot:
    """면접 시작 시점에 고정(freeze)된 지원자 자료 스냅샷."""

    snapshot_id: str
    cover_letter: str
    jd: str | None
    candidate_name: str
    target_role: str
    questions: tuple[QuestionCard, ...]
    created_at: float
    expires_at: float

    def find_question(self, question_id: str) -> QuestionCard | None:
        for card in self.questions:
            if card.id == question_id:
                return card
        return None


class InMemorySnapshotStore:
    """스레드 안전한 인메모리 TTL + LRU 스냅샷 저장소."""

    def __init__(self, ttl_seconds: int = 7200, max_items: int = 500) -> None:
        self._ttl_seconds = max(1, ttl_seconds)
        self._max_items = max(1, max_items)
        self._lock = threading.Lock()
        self._items: OrderedDict[str, SessionSnapshot] = OrderedDict()

    def _evict_expired_locked(self, now: float) -> None:
        expired_keys = [k for k, v in self._items.items() if v.expires_at <= now]
        for key in expired_keys:
            self._items.pop(key, None)

    def create(
        self,
        cover_letter: str,
        jd: str | None,
        candidate_name: str,
        target_role: str,
        questions: list[QuestionCard],
    ) -> SessionSnapshot:
        now = time.monotonic()
        snapshot_id = f"snap_{uuid.uuid4().hex[:12]}"
        snapshot = SessionSnapshot(
            snapshot_id=snapshot_id,
            cover_letter=cover_letter,
            jd=jd,
            candidate_name=candidate_name,
            target_role=target_role,
            questions=tuple(questions),
            created_at=now,
            expires_at=now + self._ttl_seconds,
        )
        with self._lock:
            self._evict_expired_locked(now)
            while len(self._items) >= self._max_items:
                self._items.popitem(last=False)
            self._items[snapshot_id] = snapshot
        return snapshot

    def get(self, snapshot_id: str) -> SessionSnapshot | None:
        now = time.monotonic()
        with self._lock:
            self._evict_expired_locked(now)
            snapshot = self._items.get(snapshot_id)
            if snapshot is None:
                return None
            self._items.move_to_end(snapshot_id)
            return snapshot

    def delete(self, snapshot_id: str) -> bool:
        with self._lock:
            return self._items.pop(snapshot_id, None) is not None
