import React, { useEffect, useMemo, useRef, useState } from "react";
import { Briefcase, FileText, ShieldCheck } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";
import {
  buildHighlightedSegments,
  computeHighlightMatches,
  TextSegment,
} from "../utils/groundingHighlight";

interface SourceDocumentViewerProps {
  layout: "split" | "modal";
  activeQuestionId: string | null;
  jumpNonce?: number;
  onSelectQuestion?: (questionId: string) => void;
}

export const SourceDocumentViewer: React.FC<SourceDocumentViewerProps> = ({
  layout,
  activeQuestionId,
  jumpNonce = 0,
  onSelectQuestion,
}) => {
  const { coverLetter, jd, questions } = useInterviewStore();
  const [activeTab, setActiveTab] = useState<"cover_letter" | "jd">("cover_letter");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const clMatches = useMemo(
    () => computeHighlightMatches(coverLetter, questions, "source_quote"),
    [coverLetter, questions]
  );

  const jdMatches = useMemo(
    () => computeHighlightMatches(jd, questions, "jd_requirement"),
    [jd, questions]
  );

  const clSegments = useMemo(
    () => buildHighlightedSegments(coverLetter, clMatches, activeQuestionId),
    [coverLetter, clMatches, activeQuestionId]
  );

  const jdSegments = useMemo(
    () => buildHighlightedSegments(jd, jdMatches, activeQuestionId),
    [jd, jdMatches, activeQuestionId]
  );

  const verifiedQuestionsCount = useMemo(
    () => questions.filter((q) => q.quote_verified && q.source_quote).length,
    [questions]
  );

  const matchedClIds = useMemo(
    () => new Set(clMatches.map((m) => m.questionId)),
    [clMatches]
  );

  // activeQuestionId 변경 시 해당 하이라이트 문장으로 부드럽게 자동 스크롤
  useEffect(() => {
    if (!activeQuestionId) return;
    if (layout === "split" && activeTab !== "cover_letter" && matchedClIds.has(activeQuestionId)) {
      setActiveTab("cover_letter");
    }

    const timer = window.setTimeout(() => {
      const root = containerRef.current;
      if (!root) return;
      const target = root.querySelector<HTMLElement>(
        `[data-highlight-qid="${activeQuestionId}"]`
      );
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 60);

    return () => window.clearTimeout(timer);
  }, [activeQuestionId, jumpNonce, layout, activeTab, matchedClIds]);

  const renderSegments = (segments: TextSegment[], docType: "cover_letter" | "jd") => {
    const isDark = layout === "split";
    return segments.map((seg, idx) => {
      if (!seg.match) {
        return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
      }
      const isFocused = seg.match.questionId === activeQuestionId;
      const qLabel = `Q${seg.match.questionIndex + 1}`;
      const baseMarkClass = isDark
        ? isFocused
          ? "bg-amber-400/35 text-amber-50 ring-2 ring-amber-400 rounded px-1 py-0.5 transition-all cursor-pointer"
          : "bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/35 border-b border-emerald-400/60 rounded-xs px-0.5 transition-all cursor-pointer"
        : isFocused
        ? "bg-amber-200 text-espresso-950 ring-2 ring-terracotta-500 rounded px-1 py-0.5 transition-all cursor-pointer"
        : "bg-emerald-100/90 text-espresso-950 hover:bg-emerald-200 border-b border-emerald-500/70 rounded-xs px-0.5 transition-all cursor-pointer";

      const badgeClass = isDark
        ? isFocused
          ? "bg-amber-400 text-slate-950"
          : "bg-emerald-500/80 text-slate-950"
        : isFocused
        ? "bg-terracotta-600 text-white"
        : "bg-emerald-600 text-white";

      return (
        <mark
          key={`${docType}_${seg.match.questionId}_${idx}`}
          data-highlight-qid={docType === "cover_letter" ? seg.match.questionId : undefined}
          onClick={() => onSelectQuestion?.(seg.match!.questionId)}
          title={`${qLabel} 근거 문장 — 클릭하여 질문 카드로 이동`}
          className={baseMarkClass}
        >
          <span
            className={`inline-block align-middle text-[10px] font-bold font-sans px-1.5 py-0 rounded mr-1 select-none ${badgeClass}`}
          >
            {qLabel}
          </span>
          {seg.text}
        </mark>
      );
    });
  };

  if (layout === "modal") {
    return (
      <div ref={containerRef} className="space-y-4">
        {/* Quick Jump & Grounding Proof Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-paper-canvas border border-paper-border">
          <div className="flex items-center space-x-2 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold text-espresso-900">
              원문 근거 {clMatches.length} / {verifiedQuestionsCount || questions.length}건 하이라이트 매칭
            </span>
          </div>
          <div className="flex items-center flex-wrap gap-1.5">
            {questions.map((q, idx) => {
              const matched = matchedClIds.has(q.id);
              const isFocused = activeQuestionId === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  disabled={!matched}
                  onClick={() => onSelectQuestion?.(q.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                    isFocused
                      ? "bg-terracotta-600 text-white"
                      : matched
                      ? "bg-emerald-100 text-emerald-900 hover:bg-emerald-200 border border-emerald-300"
                      : "bg-paper-muted text-chestnut-400 opacity-50 cursor-not-allowed"
                  }`}
                >
                  Q{idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2-Column Cover Letter & JD */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-xl bg-beige-50/60 border border-beige-200 p-4">
            <h4 className="font-semibold text-xs text-espresso-900 flex items-center justify-between mb-3">
              <span className="flex items-center space-x-1.5">
                <FileText className="w-4 h-4 text-terracotta-600" />
                <span>자소서 원문 (Input)</span>
              </span>
              <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                {clMatches.length}건 대조됨
              </span>
            </h4>
            <div className="text-xs text-espresso-900 leading-relaxed font-mono whitespace-pre-wrap max-h-[480px] overflow-y-auto pr-2">
              {coverLetter ? renderSegments(clSegments, "cover_letter") : "(자소서 원문 없음)"}
            </div>
          </div>

          <div className="rounded-xl bg-beige-50/60 border border-beige-200 p-4">
            <h4 className="font-semibold text-xs text-espresso-900 flex items-center justify-between mb-3">
              <span className="flex items-center space-x-1.5">
                <Briefcase className="w-4 h-4 text-chestnut-500" />
                <span>채용 공고 (JD)</span>
              </span>
              {jdMatches.length > 0 && (
                <span className="text-[10px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                  {jdMatches.length}건 요건 매핑
                </span>
              )}
            </h4>
            <div className="text-xs text-espresso-900 leading-relaxed font-mono whitespace-pre-wrap max-h-[480px] overflow-y-auto pr-2">
              {jd ? renderSegments(jdSegments, "jd") : "(채용 공고 미입력)"}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Split View Panel (Dark Slate theme matching App.tsx)
  return (
    <div
      ref={containerRef}
      className="rounded-2xl bg-slate-900/95 border border-slate-800 shadow-xl flex flex-col overflow-hidden"
    >
      {/* Header & Tabs */}
      <div className="px-4 py-3.5 border-b border-slate-800 space-y-3 bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-bold text-white">입력 원문 대조 뷰어 (Input)</span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {clMatches.length} / {verifiedQuestionsCount || questions.length}건 일치
            </span>
          </div>

          <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[11px]">
            <button
              type="button"
              onClick={() => setActiveTab("cover_letter")}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                activeTab === "cover_letter"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              자소서 ({clMatches.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("jd")}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                activeTab === "jd"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              JD {jd ? `(${jdMatches.length})` : "(없음)"}
            </button>
          </div>
        </div>

        {/* Quick Question Jump Pills */}
        <div className="flex items-center flex-wrap gap-1.5">
          <span className="text-[11px] text-slate-400 mr-1">근거 점프:</span>
          {questions.map((q, idx) => {
            const matched = matchedClIds.has(q.id);
            const isFocused = activeQuestionId === q.id;
            return (
              <button
                key={q.id}
                type="button"
                disabled={!matched}
                onClick={() => {
                  setActiveTab("cover_letter");
                  onSelectQuestion?.(q.id);
                }}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                  isFocused
                    ? "bg-amber-400 text-slate-950 shadow-sm"
                    : matched
                    ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30"
                    : "bg-slate-800 text-slate-500 opacity-50 cursor-not-allowed"
                }`}
              >
                Q{idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Highlighted Document Body */}
      <div className="p-4 overflow-y-auto max-h-[calc(100vh-230px)] text-xs text-slate-200 leading-relaxed font-mono whitespace-pre-wrap bg-slate-950/60">
        {activeTab === "cover_letter"
          ? coverLetter
            ? renderSegments(clSegments, "cover_letter")
            : "(자소서 원문이 없습니다)"
          : jd
          ? renderSegments(jdSegments, "jd")
          : "(채용 공고가 입력되지 않았습니다)"}
      </div>
    </div>
  );
};
