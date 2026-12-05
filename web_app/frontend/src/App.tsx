import React from 'react';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { UploadPanel } from './components/UploadPanel';
import { QuestionCard } from './components/QuestionCard';
import { InterviewSheet } from './components/InterviewSheet';
import { MobileSelectionBar } from './components/MobileSelectionBar';
import { useInterviewStore } from './store/interviewStore';
import { ArrowLeft, FileCheck, AlertTriangle } from 'lucide-react';

export default function App() {
  const { questions, candidateName, targetRole, resetToLanding, errorMessage } = useInterviewStore();

  return (
    <div className="min-h-screen bg-paper-canvas text-espresso-950 flex flex-col font-sans">
      <Header />

      <main className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 ${questions.length > 0 ? 'pb-24 lg:pb-8' : ''}`}>
        {errorMessage && questions.length > 0 && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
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
              <div className="flex items-center justify-between p-4 sm:p-5 rounded-2xl bg-white border border-paper-border shadow-2xs">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-terracotta-50 text-terracotta-600 border border-terracotta-100">
                    <FileCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-espresso-950">
                      {candidateName || '지원자'} · <span className="text-terracotta-600 font-semibold">{targetRole || '직무 미기재'}</span>
                    </h2>
                    <p className="text-xs text-chestnut-500">
                      총 {questions.length}개의 맞춤 검증 질문이 도출되었습니다. 최종 면접지에 담을 질문을 선택하세요.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetToLanding}
                  className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-espresso-800 bg-paper-muted hover:bg-beige-200 border border-paper-border transition-colors whitespace-nowrap shrink-0"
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
