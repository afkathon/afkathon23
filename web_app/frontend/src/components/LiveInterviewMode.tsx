import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  HelpCircle,
  Key,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  Quote,
  SkipForward,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { formatDuration, useInterviewStore } from "../store/interviewStore";
import { useSpeechToText } from "../hooks/useSpeechToText";
import { FollowUpDirection, VerificationState } from "../types";

const VERIFICATION_OPTIONS: {
  value: VerificationState;
  label: string;
  activeClass: string;
  dotClass: string;
}[] = [
  {
    value: "sufficient",
    label: "충분",
    activeClass:
      "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/50",
    dotClass: "bg-emerald-500 dark:bg-emerald-400",
  },
  {
    value: "needs_followup",
    label: "보완필요",
    activeClass:
      "bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/50",
    dotClass: "bg-amber-500 dark:bg-amber-400",
  },
  {
    value: "unverified",
    label: "미검증",
    activeClass:
      "bg-paper-muted dark:bg-darkpaper-muted text-espresso-900 dark:text-darkpaper-text border-paper-borderStrong dark:border-darkpaper-borderStrong",
    dotClass: "bg-chestnut-400 dark:bg-darkpaper-dim",
  },
];

const DIRECTION_STYLES: Record<FollowUpDirection, string> = {
  evidence:
    "bg-terracotta-50 dark:bg-terracotta-500/15 text-terracotta-700 dark:text-terracotta-400 border-terracotta-200 dark:border-terracotta-500/30",
  blindspot:
    "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
  expansion:
    "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
};

export const LiveInterviewMode: React.FC = () => {
  const {
    candidateName,
    targetRole,
    questions,
    liveSession,
    userApiKey,
    setUserApiKey,
    liveFollowUpLoadingId,
    returnToPrep,
    setActiveLiveQuestion,
    updateLiveAnswerMemo,
    appendLiveAnswerMemo,
    updateLiveVerificationState,
    setLiveQuestionStatus,
    tickLiveTimer,
    toggleLiveTimerPause,
    addExistingCardToLive,
    addAdHocQuestionToLive,
    fetchLiveFollowUps,
    adoptLiveSuggestion,
    updateLiveThreadMemo,
    removeLiveThreadTurn,
    endLiveInterview,
  } = useInterviewStore();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [adHocQuestion, setAdHocQuestion] = useState("");
  const [adHocPoint, setAdHocPoint] = useState("");
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);

  // 1초 타이머 틱
  useEffect(() => {
    const id = window.setInterval(() => {
      tickLiveTimer();
    }, 1000);
    return () => window.clearInterval(id);
  }, [tickLiveTimer]);

  const items = liveSession?.items || [];
  const activeIdx = Math.max(
    0,
    items.findIndex((item) => item.card.id === liveSession?.activeQuestionId)
  );
  const activeItem = items[activeIdx];

  const speech = useSpeechToText({
    lang: "ko-KR",
    onFinalTranscript: (text) => {
      if (activeItem) {
        appendLiveAnswerMemo(activeItem.card.id, text);
      }
    },
  });

  // 문항 전환 시 음성 인식 안전 정지
  useEffect(() => {
    if (speech.isListening) {
      speech.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.card.id]);

  const unselectedQuestions = useMemo(() => {
    const liveIds = new Set(items.map((i) => i.card.id));
    return questions.filter((q) => !liveIds.has(q.id));
  }, [items, questions]);

  if (!liveSession || !activeItem) {
    return null;
  }

  const isLoadingFollowUp = liveFollowUpLoadingId === activeItem.card.id;
  const completedCount = items.filter((i) => i.status === "completed").length;

  const handleAddAdHoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adHocQuestion.trim()) return;
    addAdHocQuestionToLive(adHocQuestion, adHocPoint);
    setAdHocQuestion("");
    setAdHocPoint("");
    setIsAddModalOpen(false);
  };

  const handleEndClick = () => {
    if (speech.isListening) speech.stop();
    endLiveInterview();
  };

  return (
    <div className="space-y-4">
      {/* Compact Top Control Bar */}
      <div className="rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-3.5 sm:p-4 shadow-sm space-y-3 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Back + Candidate Info */}
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => {
                if (speech.isListening) speech.stop();
                returnToPrep();
              }}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-paper-muted dark:bg-darkpaper-muted hover:bg-beige-200 dark:hover:bg-darkpaper-border text-espresso-800 dark:text-darkpaper-subtext hover:text-espresso-950 dark:hover:text-darkpaper-text border border-paper-border dark:border-darkpaper-border transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>면접지</span>
            </button>
            <div>
              <div className="flex items-center space-x-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400 mr-1.5 animate-pulse" />
                  실시간 진행중
                </span>
                <h2 className="text-sm sm:text-base font-bold text-espresso-950 dark:text-darkpaper-text">
                  {candidateName || "지원자"} ·{" "}
                  <span className="text-terracotta-600 dark:text-terracotta-400 font-medium">
                    {targetRole || "직무 미상"}
                  </span>
                </h2>
              </div>
              <p className="text-[11px] text-chestnut-500 dark:text-darkpaper-dim mt-0.5">
                완료 {completedCount} / {items.length}문항 · 자동 저장 중
              </p>
            </div>
          </div>

          {/* Right: Total Timer + End Button */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border">
              <Clock className="w-3.5 h-3.5 text-terracotta-600 dark:text-terracotta-400" />
              <span className="font-mono text-sm font-bold text-espresso-950 dark:text-darkpaper-text">
                {formatDuration(liveSession.totalElapsedSec)}
              </span>
              <button
                type="button"
                onClick={toggleLiveTimerPause}
                title={liveSession.isTimerPaused ? "타이머 재개" : "타이머 일시정지"}
                className="p-1 rounded-md text-chestnut-500 dark:text-darkpaper-dim hover:text-espresso-950 dark:hover:text-darkpaper-text hover:bg-paper-muted dark:hover:bg-darkpaper-muted transition-colors"
              >
                {liveSession.isTimerPaused ? (
                  <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Pause className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleEndClick}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>면접 종료 & 리포트</span>
            </button>
          </div>
        </div>

        {/* Question Queue Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-2 border-t border-paper-border dark:border-darkpaper-border">
          {items.map((item, idx) => {
            const isActive = item.card.id === activeItem.card.id;
            const vDot =
              VERIFICATION_OPTIONS.find((v) => v.value === item.verificationState)?.dotClass ||
              "bg-chestnut-400";
            return (
              <button
                key={item.card.id}
                type="button"
                onClick={() => setActiveLiveQuestion(item.card.id)}
                className={`shrink-0 flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs border transition-all ${
                  isActive
                    ? "bg-terracotta-50 dark:bg-terracotta-500/20 border-terracotta-500 text-espresso-950 dark:text-darkpaper-text font-semibold shadow-2xs"
                    : "bg-paper-canvas dark:bg-darkpaper-canvas border-paper-border dark:border-darkpaper-border text-chestnut-500 dark:text-darkpaper-dim hover:text-espresso-900 dark:hover:text-darkpaper-text hover:border-paper-borderStrong dark:hover:border-darkpaper-borderStrong"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${vDot}`} />
                <span>Q{idx + 1}</span>
                {item.isAdHoc && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300">
                    즉석
                  </span>
                )}
                {item.status === "completed" && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                {item.status === "skipped" && (
                  <SkipForward className="w-3.5 h-3.5 text-chestnut-400 dark:text-darkpaper-dim" />
                )}
                <span className="font-mono text-[10px] text-chestnut-400 dark:text-darkpaper-dim">
                  {formatDuration(item.elapsedSec)}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="shrink-0 flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-paper-muted dark:bg-darkpaper-muted hover:bg-beige-200 dark:hover:bg-darkpaper-border text-terracotta-700 dark:text-terracotta-400 border border-dashed border-paper-borderStrong dark:border-darkpaper-borderStrong transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>질문 추가</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Current Question + Answer Memo + Verification + Thread */}
        <div className="lg:col-span-7 space-y-4">
          {/* Active Question Card */}
          <div className="rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-5 space-y-4 shadow-xs transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-terracotta-50 dark:bg-terracotta-500/20 text-terracotta-700 dark:text-terracotta-400 border border-terracotta-200 dark:border-terracotta-500/30 font-bold text-xs">
                  Q{activeIdx + 1} / {items.length}
                </span>
                {activeItem.card.jd_requirement && (
                  <span className="px-2.5 py-1 rounded-lg bg-beige-100 dark:bg-darkpaper-muted text-espresso-800 dark:text-darkpaper-subtext text-xs border border-beige-300 dark:border-darkpaper-border">
                    {activeItem.card.jd_requirement}
                  </span>
                )}
                <span className="font-mono text-xs text-chestnut-500 dark:text-darkpaper-dim flex items-center space-x-1">
                  <Clock className="w-3 h-3" />
                  <span>문항 {formatDuration(activeItem.elapsedSec)}</span>
                </span>
              </div>

              {/* Status Controls */}
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setLiveQuestionStatus(
                      activeItem.card.id,
                      activeItem.status === "completed" ? "pending" : "completed"
                    )
                  }
                  className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    activeItem.status === "completed"
                      ? "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40"
                      : "bg-paper-muted dark:bg-darkpaper-muted text-espresso-800 dark:text-darkpaper-subtext border-paper-border dark:border-darkpaper-border hover:text-espresso-950 dark:hover:text-darkpaper-text"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{activeItem.status === "completed" ? "완료됨" : "완료 표시"}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLiveQuestionStatus(
                      activeItem.card.id,
                      activeItem.status === "skipped" ? "pending" : "skipped"
                    )
                  }
                  className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    activeItem.status === "skipped"
                      ? "bg-chestnut-200 dark:bg-darkpaper-border text-espresso-900 dark:text-darkpaper-text border-chestnut-300 dark:border-darkpaper-borderStrong"
                      : "bg-paper-muted dark:bg-darkpaper-muted text-chestnut-500 dark:text-darkpaper-dim border-paper-border dark:border-darkpaper-border hover:text-espresso-900 dark:hover:text-darkpaper-text"
                  }`}
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>건너뛰기</span>
                </button>
              </div>
            </div>

            {/* Question Text */}
            <h3 className="text-lg sm:text-xl font-bold text-espresso-950 dark:text-darkpaper-text leading-snug">
              {activeItem.card.question}
            </h3>

            {/* Source Quote & Verification Point */}
            <div className="space-y-2.5">
              {activeItem.card.source_quote && (
                <div className="p-3 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border text-xs text-espresso-900 dark:text-darkpaper-subtext flex items-start space-x-2">
                  <Quote className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="flex items-center space-x-1.5">
                      <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                        자소서 원문 근거
                      </span>
                      {activeItem.card.quote_verified && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                          원문 대조 완료
                        </span>
                      )}
                    </div>
                    <p className="text-espresso-900 dark:text-darkpaper-subtext leading-relaxed">
                      "{activeItem.card.source_quote}"
                    </p>
                  </div>
                </div>
              )}

              {activeItem.card.verification_point && (
                <div className="p-3 rounded-xl bg-beige-50 dark:bg-darkpaper-muted/70 border border-beige-300 dark:border-darkpaper-border text-xs text-chestnut-600 dark:text-darkpaper-subtext flex items-start space-x-2">
                  <HelpCircle className="w-4 h-4 text-terracotta-600 dark:text-terracotta-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-espresso-900 dark:text-darkpaper-text">
                      검증 포인트:{" "}
                    </span>
                    <span>{activeItem.card.verification_point}</span>
                  </div>
                </div>
              )}
            </div>

            {/* 3-State Verification Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-paper-border dark:border-darkpaper-border">
              <span className="text-xs font-semibold text-chestnut-500 dark:text-darkpaper-dim">
                문항 검증 상태
              </span>
              <div className="flex items-center space-x-1.5">
                {VERIFICATION_OPTIONS.map((opt) => {
                  const selected = activeItem.verificationState === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateLiveVerificationState(activeItem.card.id, opt.value)}
                      className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        selected
                          ? opt.activeClass
                          : "bg-paper-canvas dark:bg-darkpaper-canvas text-chestnut-500 dark:text-darkpaper-dim border-paper-border dark:border-darkpaper-border hover:border-paper-borderStrong dark:hover:border-darkpaper-borderStrong hover:text-espresso-900 dark:hover:text-darkpaper-text"
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Candidate Answer Memo + Web Speech API */}
          <div className="rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-5 space-y-3 shadow-xs transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="live-answer-memo"
                className="text-sm font-bold text-espresso-950 dark:text-darkpaper-text flex items-center space-x-2"
              >
                <span>지원자 답변 메모</span>
                <span className="text-[11px] font-normal text-chestnut-500 dark:text-darkpaper-dim">
                  핵심 키워드·수치·주장 위주로 기록하세요
                </span>
              </label>

              {speech.isSupported ? (
                <button
                  type="button"
                  onClick={speech.toggle}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    speech.isListening
                      ? "bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200 border-rose-300 dark:border-rose-500/50 animate-pulse"
                      : "bg-paper-muted dark:bg-darkpaper-muted hover:bg-beige-200 dark:hover:bg-darkpaper-border text-espresso-800 dark:text-darkpaper-text border-paper-border dark:border-darkpaper-border"
                  }`}
                >
                  {speech.isListening ? (
                    <>
                      <MicOff className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>받아쓰기 중지</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-terracotta-600 dark:text-terracotta-400" />
                      <span>음성 받아쓰기</span>
                    </>
                  )}
                </button>
              ) : (
                <span className="text-[11px] text-chestnut-400 dark:text-darkpaper-dim">
                  음성 받아쓰기 미지원 브라우저 (텍스트 입력 사용)
                </span>
              )}
            </div>

            {speech.speechError && (
              <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 rounded-lg px-3 py-2">
                {speech.speechError}
              </div>
            )}

            <textarea
              id="live-answer-memo"
              rows={5}
              value={activeItem.answerMemo}
              onChange={(e) => updateLiveAnswerMemo(activeItem.card.id, e.target.value)}
              placeholder="예: 결제 단계를 3단계에서 2단계로 축소했고, 2주간 A/B 테스트로 14% 상승. 다만 표본 크기는 정확히 기억 못함..."
              className="w-full rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border focus:border-terracotta-500 focus:ring-1 focus:ring-terracotta-500 outline-none p-3.5 text-sm text-espresso-950 dark:text-darkpaper-text placeholder:text-chestnut-300 dark:placeholder:text-darkpaper-dim/60 leading-relaxed resize-y"
            />

            {speech.interimText && (
              <div className="text-xs text-terracotta-700 dark:text-terracotta-400 bg-terracotta-50 dark:bg-terracotta-500/10 border border-terracotta-200 dark:border-terracotta-500/25 rounded-lg px-3 py-2 flex items-center space-x-2">
                <Mic className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 animate-pulse shrink-0" />
                <span className="italic">{speech.interimText}</span>
              </div>
            )}

            {/* Adopted Follow-up Thread */}
            {activeItem.thread.length > 0 && (
              <div className="pt-3 border-t border-paper-border dark:border-darkpaper-border space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-terracotta-700 dark:text-terracotta-400 uppercase tracking-wide">
                    진행한 꼬리질문 스레드 ({activeItem.thread.length})
                  </h4>
                  <span className="text-[11px] text-chestnut-400 dark:text-darkpaper-dim">
                    추가 답변을 적고 다시 추천받으면 더 깊이 파고듭니다
                  </span>
                </div>

                {activeItem.thread.map((turn, tIdx) => (
                  <div
                    key={turn.id}
                    className="p-3.5 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="text-[11px] font-bold text-chestnut-500 dark:text-darkpaper-dim">
                            꼬리 #{tIdx + 1}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              DIRECTION_STYLES[turn.direction]
                            }`}
                          >
                            {turn.direction_label}
                          </span>
                          {turn.is_inferred && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                              자소서 외 추론
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-espresso-950 dark:text-darkpaper-text leading-snug">
                          {turn.followup_question}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLiveThreadTurn(activeItem.card.id, turn.id)}
                        title="스레드에서 삭제"
                        className="text-chestnut-400 dark:text-darkpaper-dim hover:text-rose-600 dark:hover:text-rose-400 p-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <textarea
                      rows={2}
                      value={turn.answer_memo}
                      onChange={(e) =>
                        updateLiveThreadMemo(activeItem.card.id, turn.id, e.target.value)
                      }
                      placeholder="이 꼬리질문에 대한 지원자 답변 메모..."
                      className="w-full rounded-lg bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border focus:border-terracotta-500 outline-none px-3 py-2 text-xs text-espresso-950 dark:text-darkpaper-text placeholder:text-chestnut-300 dark:placeholder:text-darkpaper-dim/60"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Prev / Next Navigation Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-paper-border dark:border-darkpaper-border">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => setActiveLiveQuestion(items[activeIdx - 1].card.id)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-paper-muted dark:bg-darkpaper-muted hover:bg-beige-200 dark:hover:bg-darkpaper-border disabled:opacity-40 text-espresso-800 dark:text-darkpaper-text border border-paper-border dark:border-darkpaper-border transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>이전 문항</span>
              </button>

              <button
                type="button"
                disabled={activeIdx >= items.length - 1}
                onClick={() => setActiveLiveQuestion(items[activeIdx + 1].card.id)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-terracotta-500 hover:bg-terracotta-600 disabled:opacity-40 text-white transition-colors"
              >
                <span>다음 문항</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Real-time AI Follow-up Suggestions */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          <div className="rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-5 shadow-xs space-y-4 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-espresso-950 dark:text-darkpaper-text flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-terracotta-600 dark:text-terracotta-400" />
                  <span>실시간 AI 꼬리질문 코파일럿</span>
                </h3>
                <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim mt-0.5">
                  지원자 답변 메모를 분석해 3가지 방향의 꼬리질문을 제안합니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowApiKeyInput((v) => !v)}
                title="Gemini API 키 입력 (선택)"
                className={`p-1.5 rounded-lg border text-xs transition-colors ${
                  userApiKey
                    ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
                    : "bg-paper-muted dark:bg-darkpaper-muted text-chestnut-500 dark:text-darkpaper-dim border-paper-border dark:border-darkpaper-border hover:text-espresso-950 dark:hover:text-darkpaper-text"
                }`}
              >
                <Key className="w-3.5 h-3.5" />
              </button>
            </div>

            {showApiKeyInput && (
              <div className="p-3 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border space-y-1.5">
                <label className="text-[11px] font-medium text-chestnut-500 dark:text-darkpaper-dim block">
                  Gemini API Key (서버 기본 키가 없을 때만 입력 · 메모리 전용)
                </label>
                <input
                  type="password"
                  value={userApiKey}
                  onChange={(e) => setUserApiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full rounded-lg bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border px-2.5 py-1.5 text-xs text-espresso-950 dark:text-darkpaper-text outline-none focus:border-terracotta-500"
                />
              </div>
            )}

            <button
              type="button"
              disabled={isLoadingFollowUp}
              onClick={() => fetchLiveFollowUps(activeItem.card.id)}
              className="w-full py-2.5 px-4 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center space-x-2 shadow-sm transition-all"
            >
              {isLoadingFollowUp ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>답변 분석 및 꼬리질문 생성 중...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {activeItem.suggestions.length > 0
                      ? "답변 반영해 꼬리질문 다시 추천받기"
                      : "답변 기반 꼬리질문 추천받기"}
                  </span>
                </>
              )}
            </button>

            {/* Suggestions List */}
            {activeItem.suggestions.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-dashed border-paper-borderStrong dark:border-darkpaper-borderStrong space-y-2">
                <Sparkles className="w-6 h-6 text-chestnut-300 dark:text-darkpaper-dim mx-auto" />
                <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim leading-relaxed">
                  좌측에 지원자 답변 메모를 입력한 뒤 버튼을 누르면
                  <br />
                  <strong className="text-espresso-900 dark:text-darkpaper-subtext">
                    근거 파고들기 · 맹점 확인 · 실무 확장
                  </strong>{" "}
                  꼬리질문이 제안됩니다.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {activeItem.suggestions.map((sug) => {
                  const alreadyAdopted = activeItem.thread.some(
                    (t) => t.followup_question === sug.followup_question
                  );
                  return (
                    <div
                      key={sug.id}
                      className="p-3.5 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border hover:border-paper-borderStrong dark:hover:border-darkpaper-borderStrong transition-colors space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                            DIRECTION_STYLES[sug.direction]
                          }`}
                        >
                          {sug.direction_label}
                        </span>
                        {sug.is_inferred && (
                          <span className="flex items-center space-x-1 text-[10px] text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="w-3 h-3" />
                            <span>자소서 외 추론</span>
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-espresso-950 dark:text-darkpaper-text leading-snug">
                        {sug.followup_question}
                      </p>

                      {sug.intent && (
                        <p className="text-[11px] text-chestnut-500 dark:text-darkpaper-dim leading-relaxed">
                          <span className="text-espresso-900 dark:text-darkpaper-subtext font-medium">
                            의도:
                          </span>{" "}
                          {sug.intent}
                        </p>
                      )}

                      {sug.verification_point && (
                        <p className="text-[11px] text-terracotta-700 dark:text-terracotta-400 leading-relaxed">
                          <span className="font-medium">확인 기준:</span> {sug.verification_point}
                        </p>
                      )}

                      {sug.is_inferred && sug.inference_note && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/20 rounded-lg px-2.5 py-1.5">
                          유의: {sug.inference_note}
                        </p>
                      )}

                      {sug.source_quote && sug.quote_verified && (
                        <p className="text-[11px] text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/20 rounded-lg px-2.5 py-1.5">
                          근거: "{sug.source_quote}"
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => adoptLiveSuggestion(activeItem.card.id, sug)}
                        className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors ${
                          alreadyAdopted
                            ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                            : "bg-white dark:bg-darkpaper-muted hover:bg-terracotta-500 dark:hover:bg-terracotta-500 text-espresso-800 dark:text-darkpaper-text hover:text-white border border-paper-border dark:border-darkpaper-border"
                        }`}
                      >
                        {alreadyAdopted
                          ? "스레드에 추가됨 (한 번 더 추가)"
                          : "이 질문 던지기 → 스레드에 추가"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Question Modal (Unselected Cards + Ad-hoc Input) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso-950/40 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-5 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-paper-border dark:border-darkpaper-border pb-3">
              <h3 className="text-sm font-bold text-espresso-950 dark:text-darkpaper-text">
                면접 질문 추가
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-chestnut-400 dark:text-darkpaper-dim hover:text-espresso-900 dark:hover:text-darkpaper-text hover:bg-paper-muted dark:hover:bg-darkpaper-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {unselectedQuestions.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-terracotta-700 dark:text-terracotta-400">
                  미선택 추천 질문 가져오기 ({unselectedQuestions.length})
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {unselectedQuestions.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        addExistingCardToLive(card);
                        setIsAddModalOpen(false);
                      }}
                      className="w-full text-left p-3 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas hover:bg-paper-muted dark:hover:bg-darkpaper-muted border border-paper-border dark:border-darkpaper-border hover:border-terracotta-400 transition-colors space-y-1"
                    >
                      <p className="text-xs font-semibold text-espresso-950 dark:text-darkpaper-text line-clamp-2">
                        {card.question}
                      </p>
                      {card.jd_requirement && (
                        <p className="text-[11px] text-chestnut-500 dark:text-darkpaper-dim">
                          {card.jd_requirement}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={handleAddAdHoc}
              className="space-y-3 pt-2 border-t border-paper-border dark:border-darkpaper-border"
            >
              <h4 className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                즉석 질문 직접 추가
              </h4>
              <textarea
                rows={2}
                required
                value={adHocQuestion}
                onChange={(e) => setAdHocQuestion(e.target.value)}
                placeholder="현장에서 추가로 물어보고 싶은 질문을 입력하세요..."
                className="w-full rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border focus:border-terracotta-500 outline-none p-3 text-xs text-espresso-950 dark:text-darkpaper-text placeholder:text-chestnut-300 dark:placeholder:text-darkpaper-dim/60"
              />
              <input
                type="text"
                value={adHocPoint}
                onChange={(e) => setAdHocPoint(e.target.value)}
                placeholder="검증 포인트 (선택)"
                className="w-full rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border focus:border-terracotta-500 outline-none px-3 py-2 text-xs text-espresso-950 dark:text-darkpaper-text placeholder:text-chestnut-300 dark:placeholder:text-darkpaper-dim/60"
              />
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-chestnut-600 dark:text-darkpaper-subtext hover:text-espresso-950 dark:hover:text-darkpaper-text bg-paper-muted dark:bg-darkpaper-muted border border-paper-border dark:border-darkpaper-border"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600"
                >
                  질문 추가
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
