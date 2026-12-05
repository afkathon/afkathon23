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
      className={`rounded-2xl transition-all duration-150 border ${
        isSelected
          ? "bg-white dark:bg-darkpaper-card border-terracotta-500 ring-2 ring-terracotta-500/20 shadow-sm"
          : "bg-white dark:bg-darkpaper-card border-paper-border dark:border-darkpaper-border hover:border-paper-borderStrong dark:hover:border-darkpaper-borderStrong shadow-2xs"
      } p-5 sm:p-6 mb-4 relative overflow-hidden`}
    >
      {/* Top Header: Card index, JD tag, Select toggle */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-paper-muted dark:bg-darkpaper-muted text-xs font-bold text-chestnut-600 dark:text-darkpaper-subtext border border-paper-border dark:border-darkpaper-border">
            {index + 1}
          </span>
          {card.jd_requirement && (
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-beige-100 dark:bg-darkpaper-muted text-espresso-800 dark:text-darkpaper-subtext border border-beige-300 dark:border-darkpaper-border text-xs font-medium">
              <Briefcase className="w-3 h-3 text-terracotta-600 dark:text-terracotta-400" />
              <span>{card.jd_requirement}</span>
            </span>
          )}
        </div>

        {/* Selection Checkbox Button */}
        <button
          type="button"
          onClick={() => toggleQuestionSelection(card.id)}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
            isSelected
              ? "bg-terracotta-500 text-white shadow-2xs hover:bg-terracotta-600"
              : "bg-paper-muted dark:bg-darkpaper-muted text-espresso-800 dark:text-darkpaper-text hover:bg-beige-200 dark:hover:bg-darkpaper-border border border-paper-border dark:border-darkpaper-border"
          }`}
        >
          <div
            className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
              isSelected
                ? "bg-white border-white text-terracotta-600"
                : "border-chestnut-400 dark:border-darkpaper-dim"
            }`}
          >
            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
          </div>
          <span>{isSelected ? "면접지 선택됨" : "선택하기"}</span>
        </button>
      </div>

      {/* Main Question Heading */}
      <h3 className="text-base sm:text-lg font-bold text-espresso-950 dark:text-darkpaper-text tracking-tight leading-snug mb-3.5 break-keep">
        {card.question}
      </h3>

      {/* Grounded Source Quote Accordion */}
      <div className="rounded-xl bg-paper-canvas dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border overflow-hidden mb-3.5">
        <button
          type="button"
          onClick={() => setIsQuoteOpen(!isQuoteOpen)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-chestnut-600 dark:text-darkpaper-subtext hover:bg-paper-muted dark:hover:bg-darkpaper-muted transition-colors"
        >
          <div className="flex items-center space-x-2">
            {card.quote_verified ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            )}
            <span className="font-semibold text-espresso-900 dark:text-darkpaper-text">
              자소서 원문 근거
            </span>
            {card.quote_verified ? (
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 font-semibold whitespace-nowrap">
                원문 100% 일치
              </span>
            ) : (
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-semibold whitespace-nowrap">
                원문 미기재 / 추론
              </span>
            )}
          </div>
          {isQuoteOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-chestnut-400 dark:text-darkpaper-dim" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-chestnut-400 dark:text-darkpaper-dim" />
          )}
        </button>

        {isQuoteOpen && (
          <div className="px-3.5 pb-3 pt-1 border-t border-paper-border dark:border-darkpaper-border">
            {card.source_quote ? (
              <p className="text-xs text-espresso-900 dark:text-darkpaper-subtext italic bg-white dark:bg-darkpaper-card p-3 rounded-lg border-l-3 border-terracotta-500 font-mono leading-relaxed shadow-2xs">
                "{card.source_quote}"
              </p>
            ) : (
              <p className="text-xs text-chestnut-400 dark:text-darkpaper-dim italic p-1">
                자소서 원문에 명시적 인용 문장이 없습니다 (AI 역량 추론 질문).
              </p>
            )}
          </div>
        )}
      </div>

      {/* Verification Point Callout */}
      {card.verification_point && (
        <div className="rounded-xl bg-beige-50 dark:bg-darkpaper-muted/70 border border-beige-300 dark:border-darkpaper-border p-3 flex items-start space-x-2 mb-3.5">
          <HelpCircle className="w-4 h-4 text-terracotta-600 dark:text-terracotta-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <span className="font-bold text-espresso-900 dark:text-darkpaper-text">
              면접관 검증 포인트:{" "}
            </span>
            <span className="text-chestnut-600 dark:text-darkpaper-subtext">
              {card.verification_point}
            </span>
          </div>
        </div>
      )}

      {/* Deep-dive follow-up result (if already generated) */}
      {followup && (
        <div className="mt-4 pt-4 border-t border-paper-border dark:border-darkpaper-border">
          <div className="rounded-xl bg-terracotta-50/60 dark:bg-terracotta-500/10 border border-terracotta-200 dark:border-terracotta-500/25 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-terracotta-700 dark:text-terracotta-400 flex items-center space-x-1.5">
                <Search className="w-3.5 h-3.5 text-terracotta-600 dark:text-terracotta-400" />
                <span>심층 꼬리질문 (Follow-Up)</span>
              </span>
              {followup.is_inferred ? (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-medium">
                  자소서 외 추론 문맥
                </span>
              ) : (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 font-medium">
                  원문 기반 심층
                </span>
              )}
            </div>

            <p className="text-sm font-semibold text-espresso-950 dark:text-darkpaper-text leading-snug">
              👉 {followup.followup_question}
            </p>

            <div className="text-xs text-chestnut-600 dark:text-darkpaper-subtext space-y-1 pt-1">
              <p>
                <strong className="text-espresso-900 dark:text-darkpaper-text">질문 의도:</strong>{" "}
                {followup.intent}
              </p>
              {followup.inference_note && (
                <p className="text-terracotta-700 dark:text-terracotta-400 text-[11px]">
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
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-darkpaper-muted hover:bg-paper-muted dark:hover:bg-darkpaper-border text-espresso-800 dark:text-darkpaper-text text-xs font-medium border border-paper-border dark:border-darkpaper-border transition-colors disabled:opacity-50 shadow-2xs"
          >
            {isFollowUpLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-terracotta-600 dark:text-terracotta-400" />
                <span>심층 꼬리질문 추론 중...</span>
              </>
            ) : (
              <>
                <Search className="w-3.5 h-3.5 text-terracotta-600 dark:text-terracotta-400" />
                <span>이 질문 더 파보기 (꼬리질문 생성)</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
