import React, { useState } from "react";
import {
  FileDown,
  Copy,
  Check,
  Clock,
  Trash2,
  AlertCircle,
  Play,
} from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

export const InterviewSheet: React.FC = () => {
  const {
    candidateName,
    targetRole,
    questions,
    selectedQuestionIds,
    toggleQuestionSelection,
    timings,
    getFormattedMarkdown,
    liveSession,
    startLiveInterview,
    resumeLiveInterview,
  } = useInterviewStore();

  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const selectedCards = questions.filter((q) => selectedQuestionIds.includes(q.id));

  const handleCopy = async () => {
    const md = getFormattedMarkdown();
    try {
      await navigator.clipboard.writeText(md);
      setCopyError(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError(true);
      setTimeout(() => setCopyError(false), 3000);
    }
  };

  const handleDownloadMarkdown = () => {
    const md = getFormattedMarkdown();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `면접질문지_${candidateName || "지원자"}_${targetRole || "직무"}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-5 shadow-xs sticky top-20 transition-colors">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-paper-border dark:border-darkpaper-border pb-3.5 mb-4">
        <div>
          <h3 className="font-bold text-base text-espresso-950 dark:text-darkpaper-text flex items-center space-x-2">
            <span>최종 면접지</span>
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                selectedCards.length === 3
                  ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                  : selectedCards.length > 3
                  ? "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                  : "bg-terracotta-50 dark:bg-terracotta-500/15 text-terracotta-700 dark:text-terracotta-400 border border-terracotta-200 dark:border-terracotta-500/30"
              }`}
            >
              {selectedCards.length} / 3 선택
            </span>
          </h3>
          <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim mt-0.5">
            {candidateName} ({targetRole})
          </p>
        </div>
      </div>

      {/* Selected Items List */}
      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1 mb-4">
        {selectedCards.length === 0 ? (
          <div className="py-8 text-center text-chestnut-400 dark:text-darkpaper-dim text-xs">
            <AlertCircle className="w-6 h-6 mx-auto mb-2 text-chestnut-300 dark:text-darkpaper-dim/70" />
            <p className="font-medium text-espresso-800 dark:text-darkpaper-subtext">
              선택된 질문이 없습니다.
            </p>
            <p className="mt-1">좌측 카드에서 최대 3개의 핵심 질문을 선택하세요.</p>
          </div>
        ) : (
          selectedCards.map((card, idx) => (
            <div
              key={card.id}
              className="p-3 rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border group hover:border-paper-borderStrong dark:hover:border-darkpaper-borderStrong transition-colors text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-terracotta-600 dark:text-terracotta-400 shrink-0">
                  Q{idx + 1}.
                </span>
                <p className="text-espresso-900 dark:text-darkpaper-text line-clamp-2 leading-relaxed flex-1 font-medium">
                  {card.question}
                </p>
                <button
                  type="button"
                  onClick={() => toggleQuestionSelection(card.id)}
                  title="선택 해제"
                  className="text-chestnut-300 dark:text-darkpaper-dim hover:text-red-600 dark:hover:text-rose-400 p-0.5 opacity-60 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {card.jd_requirement && (
                <div className="mt-1.5 text-[10px] text-chestnut-500 dark:text-darkpaper-dim">
                  <span className="text-terracotta-600 dark:text-terracotta-400 font-semibold">
                    요건:
                  </span>{" "}
                  {card.jd_requirement}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Export & Live Mode Action Buttons */}
      <div className="space-y-2 pt-2 border-t border-paper-border dark:border-darkpaper-border">
        <button
          type="button"
          onClick={liveSession ? resumeLiveInterview : startLiveInterview}
          disabled={selectedCards.length === 0 && !liveSession}
          className="w-full py-2.5 px-3 rounded-xl bg-espresso-800 dark:bg-emerald-600 hover:bg-espresso-700 dark:hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-2xs transition-all"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{liveSession ? "진행 중인 면접 이어하기" : "실시간 면접 시작"}</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          disabled={selectedCards.length === 0}
          className="w-full py-2.5 px-3 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 active:bg-terracotta-700 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center space-x-2 shadow-2xs transition-all"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-white stroke-[2.5]" />
              <span>클립보드에 복사 완료!</span>
            </>
          ) : copyError ? (
            <>
              <AlertCircle className="w-3.5 h-3.5" />
              <span>복사 권한이 차단됨 — Markdown 다운로드를 이용해 주세요</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>면접지 클립보드 복사</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleDownloadMarkdown}
          disabled={selectedCards.length === 0}
          className="w-full py-2 px-3 rounded-xl bg-white dark:bg-darkpaper-muted hover:bg-paper-muted dark:hover:bg-darkpaper-border disabled:opacity-40 text-espresso-800 dark:text-darkpaper-text font-medium text-xs flex items-center justify-center space-x-2 border border-paper-border dark:border-darkpaper-border transition-all shadow-2xs"
        >
          <FileDown className="w-3.5 h-3.5 text-chestnut-500 dark:text-darkpaper-dim" />
          <span>Markdown (.md) 다운로드</span>
        </button>
      </div>

      {/* Performance Timings Footer */}
      {timings && (
        <div className="mt-4 pt-3 border-t border-paper-border dark:border-darkpaper-border flex items-center justify-between text-[11px] text-chestnut-400 dark:text-darkpaper-dim font-mono">
          <span className="flex items-center space-x-1">
            <Clock className="w-3 h-3 text-chestnut-400 dark:text-darkpaper-dim" />
            <span>처리 시간:</span>
          </span>
          <div className="space-x-1.5">
            <span>파싱 {timings.parse_ms}ms</span>
            <span>·</span>
            <span>LLM {timings.llm_ms}ms</span>
            <span>·</span>
            <span className="text-terracotta-600 dark:text-terracotta-400 font-bold">
              검증 {timings.verify_ms}ms
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
