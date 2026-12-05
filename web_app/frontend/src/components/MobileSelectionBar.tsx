import React from "react";
import { ListFilter, X } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";
import { InterviewSheet } from "./InterviewSheet";

export const MobileSelectionBar: React.FC = () => {
  const { selectedQuestionIds, isMobileSheetOpen, setMobileSheetOpen, questions } = useInterviewStore();

  if (questions.length === 0) return null;

  return (
    <>
      {/* Mobile Floating Bottom Bar */}
      <div className="lg:hidden fixed bottom-4 left-4 right-4 z-40">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-500 text-white font-bold text-sm shadow-2xl shadow-indigo-600/40 flex items-center justify-between border border-indigo-400/30 backdrop-blur-md active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center space-x-2">
            <ListFilter className="w-4 h-4" />
            <span>선택한 면접지 보기</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-xs font-semibold">
              {selectedQuestionIds.length} / 3 선택
            </span>
          </div>
        </button>
      </div>

      {/* Mobile Sheet Drawer Modal */}
      {isMobileSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <div
            onClick={() => setMobileSheetOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
          />

          {/* Drawer content */}
          <div className="relative z-10 w-full max-h-[85vh] bg-slate-900 border-t border-slate-800 rounded-t-3xl p-5 overflow-y-auto animate-fade-in shadow-2xl">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="p-1 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <InterviewSheet />
          </div>
        </div>
      )}
    </>
  );
};
