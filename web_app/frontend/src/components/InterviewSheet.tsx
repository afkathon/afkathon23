import React, { useState } from "react";
import {
  FileDown,
  Copy,
  Check,
  Clock,
  Trash2,
  AlertCircle,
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
    sessionSnapshotId,
  } = useInterviewStore();

  const [copied, setCopied] = useState(false);

  const selectedCards = questions.filter((q) => selectedQuestionIds.includes(q.id));

  const handleCopy = async () => {
    const md = getFormattedMarkdown();
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert("클립보드 복사에 실패했습니다.");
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
    <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 shadow-xl backdrop-blur-md sticky top-20">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3.5 mb-4">
        <div>
          <h3 className="font-bold text-base text-white flex items-center space-x-2">
            <span>최종 면접지</span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                selectedCards.length === 3
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : selectedCards.length > 3
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  : "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
              }`}
            >
              {selectedCards.length} / 3 선택
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {candidateName} ({targetRole})
          </p>
        </div>

        {sessionSnapshotId && (
          <span className="text-[10px] font-mono text-slate-500 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
            {sessionSnapshotId.slice(0, 10)}...
          </span>
        )}
      </div>

      {/* Selected Items List */}
      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1 mb-4">
        {selectedCards.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-xs">
            <AlertCircle className="w-6 h-6 mx-auto mb-2 text-slate-600" />
            <p>선택된 질문이 없습니다.</p>
            <p className="mt-1">좌측 카드에서 최대 3개의 핵심 질문을 선택하세요.</p>
          </div>
        ) : (
          selectedCards.map((card, idx) => (
            <div
              key={card.id}
              className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 group hover:border-slate-700 transition-colors text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-indigo-400 shrink-0">Q{idx + 1}.</span>
                <p className="text-slate-200 line-clamp-2 leading-relaxed flex-1">
                  {card.question}
                </p>
                <button
                  type="button"
                  onClick={() => toggleQuestionSelection(card.id)}
                  title="선택 해제"
                  className="text-slate-500 hover:text-red-400 p-0.5 opacity-60 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {card.jd_requirement && (
                <div className="mt-1.5 text-[10px] text-slate-400">
                  <span className="text-indigo-400 font-medium">요건:</span> {card.jd_requirement}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Export Action Buttons */}
      <div className="space-y-2 pt-2 border-t border-slate-800">
        <button
          type="button"
          onClick={handleCopy}
          disabled={selectedCards.length === 0}
          className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center space-x-2 shadow-sm transition-all"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-300 stroke-[3]" />
              <span className="text-emerald-200">클립보드에 복사 완료!</span>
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
          className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 hover:text-white font-medium text-xs flex items-center justify-center space-x-2 border border-slate-700/80 transition-all"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>Markdown (.md) 다운로드</span>
        </button>
      </div>

      {/* Performance Timings Footer */}
      {timings && (
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 font-mono">
          <span className="flex items-center space-x-1">
            <Clock className="w-3 h-3 text-slate-500" />
            <span>처리 시간:</span>
          </span>
          <div className="space-x-2">
            <span>파싱 {timings.parse_ms}ms</span>
            <span>·</span>
            <span>LLM {timings.llm_ms}ms</span>
            <span>·</span>
            <span className="text-emerald-400">검증 {timings.verify_ms}ms</span>
          </div>
        </div>
      )}
    </div>
  );
};
