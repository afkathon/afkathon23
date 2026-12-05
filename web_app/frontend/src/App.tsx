import React from 'react';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { UploadPanel } from './components/UploadPanel';
import { QuestionCard } from './components/QuestionCard';
import { InterviewSheet } from './components/InterviewSheet';
import { MobileSelectionBar } from './components/MobileSelectionBar';
import { useInterviewStore } from './store/interviewStore';
import { ArrowLeft, Sparkles, AlertTriangle } from 'lucide-react';

export default function App() {
  const { questions, candidateName, targetRole, resetToLanding, errorMessage } = useInterviewStore();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        {errorMessage && (
          <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-sm flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          </div>
        )}

        {questions.length === 0 ? (
          <div className="space-y-8">
            <Hero />
            <UploadPanel />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Questions List */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-4">
              {/* Candidate Info Banner & Back Button */}
              <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                <div className="flex items-center space-x-3">
                  <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      {candidateName || '지원자'} · <span className="text-indigo-300 font-medium">{targetRole || '직무 미기재'}</span>
                    </h2>
                    <p className="text-xs text-slate-400">
                      총 {questions.length}개의 맞춤 검증 질문이 생성되었습니다. 핵심 질문을 선택하세요.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetToLanding}
                  className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>새 분석</span>
                </button>
              </div>

              {/* Questions */}
              <div className="space-y-4">
                {questions.map((card, idx) => (
                  <QuestionCard key={card.id} card={card} index={idx} />
                ))}
              </div>
            </div>

            {/* Right Column: Desktop Sticky Interview Sheet */}
            <div className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-20">
              <InterviewSheet />
            </div>
          </div>
        )}
      </main>

      <MobileSelectionBar />
    </div>
  );
}
