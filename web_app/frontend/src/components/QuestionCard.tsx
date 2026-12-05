import React, { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Search,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
  Briefcase,
  Loader2,
} from "lucide-react";
import { QuestionCardData } from "../types";
import { useInterviewStore } from "../store/interviewStore";

interface QuestionCardProps {
  card: QuestionCardData;
  index: number;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({ card, index }) => {
  const {
    selectedQuestionIds,
    toggleQuestionSelection,
    fetchFollowUpForCard,
    followUpsByQuestionId,
    followUpLoadingId,
  } = useInterviewStore();

  const isSelected = selectedQuestionIds.includes(card.id);
  const [isQuoteOpen, setIsQuoteOpen] = useState(true);
  const followup = followUpsByQuestionId[card.id];
  const isFollowUpLoading = followUpLoadingId === card.id;

  return (
    <div
      className={`rounded-2xl transition-all duration-200 border ${
        isSelected
          ? "bg-slate-900/95 border-indigo-500/80 shadow-lg shadow-indigo-500/10 ring-1 ring-indigo-500/50"
          : "bg-slate-900/60 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/80"
      } p-5 sm:p-6 mb-4 relative overflow-hidden`}
    >
      {/* Selection Accent Strip */}
      {isSelected && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-emerald-400 to-indigo-600" />
      )}

      {/* Top Header: Card index, JD tag, Select toggle */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-800 text-xs font-bold text-slate-300">
            {index + 1}
          </span>
          {card.jd_requirement && (
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-xs font-medium">
              <Briefcase className="w-3 h-3 text-indigo-400" />
              <span>{card.jd_requirement}</span>
            </span>
          )}
        </div>

        {/* Selection Checkbox Button */}
        <button
          type="button"
          onClick={() => toggleQuestionSelection(card.id)}
          className={`flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
            isSelected
              ? "bg-indigo-600 text-white shadow-sm hover:bg-indigo-500"
              : "bg-slate-800/90 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-700/60"
          }`}
        >
          <div
            className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
              isSelected ? "bg-white border-white text-indigo-600" : "border-slate-500"
            }`}
          >
            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
          </div>
          <span>{isSelected ? "면접지 선택됨" : "선택하기"}</span>
        </button>
      </div>

      {/* Main Question Heading */}
      <h3 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug mb-3.5">
        {card.question}
      </h3>

      {/* Grounded Source Quote Accordion */}
      <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 overflow-hidden mb-3.5">
        <button
          type="button"
          onClick={() => setIsQuoteOpen(!isQuoteOpen)}
          className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 transition-colors"
        >
          <div className="flex items-center space-x-1.5">
            {card.quote_verified ? (
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            )}
            <span className="font-semibold text-slate-300">자소서 원문 근거</span>
            {card.quote_verified ? (
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                100% 원문 일치 검증됨
              </span>
            ) : (
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                원문 미기재 / 추론
              </span>
            )}
          </div>
          {isQuoteOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {isQuoteOpen && (
          <div className="px-3.5 pb-3 pt-1 border-t border-slate-800/50">
            {card.source_quote ? (
              <p className="text-xs text-emerald-200/90 italic bg-emerald-950/20 p-2.5 rounded-lg border-l-2 border-emerald-400 font-mono leading-relaxed">
                "{card.source_quote}"
              </p>
            ) : (
              <p className="text-xs text-slate-500 italic p-1">
                자소서 원문에 명시적 인용 문장이 없습니다 (AI 역량 추론 질문).
              </p>
            )}
          </div>
        )}
      </div>

      {/* Verification Point Callout */}
      {card.verification_point && (
        <div className="rounded-xl bg-amber-500/5 border border-amber-500/15 p-3 flex items-start space-x-2 mb-3.5">
          <HelpCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-semibold text-amber-300">면접관 검증 포인트: </span>
            <span className="text-slate-300 leading-relaxed">{card.verification_point}</span>
          </div>
        </div>
      )}

      {/* Deep-dive follow-up result (if already generated) */}
      {followup && (
        <div className="mt-4 pt-4 border-t border-slate-800 animate-fade-in">
          <div className="rounded-xl bg-indigo-950/30 border border-indigo-500/25 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-300 flex items-center space-x-1.5">
                <Search className="w-3.5 h-3.5 text-indigo-400" />
                <span>심층 꼬리질문 (Follow-Up)</span>
              </span>
              {followup.is_inferred ? (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 font-medium">
                  ⚠️ 자소서 외 추론 문맥
                </span>
              ) : (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-medium">
                  원문 기반 심층
                </span>
              )}
            </div>

            <p className="text-sm font-semibold text-slate-100 leading-snug">
              👉 {followup.followup_question}
            </p>

            <div className="text-xs text-slate-400 space-y-1 pt-1">
              <p>
                <strong className="text-slate-300">질문 의도:</strong> {followup.intent}
              </p>
              {followup.inference_note && (
                <p className="text-amber-300/90 text-[11px]">
                  💡 <strong>검증 유의점:</strong> {followup.inference_note}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Deep Dive Action Button (if not generated yet) */}
      {!followup && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => fetchFollowUpForCard(card)}
            disabled={isFollowUpLoading}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white text-xs font-medium border border-slate-700 transition-colors disabled:opacity-50"
          >
            {isFollowUpLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                <span>심층 꼬리질문 추론 중...</span>
              </>
            ) : (
              <>
                <Search className="w-3.5 h-3.5 text-indigo-400" />
                <span>이 질문 더 파보기 (꼬리질문 생성)</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
