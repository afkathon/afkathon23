import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquarePlus,
  Quote,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useInterviewStore } from '../store/interviewStore';
import type { FollowUpItem, QuestionCardData } from '../types/interview';

export interface QuestionCardProps {
  card: QuestionCardData;
  index?: number;
  isSelected?: boolean;
  onToggleSelect?: (questionId: string) => void;
  followups?: FollowUpItem[];
  isFollowupLoading?: boolean;
  followupError?: string;
  onFetchFollowUp?: (questionId: string) => void;
}

export function QuestionCard({
  card,
  index,
  isSelected: isSelectedProp,
  onToggleSelect: onToggleSelectProp,
  followups: followupsProp,
  isFollowupLoading: isFollowupLoadingProp,
  followupError: followupErrorProp,
  onFetchFollowUp: onFetchFollowUpProp,
}: QuestionCardProps) {
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  const selectedIds = useInterviewStore((state) => state.selectedIds);
  const storeFollowups = useInterviewStore(
    (state) => state.followupsByQuestionId[card.id],
  );
  const storeFollowupLoading = useInterviewStore(
    (state) => Boolean(state.followupLoadingIds[card.id]),
  );
  const storeFollowupError = useInterviewStore(
    (state) => state.followupErrors[card.id],
  );
  const toggleSelectQuestion = useInterviewStore((state) => state.toggleSelectQuestion);
  const fetchFollowUp = useInterviewStore((state) => state.fetchFollowUp);

  const isSelected = isSelectedProp ?? selectedIds.includes(card.id);
  const followups = followupsProp ?? storeFollowups ?? [];
  const isFollowupLoading = isFollowupLoadingProp ?? storeFollowupLoading;
  const followupError = followupErrorProp ?? storeFollowupError;

  const handleToggleSelect = () => {
    if (onToggleSelectProp) {
      onToggleSelectProp(card.id);
      return;
    }
    toggleSelectQuestion(card.id);
  };

  const handleFetchFollowUp = () => {
    if (onFetchFollowUpProp) {
      onFetchFollowUpProp(card.id);
      return;
    }
    void fetchFollowUp(card.id);
  };

  const hasVerifiedQuote = card.quote_verified && card.source_quote.trim().length > 0;

  return (
    <article
      className={`rounded-2xl border bg-white p-5 shadow-sm transition ${
        isSelected
          ? 'border-indigo-500 ring-2 ring-indigo-500/15'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
            {typeof index === 'number' ? `Q${index + 1}` : card.id.toUpperCase()}
          </span>

          {card.jd_requirement.trim() ? (
            <span className="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
              {card.jd_requirement}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={handleToggleSelect}
          aria-pressed={isSelected}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
            isSelected
              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {isSelected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
          <span>{isSelected ? '선택됨' : '면접지에 담기'}</span>
        </button>
      </div>

      <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900 sm:text-lg">
        {card.question}
      </h3>

      {card.verification_point.trim() ? (
        <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
          <span className="font-semibold text-slate-900">확인할 점: </span>
          <span>{card.verification_point}</span>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEvidenceOpen((prev) => !prev)}
          aria-expanded={evidenceOpen}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <Quote className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span>근거 보기</span>
          {evidenceOpen ? (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={handleFetchFollowUp}
          disabled={isFollowupLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100/70 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isFollowupLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isFollowupLoading ? '꼬리질문 생성 중...' : '이 질문 더 파보기'}</span>
        </button>
      </div>

      {evidenceOpen ? (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs sm:text-sm">
          {hasVerifiedQuote ? (
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>자소서 원문 인용 확인됨</span>
              </div>
              <blockquote className="border-l-2 border-emerald-400 pl-3 italic text-slate-700">
                “{card.source_quote}”
              </blockquote>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>원문에서 직접 인용할 수 있는 문장을 찾지 못해 AI 맥락 추론을 포함했습니다.</span>
            </div>
          )}
        </div>
      ) : null}

      {followupError ? (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
        >
          <span>{followupError}</span>
          <button
            type="button"
            onClick={handleFetchFollowUp}
            disabled={isFollowupLoading}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>다시 시도</span>
          </button>
        </div>
      ) : null}

      {followups.length > 0 ? (
        <div className="mt-3 space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
          <p className="text-xs font-semibold text-indigo-900">심층 꼬리질문</p>
          <ul className="space-y-2">
            {followups.map((item, idx) => (
              <li
                key={`${card.id}-followup-${idx}`}
                className="rounded-lg bg-white p-2.5 text-xs shadow-sm sm:text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-slate-900">{item.question}</p>
                  {item.is_inferred ? (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                      맥락 추론
                    </span>
                  ) : null}
                </div>
                {item.intent ? (
                  <p className="mt-1 text-xs text-slate-500">의도: {item.intent}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
