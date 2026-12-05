import React from "react";
import { CheckCircle2, ShieldCheck, Zap, ArrowRight, Sparkles } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

export const Hero: React.FC = () => {
  const { loadSample, isLoading } = useInterviewStore();

  return (
    <div className="relative pt-6 pb-8 md:pt-10 md:pb-12 text-center overflow-hidden">
      {/* Background glow decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-gradient-to-tr from-indigo-600/15 via-emerald-600/10 to-transparent blur-3xl -z-10 pointer-events-none" />

      {/* Pill badge */}
      <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-4">
        <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
        <span>해커톤 프로토타입 · 하이브리드 그라운딩 엔진</span>
      </div>

      {/* Main Headline */}
      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight max-w-3xl mx-auto">
        합격 자소서와 JD만 넣으세요.
        <br />
        <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-indigo-400 bg-clip-text text-transparent">
          1분 만에 허위 없는 실무 면접지
        </span>
        를 완성합니다.
      </h1>

      {/* Subtitle */}
      <p className="mt-4 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto font-normal leading-relaxed">
        AI의 그럴듯한 환각 대신, <span className="text-slate-200 font-semibold">자소서 원문과 100% 일치하는 근거 문장</span>과 면접관이 직접 파고들어야 할 핵심 검증 질문 3개를 즉시 도출합니다.
      </p>

      {/* Fast Demo CTAs */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={() => loadSample("pm")}
          disabled={isLoading}
          className="group flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white text-sm font-semibold shadow-lg shadow-indigo-600/25 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
          <span>1초 체험: PM 강민재 면접지 보기</span>
          <ArrowRight className="w-4 h-4 text-indigo-200 group-hover:translate-x-0.5 transition-transform" />
        </button>

        <button
          onClick={() => loadSample("backend")}
          disabled={isLoading}
          className="group flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white text-sm font-medium border border-slate-700/80 hover:border-slate-600 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          <Zap className="w-4 h-4 text-emerald-400 fill-emerald-400" />
          <span>백엔드 개발자 이서연 샘플 보기</span>
        </button>
      </div>

      {/* Feature Badges */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-slate-400">
        <div className="flex items-center space-x-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>코드 기반 원문 인용 엄격 대조</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <CheckCircle2 className="w-4 h-4 text-indigo-400" />
          <span>인위적 종합 점수(Fit score) 배제</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <CheckCircle2 className="w-4 h-4 text-teal-400" />
          <span>P1 심층 꼬리질문 탐지</span>
        </div>
      </div>
    </div>
  );
};
