import React, { useEffect } from "react";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { UploadPanel } from "./components/UploadPanel";
import { QuestionCard } from "./components/QuestionCard";
import { InterviewSheet } from "./components/InterviewSheet";
import { MobileSelectionBar } from "./components/MobileSelectionBar";
import { LiveInterviewMode } from "./components/LiveInterviewMode";
import { LiveReportView } from "./components/LiveReportView";
import { formatDuration, useInterviewStore } from "./store/interviewStore";
import { ArrowLeft, Sparkles, AlertTriangle, Play, FileText, Trash2, X } from "lucide-react";

export default function App() {
  const {
    questions,
    candidateName,
    targetRole,
    appMode,
    liveSession,
    resetToLanding,
    resumeLiveInterview,
    clearLiveSession,
    errorMessage,
    clearError,
  } = useInterviewStore();

  // 실시간 면접 진행 중 브라우저 이탈/새로고침 경고
  useEffect(() => {
    const hasActiveLive = appMode === "live" || Boolean(liveSession && !liveSession.endedAt);
    if (!hasActiveLive) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [appMode, liveSession]);

  return (
    <div className="min-h-screen bg-paper-canvas dark:bg-darkpaper-canvas text-espresso-900 dark:text-darkpaper-text flex flex-col font-sans transition-colors">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        {errorMessage && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-sm flex items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="p-1 rounded-lg text-red-500 dark:text-red-300 hover:text-red-800 dark:hover:text-white hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
              aria-label="오류 닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Live Interview Workspace */}
        {appMode === "live" && liveSession ? (
          <LiveInterviewMode />
        ) : appMode === "report" && liveSession ? (
          <LiveReportView />
        ) : questions.length === 0 ? (
          <div className="space-y-8">
            <Hero />
            <UploadPanel />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Active Live Session Recovery Banner */}
            {liveSession && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center space-x-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                  <span>
                    저장된 실시간 면접 세션이 있습니다 ({liveSession.items.length}문항 · 경과{" "}
                    <strong className="font-mono">{formatDuration(liveSession.totalElapsedSec)}</strong>)
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={resumeLiveInterview}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>이어서 진행</span>
                  </button>
                  {liveSession.summaryReport && (
                    <button
                      type="button"
                      onClick={() => useInterviewStore.setState({ appMode: "report" })}
                      className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-white dark:bg-darkpaper-muted hover:bg-paper-muted dark:hover:bg-darkpaper-border text-espresso-800 dark:text-darkpaper-text border border-paper-border dark:border-darkpaper-border text-xs font-medium transition-colors"
                    >
                      <FileText className="w-3 h-3" />
                      <span>리포트 보기</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("저장된 실시간 면접 기록을 삭제할까요?")) {
                        clearLiveSession();
                      }
                    }}
                    className="p-1.5 rounded-lg text-chestnut-500 dark:text-darkpaper-dim hover:text-rose-600 dark:hover:text-rose-300 hover:bg-white/70 dark:hover:bg-darkpaper-muted transition-colors"
                    title="세션 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Questions List */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-4">
                {/* Candidate Info Banner & Back Button */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border shadow-2xs">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 rounded-xl bg-terracotta-50 dark:bg-terracotta-500/15 text-terracotta-600 dark:text-terracotta-400 border border-terracotta-100 dark:border-terracotta-500/25">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-espresso-950 dark:text-darkpaper-text">
                        {candidateName || "지원자"} ·{" "}
                        <span className="text-terracotta-600 dark:text-terracotta-400 font-medium">
                          {targetRole || "직무 미기재"}
                        </span>
                      </h2>
                      <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim">
                        총 {questions.length}개의 맞춤 검증 질문이 생성되었습니다. 핵심 질문을 선택하세요.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={resetToLanding}
                    className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-espresso-800 dark:text-darkpaper-subtext hover:text-espresso-950 dark:hover:text-darkpaper-text bg-paper-muted dark:bg-darkpaper-muted hover:bg-beige-200 dark:hover:bg-darkpaper-border border border-paper-border dark:border-darkpaper-border transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>새 분석</span>
                  </button>
                </div>

                {/* Questions */}
                <div className="space-y-4">
                  {questions.map((card, idx) => (
                    <QuestionCard key={card.id} card={card} index={idx} />
                  ))}
                </div>
              </div>

              {/* Right Column: Desktop Sticky Interview Sheet */}
              <div className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-20">
                <InterviewSheet />
              </div>
            </div>
          </div>
        )}
      </main>

      <MobileSelectionBar />
    </div>
  );
}
