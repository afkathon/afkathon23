import { useRef, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileUp,
  Loader2,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useInterviewStore } from '../store/interviewStore';

export interface UploadPanelProps {
  onBack?: () => void;
}

export function UploadPanel({ onBack }: UploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formInputs = useInterviewStore((state) => state.formInputs);
  const analyzeStage = useInterviewStore((state) => state.analyzeStage);
  const analyzeError = useInterviewStore((state) => state.analyzeError);
  const setFormInputs = useInterviewStore((state) => state.setFormInputs);
  const setViewMode = useInterviewStore((state) => state.setViewMode);
  const runAnalyze = useInterviewStore((state) => state.runAnalyze);

  const isLoading = analyzeStage === 'extracting' || analyzeStage === 'generating';

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setFormInputs({ selectedFile: file });
  };

  const handleClearFile = () => {
    setFormInputs({ selectedFile: null });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAnalyze();
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    setViewMode('landing');
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
              지원자 자료 입력
            </h2>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              합격자소서(파일 또는 텍스트)와 선택적 채용 공고(JD)를 입력하면 핵심 질문을 생성합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleBack}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>처음으로</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="cover-letter-file"
              className="block text-sm font-semibold text-slate-800"
            >
              합격자소서 파일 업로드 (PDF, TXT, MD)
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label
                htmlFor="cover-letter-file"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50/40"
              >
                <FileUp className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <span>파일 선택</span>
              </label>
              <input
                ref={fileInputRef}
                id="cover-letter-file"
                type="file"
                accept=".pdf,.txt,.md"
                onChange={handleFileChange}
                disabled={isLoading}
                className="sr-only"
              />

              {formInputs.selectedFile ? (
                <div className="inline-flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800">
                  <span>{formInputs.selectedFile.name}</span>
                  <button
                    type="button"
                    onClick={handleClearFile}
                    disabled={isLoading}
                    aria-label="선택한 파일 제거"
                    className="rounded p-0.5 hover:bg-indigo-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500">
                  파일이 없으면 아래 입력란에 직접 붙여넣으세요.
                </span>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="cover-letter-text"
              className="block text-sm font-semibold text-slate-800"
            >
              합격자소서 텍스트
            </label>
            <textarea
              id="cover-letter-text"
              rows={7}
              value={formInputs.coverLetterText}
              onChange={(e) => setFormInputs({ coverLetterText: e.target.value })}
              disabled={isLoading}
              placeholder="지원자의 자기소개서 본문을 붙여넣어 주세요..."
              className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="jd-text" className="block text-sm font-semibold text-slate-800">
              채용 공고 (JD) <span className="font-normal text-slate-500">(선택 사항)</span>
            </label>
            <textarea
              id="jd-text"
              rows={4}
              value={formInputs.jdText}
              onChange={(e) => setFormInputs({ jdText: e.target.value })}
              disabled={isLoading}
              placeholder="주요 업무 및 자격 요건을 입력하면 직무 요건과 매핑된 질문을 생성합니다..."
              className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>문서가 외부 AI 모델로 전송됩니다. 민감한 개인정보는 제외해 주세요.</span>
          </div>

          {isLoading ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4"
            >
              <div className="flex items-center gap-6 text-sm">
                <div className="flex items-center gap-2 font-medium text-indigo-800">
                  {analyzeStage === 'extracting' ? (
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  )}
                  <span>문서 추출 중</span>
                </div>
                <div
                  className={`flex items-center gap-2 font-medium ${
                    analyzeStage === 'generating' ? 'text-indigo-800' : 'text-slate-400'
                  }`}
                >
                  {analyzeStage === 'generating' ? (
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-slate-300" />
                  )}
                  <span>질문 생성 중</span>
                </div>
              </div>
            </div>
          ) : null}

          {analyzeStage === 'error' && analyzeError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{analyzeError}</span>
              </div>
              <button
                type="button"
                onClick={() => void runAnalyze()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>재시도</span>
              </button>
            </div>
          ) : null}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{analyzeStage === 'extracting' ? '문서 추출 중...' : '질문 생성 중...'}</span>
                </>
              ) : (
                <span>질문 생성하기</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
