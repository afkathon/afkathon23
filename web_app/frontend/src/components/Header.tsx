import React from "react";
import { RefreshCw, FileText, ArrowRight } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

export const Header: React.FC = () => {
  const { loadSample, resetToLanding, sessionSnapshotId } = useInterviewStore();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-paper-border bg-paper-canvas/95 backdrop-blur-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <div
          onClick={resetToLanding}
          className="flex items-center space-x-3 cursor-pointer select-none group"
        >
          <div className="w-9 h-9 rounded-lg bg-espresso-700 text-beige-100 flex items-center justify-center font-bold text-sm shadow-sm group-hover:bg-terracotta-500 transition-colors">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-base tracking-tight text-espresso-900 group-hover:text-terracotta-600 transition-colors">
                INTERVIEW KIT
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-terracotta-100 text-terracotta-700 border border-terracotta-200">
                원문 대조 엔진
              </span>
            </div>
            <p className="text-xs text-chestnut-500 hidden sm:block">
              자소서·JD 원문 검증 기반 1분 실무 면접지 생성
            </p>
          </div>
        </div>

        {/* Action Pills & Sample Switcher */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <div className="hidden md:flex items-center space-x-1.5 bg-paper-muted p-1 rounded-lg border border-paper-border">
            <span className="text-xs font-semibold text-chestnut-500 px-2 flex items-center">
              1초 체험 샘플:
            </span>
            <button
              onClick={() => loadSample("pm")}
              className="text-xs font-medium px-2.5 py-1 rounded-md text-espresso-800 bg-white hover:bg-terracotta-50 hover:text-terracotta-700 border border-paper-border transition-colors shadow-2xs"
            >
              PM 강민재
            </button>
            <button
              onClick={() => loadSample("backend")}
              className="text-xs font-medium px-2.5 py-1 rounded-md text-espresso-800 bg-white hover:bg-terracotta-50 hover:text-terracotta-700 border border-paper-border transition-colors shadow-2xs"
            >
              백엔드 이서연
            </button>
            <button
              onClick={() => loadSample("frontend")}
              className="text-xs font-medium px-2.5 py-1 rounded-md text-espresso-800 bg-white hover:bg-terracotta-50 hover:text-terracotta-700 border border-paper-border transition-colors shadow-2xs"
            >
              FE 김태양
            </button>
          </div>

          {sessionSnapshotId && (
            <button
              onClick={resetToLanding}
              className="flex items-center space-x-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-white hover:bg-paper-muted text-espresso-800 border border-paper-border transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-chestnut-500" />
              <span className="hidden sm:inline">처음으로</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
