import React from "react";
import { Sparkles, RefreshCw, Zap } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

export const Header: React.FC = () => {
  const { loadSample, resetToLanding, sessionSnapshotId } = useInterviewStore();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <div
          onClick={resetToLanding}
          className="flex items-center space-x-3 cursor-pointer group select-none"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-emerald-400 p-[1px] shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-200">
            <div className="w-full h-full bg-slate-950 rounded-[11px] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-base tracking-tight text-white group-hover:text-indigo-300 transition-colors">
                INTERVIEW KIT
              </span>
              <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Grounding v1.0
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              자소서·JD 원문 검증 기반 1분 면접지 생성기
            </p>
          </div>
        </div>

        {/* Action Pills & Sample Switcher */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <div className="hidden md:flex items-center space-x-1.5 bg-slate-900/90 p-1 rounded-lg border border-slate-800">
            <span className="text-xs font-medium text-slate-400 px-2 flex items-center">
              <Zap className="w-3 h-3 text-amber-400 mr-1" />
              1초 체험:
            </span>
            <button
              onClick={() => loadSample("pm")}
              className="text-xs font-medium px-2.5 py-1 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              PM 강민재
            </button>
            <button
              onClick={() => loadSample("backend")}
              className="text-xs font-medium px-2.5 py-1 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              백엔드 이서연
            </button>
          </div>

          {sessionSnapshotId && (
            <button
              onClick={resetToLanding}
              className="flex items-center space-x-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 hover:border-slate-700 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">처음으로</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
