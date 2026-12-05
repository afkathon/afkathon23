import { ArrowRight, FileText, ShieldAlert, Sparkles } from 'lucide-react';
import { useInterviewStore } from '../store/interviewStore';
import type { SampleName } from '../types/interview';

export interface LandingViewProps {
  onStartSample?: (sampleName?: SampleName) => void;
  onStartCustom?: () => void;
}

export function LandingView({ onStartSample, onStartCustom }: LandingViewProps) {
  const loadSample = useInterviewStore((state) => state.loadSample);
  const setViewMode = useInterviewStore((state) => state.setViewMode);
  const analyzeStage = useInterviewStore((state) => state.analyzeStage);
  const analyzeError = useInterviewStore((state) => state.analyzeError);

  const isLoading = analyzeStage === 'generating' || analyzeStage === 'extracting';

  const handleSampleClick = () => {
    if (onStartSample) {
      onStartSample('pm_sample');
      return;
    }
    void loadSample('pm_sample');
  };

  const handleCustomClick = () => {
    if (onStartCustom) {
      onStartCustom();
      return;
    }
    setViewMode('upload');
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>1분 면접 준비 워크스페이스</span>
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          자소서·JD 기반 핵심 질문 3개와
          <br className="hidden sm:inline" /> 원문 근거를 1분 안에 정리하세요
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          지원자의 자기소개서에서 검증이 필요한 포인트를 추출하고, 원문 인용 대조를 거친 면접 질문을 빠르게 골라 면접지로 내보낼 수 있습니다.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleSampleClick}
            disabled={isLoading}
            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{isLoading ? '샘플 불러오는 중...' : '샘플로 체험하기'}</span>
          </button>

          <button
            type="button"
            onClick={handleCustomClick}
            disabled={isLoading}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>내 자료로 시작하기</span>
            <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
          </button>
        </div>

        {analyzeStage === 'error' && analyzeError ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {analyzeError}
          </div>
        ) : null}

        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p>
            직접 자료를 업로드해 분석할 경우, 입력한 <strong>문서가 외부 AI 모델로 전송됩니다</strong>. 개인식별정보(연락처, 주민번호 등)는 제외하고 업로드해 주세요.
          </p>
        </div>
      </div>
    </section>
  );
}
