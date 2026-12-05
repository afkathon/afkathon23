import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileDown,
  Key,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatDuration, useInterviewStore } from "../store/interviewStore";
import { VerificationState } from "../types";

const VERIFICATION_BADGE: Record<
  VerificationState,
  { label: string; className: string }
> = {
  sufficient: {
    label: "충분",
    className:
      "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
  },
  needs_followup: {
    label: "보완필요",
    className:
      "bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
  },
  unverified: {
    label: "미검증",
    className:
      "bg-paper-muted dark:bg-darkpaper-muted text-chestnut-600 dark:text-darkpaper-subtext border-paper-border dark:border-darkpaper-borderStrong",
  },
};

export const LiveReportView: React.FC = () => {
  const {
    candidateName,
    targetRole,
    liveSession,
    liveSummaryLoading,
    liveSummaryError,
    userApiKey,
    setUserApiKey,
    resumeLiveInterview,
    returnToPrep,
    clearLiveSession,
    generateLiveSummaryReport,
    getLiveReportMarkdown,
  } = useInterviewStore();

  const [copied, setCopied] = useState(false);

  if (!liveSession) return null;

  const report = liveSession.summaryReport;
  const sufficientCount = liveSession.items.filter(
    (i) => i.verificationState === "sufficient"
  ).length;
  const followupCount = liveSession.items.filter(
    (i) => i.verificationState === "needs_followup"
  ).length;
  const unverifiedCount = liveSession.items.filter(
    (i) => i.verificationState === "unverified"
  ).length;

  const handleCopy = async () => {
    const md = getLiveReportMarkdown();
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert("클립보드 복사에 실패했습니다.");
    }
  };

  const handleDownload = () => {
    const md = getLiveReportMarkdown();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `면접리포트_${candidateName || "지원자"}_${targetRole || "직무"}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    if (window.confirm("진행한 실시간 면접 기록을 브라우저에서 삭제하고 준비 화면으로 돌아갈까요?")) {
      clearLiveSession();
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Report Header & Actions */}
      <div className="rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-5 shadow-xs space-y-4 transition-colors">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                면접 종료 리포트
              </span>
              <span className="text-xs text-chestnut-500 dark:text-darkpaper-dim font-mono flex items-center space-x-1">
                <Clock className="w-3.5 h-3.5" />
                <span>총 {formatDuration(liveSession.totalElapsedSec)}</span>
              </span>
            </div>
            <h2 className="text-xl font-bold text-espresso-950 dark:text-darkpaper-text mt-2">
              {candidateName || "지원자"} ·{" "}
              <span className="text-terracotta-600 dark:text-terracotta-400 font-medium">
                {targetRole || "직무 미상"}
              </span>
            </h2>
            <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim mt-1">
              총 {liveSession.items.length}문항 · 충분 {sufficientCount} · 보완필요 {followupCount} · 미검증{" "}
              {unverifiedCount}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>복사 완료!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Markdown 복사</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-darkpaper-muted hover:bg-paper-muted dark:hover:bg-darkpaper-border text-espresso-800 dark:text-darkpaper-text text-xs font-medium border border-paper-border dark:border-darkpaper-border transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>.md 다운로드</span>
            </button>

            <button
              type="button"
              onClick={returnToPrep}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-paper-muted dark:bg-darkpaper-muted hover:bg-beige-200 dark:hover:bg-darkpaper-border text-espresso-800 dark:text-darkpaper-subtext text-xs font-medium border border-paper-border dark:border-darkpaper-border transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>준비 화면</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              title="로컬 저장된 면접 기록 삭제"
              className="flex items-center space-x-1 px-3 py-2 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas hover:bg-rose-50 dark:hover:bg-rose-950/60 text-chestnut-500 dark:text-darkpaper-dim hover:text-rose-700 dark:hover:text-rose-300 border border-paper-border dark:border-darkpaper-border text-xs transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>기록 초기화</span>
            </button>
          </div>
        </div>
      </div>

      {/* AI Evidence-Based Summary Card */}
      <div className="rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-5 shadow-xs space-y-4 transition-colors">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-espresso-950 dark:text-darkpaper-text flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-terracotta-600 dark:text-terracotta-400" />
            <span>AI 근거 중심 요약 리포트</span>
          </h3>
          <button
            type="button"
            disabled={liveSummaryLoading}
            onClick={generateLiveSummaryReport}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-paper-muted dark:bg-darkpaper-muted hover:bg-beige-200 dark:hover:bg-darkpaper-border disabled:opacity-50 text-espresso-800 dark:text-darkpaper-text border border-paper-border dark:border-darkpaper-border text-xs font-medium transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${liveSummaryLoading ? "animate-spin" : ""}`} />
            <span>{report ? "요약 다시 생성" : "AI 요약 생성"}</span>
          </button>
        </div>

        {liveSummaryLoading && (
          <div className="py-8 flex flex-col items-center justify-center text-chestnut-500 dark:text-darkpaper-dim space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-terracotta-500 dark:text-terracotta-400" />
            <p className="text-xs">답변 메모와 꼬리질문 스레드를 종합 분석 중입니다...</p>
          </div>
        )}

        {liveSummaryError && !liveSummaryLoading && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 space-y-3">
            <div className="flex items-start space-x-2 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>{liveSummaryError}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center space-x-1.5 bg-white dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border rounded-lg px-2.5 py-1.5 flex-1 min-w-[200px]">
                <Key className="w-3.5 h-3.5 text-chestnut-400 dark:text-darkpaper-dim" />
                <input
                  type="password"
                  value={userApiKey}
                  onChange={(e) => setUserApiKey(e.target.value)}
                  placeholder="Gemini API Key 입력 후 다시 시도 (선택)"
                  className="bg-transparent text-xs text-espresso-950 dark:text-darkpaper-text outline-none w-full"
                />
              </div>
              <button
                type="button"
                onClick={generateLiveSummaryReport}
                className="px-3 py-1.5 rounded-lg bg-terracotta-500 hover:bg-terracotta-600 text-white text-xs font-semibold"
              >
                다시 시도
              </button>
            </div>
          </div>
        )}

        {report && !liveSummaryLoading && (
          <div className="space-y-4">
            <p className="text-sm text-espresso-900 dark:text-darkpaper-text leading-relaxed bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border rounded-xl p-4">
              {report.overall_summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/20 space-y-2">
                <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center space-x-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>검증된 강점</span>
                </h4>
                {report.verified_strengths.length === 0 ? (
                  <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim">
                    기록된 강점 항목이 없습니다.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-espresso-900 dark:text-darkpaper-subtext list-disc list-inside">
                    {report.verified_strengths.map((s, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {s}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/20 space-y-2">
                <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center space-x-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>추가 확인 필요 리스크 / 미검증</span>
                </h4>
                {report.risks_and_gaps.length === 0 ? (
                  <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim">
                    기록된 리스크 항목이 없습니다.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-espresso-900 dark:text-darkpaper-subtext list-disc list-inside">
                    {report.risks_and_gaps.map((r, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {r}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Per-Question Detailed Log */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-espresso-900 dark:text-darkpaper-text">
            문항별 상세 기록
          </h3>
          <button
            type="button"
            onClick={resumeLiveInterview}
            className="text-xs text-terracotta-600 dark:text-terracotta-400 hover:underline font-medium"
          >
            진행 화면에서 메모 수정하기
          </button>
        </div>

        {liveSession.items.map((item, idx) => {
          const vBadge = VERIFICATION_BADGE[item.verificationState];
          const qSummary = report?.question_summaries.find((q) => q.question_id === item.card.id);

          return (
            <div
              key={item.card.id}
              className="rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-5 space-y-3 shadow-2xs transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="text-xs font-bold text-terracotta-600 dark:text-terracotta-400">
                    Q{idx + 1}.
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${vBadge.className}`}
                  >
                    {vBadge.label}
                  </span>
                  {item.status === "completed" && (
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>완료</span>
                    </span>
                  )}
                  {item.status === "skipped" && (
                    <span className="text-[11px] text-chestnut-400 dark:text-darkpaper-dim">
                      건너뜀
                    </span>
                  )}
                  {item.isAdHoc && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300">
                      즉석 질문
                    </span>
                  )}
                </div>
                <span className="text-xs font-mono text-chestnut-400 dark:text-darkpaper-dim">
                  {formatDuration(item.elapsedSec)}
                </span>
              </div>

              <h4 className="text-sm font-bold text-espresso-950 dark:text-darkpaper-text leading-snug">
                {item.card.question}
              </h4>

              {qSummary && (
                <div className="p-3 rounded-xl bg-terracotta-50/70 dark:bg-terracotta-500/10 border border-terracotta-200 dark:border-terracotta-500/25 text-xs space-y-1">
                  <p className="text-espresso-950 dark:text-darkpaper-text font-medium">
                    {qSummary.key_takeaway}
                  </p>
                  {qSummary.evidence_note && (
                    <p className="text-chestnut-600 dark:text-darkpaper-subtext">
                      {qSummary.evidence_note}
                    </p>
                  )}
                </div>
              )}

              <div className="p-3 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border text-xs text-espresso-900 dark:text-darkpaper-subtext whitespace-pre-wrap leading-relaxed">
                <span className="block text-[11px] font-semibold text-chestnut-500 dark:text-darkpaper-dim mb-1">
                  지원자 답변 메모
                </span>
                {item.answerMemo.trim() || "(기록된 답변 메모가 없습니다)"}
              </div>

              {item.thread.length > 0 && (
                <div className="pl-3 border-l-2 border-terracotta-400/50 space-y-2">
                  {item.thread.map((turn, tIdx) => (
                    <div key={turn.id} className="text-xs space-y-1">
                      <p className="font-semibold text-espresso-900 dark:text-darkpaper-text">
                        꼬리 #{tIdx + 1} [{turn.direction_label}] {turn.followup_question}
                      </p>
                      <p className="text-chestnut-500 dark:text-darkpaper-dim">
                        답변: {turn.answer_memo.trim() || "(메모 없음)"}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
