import React from "react";
import { RefreshCw, FileText, Sun, Moon } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";
import { useTheme } from "../hooks/useTheme";

export const Header: React.FC = () => {
  const { loadSample, resetToLanding, sessionSnapshotId } = useInterviewStore();
  const { theme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-paper-border dark:border-darkpaper-border bg-paper-canvas/95 dark:bg-darkpaper-canvas/95 backdrop-blur-xs transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={resetToLanding}
          className="flex items-center space-x-3 cursor-pointer select-none group text-left min-w-0"
        >
          <div className="w-9 h-9 rounded-lg bg-espresso-700 dark:bg-terracotta-600 text-beige-100 flex items-center justify-center font-bold text-sm shadow-sm group-hover:bg-terracotta-500 transition-colors shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-base tracking-tight text-espresso-900 dark:text-darkpaper-text group-hover:text-terracotta-600 dark:group-hover:text-terracotta-400 transition-colors whitespace-nowrap">
                INTERVIEW KIT
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-terracotta-100 dark:bg-terracotta-500/15 text-terracotta-700 dark:text-terracotta-400 border border-terracotta-200 dark:border-terracotta-500/30 whitespace-nowrap">
                원문 대조 엔진
              </span>
            </div>
            <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim hidden sm:block truncate">
              자소서·JD 원문 검증 기반 1분 실무 면접지 생성
            </p>
          </div>
        </button>

        {/* Action Pills, Sample Switcher & Theme Toggle */}
        <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
          <div className="hidden lg:flex items-center space-x-1.5 bg-paper-muted dark:bg-darkpaper-muted p-1 rounded-lg border border-paper-border dark:border-darkpaper-border">
            <span className="text-xs font-semibold text-chestnut-500 dark:text-darkpaper-dim px-2 flex items-center">
              1초 체험 샘플:
            </span>
            <button
              type="button"
              onClick={() => loadSample("pm")}
              className="text-xs font-medium px-2.5 py-1 rounded-md text-espresso-800 dark:text-darkpaper-text bg-white dark:bg-darkpaper-card hover:bg-terracotta-50 dark:hover:bg-terracotta-500/15 hover:text-terracotta-700 dark:hover:text-terracotta-400 border border-paper-border dark:border-darkpaper-border transition-colors shadow-2xs"
            >
              PM 강민재
            </button>
            <button
              type="button"
              onClick={() => loadSample("backend")}
              className="text-xs font-medium px-2.5 py-1 rounded-md text-espresso-800 dark:text-darkpaper-text bg-white dark:bg-darkpaper-card hover:bg-terracotta-50 dark:hover:bg-terracotta-500/15 hover:text-terracotta-700 dark:hover:text-terracotta-400 border border-paper-border dark:border-darkpaper-border transition-colors shadow-2xs"
            >
              백엔드 이서연
            </button>
          </div>

          {/* Light / Dark Segmented Theme Switcher */}
          <div
            role="group"
            aria-label="화면 테마 선택"
            className="flex items-center bg-paper-muted dark:bg-darkpaper-muted p-1 rounded-lg border border-paper-border dark:border-darkpaper-border"
          >
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
              aria-label="라이트 모드"
              className={`flex items-center space-x-1 px-2 py-1 rounded-md text-xs font-semibold transition-all ${
                theme === "light"
                  ? "bg-white text-espresso-900 shadow-2xs border border-paper-border"
                  : "text-chestnut-500 dark:text-darkpaper-dim hover:text-espresso-900 dark:hover:text-darkpaper-text"
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-terracotta-500" />
              <span className="hidden sm:inline">라이트</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
              aria-label="다크 모드"
              className={`flex items-center space-x-1 px-2 py-1 rounded-md text-xs font-semibold transition-all ${
                theme === "dark"
                  ? "bg-darkpaper-card text-darkpaper-text shadow-2xs border border-darkpaper-borderStrong"
                  : "text-chestnut-500 dark:text-darkpaper-dim hover:text-espresso-900 dark:hover:text-darkpaper-text"
              }`}
            >
              <Moon className="w-3.5 h-3.5 text-terracotta-400" />
              <span className="hidden sm:inline">다크</span>
            </button>
          </div>

          {sessionSnapshotId && (
            <button
              type="button"
              onClick={resetToLanding}
              className="flex items-center space-x-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-white dark:bg-darkpaper-card hover:bg-paper-muted dark:hover:bg-darkpaper-muted text-espresso-800 dark:text-darkpaper-text border border-paper-border dark:border-darkpaper-border transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-chestnut-500 dark:text-darkpaper-dim" />
              <span className="hidden sm:inline">처음으로</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
