import React from "react";
import { ShieldCheck, CheckCircle2, ArrowRight } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

export const Hero: React.FC = () => {
  const { loadSample, isLoading } = useInterviewStore();

  return (
    <div className="pt-6 pb-8 md:pt-10 md:pb-12 text-center">
      {/* Category / Badge */}
      <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-terracotta-50 dark:bg-terracotta-500/15 border border-terracotta-200 dark:border-terracotta-500/30 text-terracotta-700 dark:text-terracotta-400 text-xs font-medium mb-4">
        <span>서류 기반 심층 면접 솔루션</span>
        <span className="text-terracotta-400">·</span>
        <span className="font-semibold">코드 기반 그라운딩 검증</span>
      </div>

      {/* Main Headline */}
      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-espresso-950 dark:text-darkpaper-text tracking-tight leading-tight max-w-3xl mx-auto break-keep">
        합격 자소서와 채용 공고만으로,
        <br />
        <span className="text-terracotta-500 dark:text-terracotta-400 underline decoration-terracotta-200 dark:decoration-terracotta-500/40 decoration-wavy decoration-2 underline-offset-8">
          허위 없는 실무 면접지
        </span>
        를 완성합니다.
      </h1>

      {/* Subtitle */}
      <p className="mt-5 text-base sm:text-lg text-chestnut-500 dark:text-darkpaper-subtext max-w-2xl mx-auto leading-relaxed break-keep">
        AI 환각을 원천 차단하고,{" "}
        <strong className="text-espresso-900 dark:text-darkpaper-text font-semibold">
          자소서 원문과 100% 일치하는 근거 인용문
        </strong>
        과 면접관이 직접 파고들어야 할 핵심 검증 질문 3개를 즉시 도출합니다.
      </p>

      {/* Fast Demo CTAs */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => loadSample("pm")}
          disabled={isLoading}
          className="group flex items-center space-x-2 px-5 py-3 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 active:bg-terracotta-700 text-white text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
        >
          <span>1초 체험: PM 강민재 면접지 보기</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
        </button>

        <button
          type="button"
          onClick={() => loadSample("backend")}
          disabled={isLoading}
          className="group flex items-center space-x-2 px-5 py-3 rounded-xl bg-white dark:bg-darkpaper-card hover:bg-paper-muted dark:hover:bg-darkpaper-muted text-espresso-900 dark:text-darkpaper-text text-sm font-semibold border border-paper-borderStrong dark:border-darkpaper-borderStrong shadow-2xs transition-all disabled:opacity-50"
        >
          <span>백엔드 개발자 이서연 샘플 보기</span>
        </button>
      </div>

      {/* Feature Badges */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-xs text-chestnut-500 dark:text-darkpaper-dim">
        <div className="flex items-center space-x-1.5">
          <ShieldCheck className="w-4 h-4 text-terracotta-500 dark:text-terracotta-400" />
          <span>코드 기반 자소서 원문 인용 일치 검증</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <CheckCircle2 className="w-4 h-4 text-espresso-700 dark:text-terracotta-400" />
          <span>인위적 적합도 점수(Fit score) 배제</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <CheckCircle2 className="w-4 h-4 text-terracotta-600 dark:text-terracotta-400" />
          <span>원문 기반 심층 꼬리질문 도출</span>
        </div>
      </div>
    </div>
  );
};
