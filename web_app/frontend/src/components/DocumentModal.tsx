import React from "react";
import { X, FileText, Briefcase } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

interface DocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({ isOpen, onClose }) => {
  const { coverLetter, jd, candidateName, targetRole } = useInterviewStore();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-espresso-950/40 dark:bg-black/70 backdrop-blur-2xs transition-opacity"
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[85vh] bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border rounded-2xl shadow-xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-paper-border dark:border-darkpaper-border flex items-center justify-between bg-paper-canvas dark:bg-darkpaper-canvas">
          <div>
            <h3 className="font-bold text-espresso-950 dark:text-darkpaper-text text-base">
              지원자 원문 서류 · {candidateName} ({targetRole})
            </h3>
            <p className="text-xs text-chestnut-500 dark:text-darkpaper-dim">
              분석 모델에 전달된 자소서 및 채용 공고 원본 텍스트입니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-chestnut-400 dark:text-darkpaper-dim hover:text-espresso-900 dark:hover:text-darkpaper-text hover:bg-paper-muted dark:hover:bg-darkpaper-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body (2 columns: Cover Letter & JD) */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6 bg-white dark:bg-darkpaper-card">
          {/* Cover Letter */}
          <div className="rounded-xl bg-beige-50/60 dark:bg-darkpaper-canvas border border-beige-200 dark:border-darkpaper-border p-4">
            <h4 className="font-semibold text-xs text-espresso-900 dark:text-darkpaper-text flex items-center space-x-1.5 mb-3">
              <FileText className="w-4 h-4 text-terracotta-600 dark:text-terracotta-400" />
              <span>자소서 원문</span>
            </h4>
            <div className="text-xs text-espresso-900 dark:text-darkpaper-subtext leading-relaxed font-mono whitespace-pre-wrap max-h-[500px] overflow-y-auto pr-2">
              {coverLetter || "(자소서 원문 없음)"}
            </div>
          </div>

          {/* JD */}
          <div className="rounded-xl bg-beige-50/60 dark:bg-darkpaper-canvas border border-beige-200 dark:border-darkpaper-border p-4">
            <h4 className="font-semibold text-xs text-espresso-900 dark:text-darkpaper-text flex items-center space-x-1.5 mb-3">
              <Briefcase className="w-4 h-4 text-chestnut-500 dark:text-darkpaper-dim" />
              <span>채용 공고 (JD)</span>
            </h4>
            <div className="text-xs text-espresso-900 dark:text-darkpaper-subtext leading-relaxed font-mono whitespace-pre-wrap max-h-[500px] overflow-y-auto pr-2">
              {jd || "(채용 공고 미입력)"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
